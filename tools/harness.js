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
 *   4. the pages that actually ship start where the game starts and load their art from
 *      assets/ rather than carrying it inlined
 *   5. the shipped build, which is not the staging build: it keeps five rooms and the
 *      hatch has to end setting one rather than leading nowhere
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
/* The opening room is the largest thing a build can change and the one thing a jump test
   never sees. On 16 Dec the staging builder rewrote the start room to the recorder room and
   that build went to the public URL; every check here jumped past the opening and passed. */
check(startRoom === 'r1', 'the game starts in the pump room (engine says ' + startRoom + ')');
/* The two files that actually ship, checked as files. A missing one is a failure, not a
   skip: this loop used to walk deploy/stage and deploy/full, neither of which exists in this
   repo, and skipped whatever was absent, so these assertions had never once run. A check that
   cannot fail is not a check. */
const SHIPPED_PAGES = [
  { file: 'staging/index.html', root: false },
  { file: 'index.html',         root: true  }
];
for(const s of SHIPPED_PAGES){
  const p = path.join(root, s.file);
  const present = fs.existsSync(p);
  check(present, s.file + ' exists (a build that is not there is a failure, not a skip)');
  if(!present) continue;
  const html = fs.readFileSync(p, 'utf8');
  check(/var state = \{ room:'r1'/.test(html), s.file + ' starts in r1');
  if(!s.root) continue;
  /* The root page is what the public URL serves, and on 16 Dec it was twice wrong in ways
     nothing was looking at: it opened in the recorder room, then it carried 210px JPEGs
     inlined as base64 and the rooms went soft. Both faults were in this file and nowhere
     else, so this is the file that gets checked. */
  const refs = [...new Set(html.match(/assets\/[A-Za-z0-9._-]+\.(?:png|webp)/g) || [])];
  check(refs.length > 0, s.file + ' references assets/ (' + refs.length + ' files)');
  for(const r of refs) check(fs.existsSync(path.join(root, r)), s.file + ' references ' + r + ' and it exists');
  const inlined = (html.match(/data:image\/[a-z]+;base64,/g) || []).length;
  check(inlined === 0, s.file + ' carries no base64 image data (' + inlined + ' found)');
}

/* ---------- 2. every item any object can require ---------- */
/* only rooms that ship are checked: a placeholder room (no plate yet) can require an item
   that setting one deliberately does not hand over, and that is a plan, not a fault. */
const shipsPlate = rid => !ROOMS[rid].placeholder;
const required = new Set();
for(const rid of Object.keys(ROOMS)){
  if(!shipsPlate(rid)) continue;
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

/* ---------- 3. the engine honours the contract the data is written to ---------- */
check(/if\(o\.use\)\{ var r = o\.use\(state\); emit\(r\)/.test(engineSrc),
      'engine emits the lines a use returns (an action that succeeds in silence is the failure mode)');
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
        /* an answer can carry the beat that closes the scene; the harness answers the way a
           player does and takes that beat with it */
        if(o.done) o.done();
      }
    });
    if(cb) cb();
  },
  give: id => { if(!state.inv.includes(id)) state.inv.push(id); },
  take: id => { state.inv = state.inv.filter(i => i !== id); },
  has: id => state.inv.includes(id),
  save: () => {}, buildHotspotsNow: () => {},
  /* a move speaks too: the room it lands in has its own opening lines, which the harness
     has to reproduce or it will not notice a room that opens in silence */
  enterRoom: id => {
    room = id; state.room = id;
    const r = ROOMS[id];
    if(r && r.onEnter && !state.flags['entered.' + id]){ state.flags['entered.' + id] = true; VESPER.say(r.onEnter); }
  },
  /* the player knows the digits, so the harness types them. The pad itself is a DOM
     widget the harness cannot click, so it answers the way a correct entry does. */
  keypad: (opts) => { if(opts && opts.onDone) opts.onDone(true); },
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
  if(o.open){
    if(o.already && state.flags[o.already]){ const r = o.reopened; if(r) VESPER.say(r); return; }
    if(o.needs && !VESPER.has(o.needs)){ throw new Error(oid + ' needs ' + o.needs + ', not held'); }
    if(o.needs) VESPER.take(o.needs);
    if(o.already) state.flags[o.already] = true;
    if(o.gives) VESPER.give(o.gives);
    const l = typeof o.open === 'function' ? o.open(state) : o.open; if(l) VESPER.say(l); return;
  }
  if(o.use){ const r = o.use(state); if(Array.isArray(r)) VESPER.say(r); return; }
  const l = typeof o.look === 'function' ? o.look(state) : o.look; if(l) VESPER.say(l);
}
const chainFile = process.argv[2] || 'chain.json';
const steps = JSON.parse(fs.readFileSync(path.join(__dirname, chainFile), 'utf8'));
for(const s of steps){
  try{
    if(s.enter){ VESPER.enterRoom(s.enter); room = s.enter; continue; }
    /* a card step asserts the ending card exists, with no coordinate and no tap: if the
       only way to reach an ending is a tap a player cannot find, this fails here */
    if(s.card){ check(finished !== null, 'the ending card exists without being told where to tap'); continue; }
    if(s.advance){ check(finished !== null, 'the beat after the answer ends the setting'); continue; }
    if(room !== s.room) throw new Error('expected to be in ' + s.room + ', in ' + room);
    if(s.blocked){
      const before = room; const quiet = spoken;
      act(s.room, s.object, s.item || null);
    room = state.room;
      check(room === before, 'gate ' + s.object + ' refuses before its key');
      check(spoken > quiet, s.object + ' refuses out loud rather than silently');
      continue;
    }
    /* the story is the product: an action that succeeds and says nothing is the failure
       mode of the whole game, so every action has to move the dialogue as well as the flag */
    const before = spoken, wasIn = room;
    act(s.room, s.object, s.item || null);
    /* either it speaks, or it is a move and the room it lands in speaks. Walking back
       into a room you have already been in is allowed to say nothing. */
    check(spoken > before || room !== wasIn, s.object + ' says something when it is used');
    if(s.expectRoom) check(room === s.expectRoom, s.object + ' leads to ' + s.expectRoom);
    if(s.expectFlag) check(!!state.flags[s.expectFlag], s.object + ' sets ' + s.expectFlag);
    if(s.expectItem) check(VESPER.has(s.expectItem), s.object + ' yields ' + s.expectItem);
  }catch(e){ check(false, s.room + ' ' + s.object + ': ' + e.message); }
}
/* Setting one's chain ends at the hatch that ends the setting; the ending itself is proved
   below, against the shipped build, where deck two is stripped and the hatch has nowhere to
   go. Deck two's ending is proved by chain-deck2.json. */
const endsAtHatch = steps.length && steps[steps.length - 1].object === 'r5.wheel';
check(finished !== null || endsAtHatch,
      'the chain reaches an ending or the hatch that ends the setting (' + finished + ')');

/* ---------- 5. the build that ships ----------
   build-full.py strips setting two's rooms, so the hatch's way down has to end setting one
   instead of leading nowhere. This is the check that was missing when the live build could
   not be finished by hand: everything above walks the staging configuration, where r6 exists,
   and the shipped file is not the same file. */
const walkedRooms = Object.keys(ROOMS).length;
const shipped = Object.keys(ROOMS).filter(k => ['r6','r7','r8','r9','r10'].indexOf(k) < 0);
check(shipped.length === 5, 'the shipped build keeps five rooms, found ' + shipped.length);
for(const k of ['r6','r7','r8','r9','r10']) delete ROOMS[k];
finished = null;
state.flags.hatchOpen = true; state.room = 'r5';
const wheel = (ROOMS.r5.objects || []).find(o => o.id === 'r5.wheel');
check(!!wheel, 'the hatch wheel exists in the shipped build');
wheel.use(state);
check(finished === 'setting1', 'in the shipped build the hatch ends setting one (got ' + finished + ')');

/* An exit's hit band has to contain the chevron that is drawn for it. The engine's
   edgeBand is mirrored here with the same constants: if one changes, both change. This is
   the check that would have caught a right-edge exit whose band was classified as a top
   exit and drawn on the ceiling, which nothing else in this file could see. */
function edgeBand(rc){
  const BW = 0.09, BH = 0.11;
  const cx = rc[0] + rc[2]/2, cy = rc[1] + rc[3]/2;
  const cl = (v, m) => Math.max(0, Math.min(m, v));
  if(rc[0] + rc[2] >= 0.95) return [1-BW, cl(cy-BH/2, 1-BH), BW, BH];
  if(rc[0] <= 0.05)         return [0, cl(cy-BH/2, 1-BH), BW, BH];
  if(rc[1] + rc[3] >= 0.95) return [cl(cx-BW/2, 1-BW), 1-BH, BW, BH];
  return [cl(cx-BW/2, 1-BW), cl(cy-BH/2, 1-BH), BW, BH];
}
Object.keys(ROOMS).forEach(function(rid){
  if(!ROOMS[rid]) return;
  (ROOMS[rid].objects || []).filter(function(o){ return o.exit; }).forEach(function(o){
    const b = edgeBand(o.rect);
    const bcx = b[0] + b[2]/2, bcy = b[1] + b[3]/2;
    const cx = o.rect[0] + o.rect[2]/2, cy = o.rect[1] + o.rect[3]/2;
    const inside = cx >= b[0] && cx <= b[0]+b[2] && cy >= b[1] && cy <= b[1]+b[3];
    check(inside, o.id + ' hit band covers its chevron');
    check(bcx >= 0 && bcx <= 1 && bcy >= 0 && bcy <= 1, o.id + ' hit band sits inside the stage');
  });
});

/* THE ASSERTION THAT MATTERS: a tap at an exit's painted centre must resolve to that exit.
   Mirrors the engine's objectAt: padded rects, exits get a band, and a painted object beats
   a band. Checking that a band exists or sits inside the plate proves nothing about what a
   tap at the chevron actually hits, which is how a dead exit passed a green harness. */
function resolveAt(rid, fx, fy){
  const W = 390, H = 844, PADX = 0.018*W, PADY = 0.018*H;
  let best = null, bestD = Infinity;
  (ROOMS[rid].objects || []).forEach(function(o){
    const rc = o.exit ? edgeBand(o.rect) : o.rect;
    const x0 = rc[0]*W - PADX, x1 = (rc[0]+rc[2])*W + PADX;
    const y0 = rc[1]*H - PADY, y1 = (rc[1]+rc[3])*H + PADY;
    if(fx*W < x0 || fx*W > x1 || fy*H < y0 || fy*H > y1) return;
    const cx = (rc[0]+rc[2]/2)*W, cy = (rc[1]+rc[3]/2)*H;
    let d = (fx*W-cx)*(fx*W-cx) + (fy*H-cy)*(fy*H-cy);
    if(o.exit) d += 1e9;
    if(d < bestD){ bestD = d; best = o; }
  });
  return best;
}
Object.keys(ROOMS).forEach(function(rid){
  if(!ROOMS[rid]) return;
  (ROOMS[rid].objects || []).filter(function(o){ return o.exit; }).forEach(function(o){
    const cx = o.rect[0] + o.rect[2]/2, cy = o.rect[1] + o.rect[3]/2;
    const hit = resolveAt(rid, cx, cy);
    check(hit && hit.id === o.id, o.id + ': a tap on its chevron resolves to it (got ' + (hit ? hit.id : 'nothing') + ')');
  });
});

/* An exit may only point at a room that ships. The harness knew ten rooms existed and five
   were shipped, and still let the walk out of setting one into a placeholder with no plate:
   the gate that decides "shipped" has to be the gate that decides what an exit may reach. */
Object.keys(ROOMS).forEach(function(rid){
  if(!ROOMS[rid]) return;
  (ROOMS[rid].objects || []).filter(function(o){ return o.go; }).forEach(function(o){
    const t = ROOMS[o.go];
    check(!!t && !t.placeholder, o.id + ' leads to ' + o.go + ', which must be a shipped room');
  });
});

/* The count of objects in each room, pinned. Deleting an object is the one edit that makes
   the game smaller and quieter and nothing else complains: a block deletion that took the
   crew list out of the generator room passed every other check for two builds. When a room
   genuinely gains or loses an object, change the number here in the same commit and say
   why in the message. */
const PINNED_OBJECTS = { r1:14, r2:10, r3:11, r4:21, r5:5, r6:10, r7:9, r8:10, r9:7, r10:8 };
Object.keys(PINNED_OBJECTS).forEach(function(rid){
  if(!ROOMS[rid]) return;
  const n = (ROOMS[rid].objects || []).length;
  check(n === PINNED_OBJECTS[rid], rid + ' has ' + n + ' objects, pinned at ' + PINNED_OBJECTS[rid]);
});

/* every zone's centre has to sit inside the plate: a box whose centre is off the plate
   answers from somewhere the player cannot see, which is how the generator-room exit hid
   behind the header for an entire evening. */
var boundsFail = 0;
Object.keys(ROOMS).forEach(function(id){
  (ROOMS[id].objects||[]).forEach(function(o){
    var cx = o.rect[0] + o.rect[2]/2, cy = o.rect[1] + o.rect[3]/2;
    if(cx < 0 || cx > 1 || cy < 0 || cy > 1){
      console.log('FAIL ' + o.id + ' centre is off the plate');
      boundsFail++;
    }
  });
});
fails += boundsFail;
if(!boundsFail) console.log('ok   every zone centre sits inside the plate');

console.log('\nrooms walked ' + walkedRooms + ' | shipped ' + Object.keys(ROOMS).length + ' | steps ' + steps.length + ' | lines ' + spoken + ' | failures ' + fails);
process.exit(fails ? 1 : 0);
