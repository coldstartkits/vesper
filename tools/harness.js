/* Vesper harness.
 *
 * A test that can do something a player cannot is testing a game nobody plays.
 *
 * Three defects reached the public URL in one day, and every one of them passed a
 * test. The end card called a function that did not exist. The chain needed a lamp
 * nothing ever gave. The way down never appeared because the engine only rebuilt
 * hotspots after take and open, not after use. All three were invisible to a harness
 * that set state by hand and then called the handler it wanted to succeed.
 *
 * So this file checks the things that were wrong, not the things that were easy:
 *   1. every item any object requires is reachable from the starting inventory
 *   2. the engine rebuilds hotspots after a use, or a gate opens onto nothing
 *   3. the chain can be walked from the start to an ending
 * It is static plus a state walk. It does not replace playing the game in a browser
 * from a cleared save; it stops the build before that.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const dataSrc = fs.readFileSync(path.join(root, 'game/data.js'), 'utf8');
const engineSrc = fs.readFileSync(path.join(root, 'game/engine.js'), 'utf8');

let fails = 0;
function check(ok, msg){ if(!ok){ fails++; console.log('FAIL ' + msg); } else console.log('ok   ' + msg); }

/* ---------- load the data ---------- */
const state = { room:'r1', inv:[], flags:{} };
const sandbox = { console };
sandbox.window = {};
vm.createContext(sandbox);
vm.runInContext(dataSrc, sandbox);
const ROOMS = sandbox.ROOMS;

/* ---------- 1. the starting inventory, read from the engine, not assumed ---------- */
const invMatch = engineSrc.match(/var state = \{ room:'(\w+)', inv:\[([^\]]*)\]/);
check(!!invMatch, 'engine declares a starting inventory');
const startRoom = invMatch[1];
const startInv = invMatch[2].split(',').map(s => s.trim().replace(/^'|'$/g, '')).filter(Boolean);
console.log('     starting inventory: [' + startInv.join(', ') + '] in ' + startRoom);

/* ---------- 2. every item any object can require ---------- */
const required = new Set();
for(const rid of Object.keys(ROOMS)){
  for(const o of (ROOMS[rid].objects || [])){
    if(o.needs) required.add(o.needs);
    if(o.onItem) Object.keys(o.onItem).forEach(k => required.add(k));
    const src = String(o.use || '') + String(o.look || '');
    for(const m of src.matchAll(/item\s*[!=]==\s*'([a-z]+)'/g)) required.add(m[1]);
  }
}
const granted = new Set(startInv);
for(const rid of Object.keys(ROOMS))
  for(const o of (ROOMS[rid].objects || []))
    if(o.gives) granted.add(o.gives);
for(const item of [...required].sort())
  check(granted.has(item), 'item "' + item + '" is required by an object and is obtainable');

/* ---------- 3. the engine rebuilds hotspots after a use ---------- */
check(/if\(o\.use\)\{[^}]*buildHotspots\(/.test(engineSrc),
      'engine rebuilds hotspots after a use (a gate that opens must show the way through)');

/* ---------- 4. walk the chain ---------- */
let room = startRoom, finished = null, spoken = 0;
const VESPER = {
  state,
  say: (lines, cb) => {
    (lines || []).forEach(l => {
      spoken++;
      /* a choice node is answered the way the engine answers it: the first option,
         its setAs written to flags, its follow-on lines spoken. Never by hand. */
      if(l && l.options){
        const o = l.options[0];
        if(l.setAs) state.flags[l.setAs] = o.value || o.text;
        spoken += (o.then || []).length;
      }
    });
    if(cb) cb();
  },
  give: id => { if(!state.inv.includes(id)) state.inv.push(id); },
  take: id => { state.inv = state.inv.filter(i => i !== id); },
  has: id => state.inv.includes(id),
  save: () => {}, buildHotspotsNow: () => {},
  enterRoom: id => { room = id; state.room = id; },
  exit: (id, next) => { if(next && ROOMS[next]){ room = next; state.room = next; } else finished = id; },
  finish: id => { finished = id; }
};
sandbox.VESPER = VESPER;
state.inv = startInv.slice();
function obj(rid, oid){
  const o = (ROOMS[rid].objects || []).find(x => x.id === oid);
  if(!o) throw new Error('no object ' + oid + ' in ' + rid);
  if(o.hidden && o.hidden(state)) throw new Error('object ' + oid + ' is hidden, so a player cannot reach it');
  return o;
}
function act(rid, oid, item){
  const o = obj(rid, oid);
  if(item){ const r = o.use(state, item); if(Array.isArray(r)) VESPER.say(r); return; }
  if(o.go && !o.use){ VESPER.enterRoom(o.go); return; }
  if(o.take){ if(o.gives) VESPER.give(o.gives); const t = typeof o.take === 'function' ? o.take(state) : o.take; if(t) VESPER.say(t); return; }
  if(o.open){ if(o.needs && !VESPER.has(o.needs)){ throw new Error(oid + ' needs ' + o.needs + ', not held'); } if(o.needs) VESPER.take(o.needs); if(o.gives) VESPER.give(o.gives); const l = typeof o.open === 'function' ? o.open(state) : o.open; if(l) VESPER.say(l); return; }
  if(o.use){ const r = o.use(state); if(Array.isArray(r)) VESPER.say(r); return; }
  const l = typeof o.look === 'function' ? o.look(state) : o.look; if(l) VESPER.say(l);
}
const steps = JSON.parse(fs.readFileSync(path.join(__dirname, 'chain.json'), 'utf8'));
for(const s of steps){
  try{
    if(room !== s.room) throw new Error('expected to be in ' + s.room + ', in ' + room);
    if(s.blocked){ const before = room; act(s.room, s.object, s.item || null); check(room === before, 'gate ' + s.object + ' refuses before its key'); continue; }
    act(s.room, s.object, s.item || null);
    if(s.expectRoom) check(room === s.expectRoom, s.object + ' leads to ' + s.expectRoom);
    if(s.expectFlag) check(!!state.flags[s.expectFlag], s.object + ' sets ' + s.expectFlag);
    if(s.expectItem) check(VESPER.has(s.expectItem), s.object + ' yields ' + s.expectItem);
  }catch(e){ check(false, s.room + ' ' + s.object + ': ' + e.message); }
}
check(finished !== null, 'the chain reaches an ending (' + finished + ')');

console.log('\nrooms ' + Object.keys(ROOMS).length + ' | steps ' + steps.length + ' | lines ' + spoken + ' | failures ' + fails);
process.exit(fails ? 1 : 0);
