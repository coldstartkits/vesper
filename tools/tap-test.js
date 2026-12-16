/* Tap test. Run it on the build you are about to publish, in the page, before you publish.
 *
 * It answers one question: if a thumb lands on a thing, is the thing under the thumb the
 * thing itself? Handler tests cannot see this. A coordinate can.
 *
 * Why nine points and not the centre: on 16 December the paper on the generator-room wall
 * was dead across its face and its right third walked the player out of the room, because a
 * wider hotspot was appended on top of it. No two centres overlapped, so a centre-only audit
 * passed a room nobody could use. Every hotspot is now probed at nine points across its area.
 *
 * Phase 1  nine points on every hotspot in every room.
 * Phase 2  the kit: every item and both header buttons, with the drawer open.
 * Phase 3  one real tap at an item's centre must actually select it.
 */
(async function(){
  const out = {fail: [], pass: 0, missing: [], rooms: {}};
  const name = el => el.id || (el.className && String(el.className).split(' ')[0]) || el.tagName;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const ROOM_IDS = ['r1','r2','r3','r4','r5','r6','r7','r8','r9','r10'];

  for(const rid of ROOM_IDS){
    try { window.VESPER.enterRoom(rid); } catch(e){ continue; }
    await sleep(220);
    const hs = [...document.querySelectorAll('#hotspots .hot')];
    if(!hs.length) continue;
    const bad = [];
    hs.forEach((h, i) => {
      const r = h.getBoundingClientRect();
      if(r.width < 4 || r.height < 4){ out.missing.push(rid + ' hotspot ' + i + ' is ' + Math.round(r.width) + 'x' + Math.round(r.height)); return; }
      for(const fx of [0.12, 0.5, 0.88]) for(const fy of [0.12, 0.5, 0.88]){
        const x = r.left + r.width * fx, y = r.top + r.height * fy;
        const under = document.elementFromPoint(x, y);
        const ok = under && (under === h || h.contains(under));
        if(ok) out.pass++;
        else bad.push('hotspot ' + i + ' at ' + Math.round(fx*100) + ',' + Math.round(fy*100) + '% -> ' + (under ? name(under) : 'nothing'));
      }
    });
    out.rooms[rid] = {hotspots: hs.length, bad};
    bad.forEach(b => out.fail.push(rid + ' ' + b));
  }

  /* the kit */
  window.VESPER.enterRoom('r1'); await sleep(200);
  ['hintbtn','kitbtn'].forEach(id => {
    const b = document.getElementById(id); if(!b) return;
    const r = b.getBoundingClientRect(), x = r.left + r.width/2, y = r.top + r.height/2;
    const under = document.elementFromPoint(x, y);
    if(under && (under === b || b.contains(under))) out.pass++;
    else out.fail.push('button ' + id + ' -> ' + (under ? name(under) : 'nothing'));
  });
  document.getElementById('kitbtn').dispatchEvent(new PointerEvent('pointerdown', {bubbles:true}));
  await sleep(400);
  const items = [...document.querySelectorAll('#items .item')];
  out.items = items.length;
  items.forEach((it, i) => {
    const r = it.getBoundingClientRect(), x = r.left + r.width/2, y = r.top + r.height/2;
    const under = document.elementFromPoint(x, y);
    if(under && (under === it || it.contains(under))) out.pass++;
    else out.fail.push('kit item ' + i + ' "' + it.textContent.trim() + '" -> ' + (under ? name(under) : 'nothing'));
  });
  if(items.length){
    const r = items[0].getBoundingClientRect();
    const x = r.left + r.width/2, y = r.top + r.height/2;
    const target = document.elementFromPoint(x, y);
    if(target){
      ['pointerdown','pointerup'].forEach(t => target.dispatchEvent(new PointerEvent(t, {bubbles:true, cancelable:true, clientX:x, clientY:y})));
      await sleep(250);
      if(window.VESPER.state.sel) out.pass++; else out.fail.push('a real tap at the centre of kit item 0 did not select it');
      window.VESPER.state.sel = null;
    }
  }
  document.getElementById('kitbtn').dispatchEvent(new PointerEvent('pointerdown', {bubbles:true}));
  out.ok = out.fail.length === 0 && out.missing.length === 0;
  return out;
})()
