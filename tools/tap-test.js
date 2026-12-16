/* Tap test. Paste into the page (cloud_browser execute-js) on a build you are about to
 * publish. It answers one question: if a thumb lands on the centre of a thing, is the
 * thing under the thumb the thing itself?
 *
 * This exists because five selection moments in the kit were unreachable by thumb while
 * every handler test passed: the dialogue panel sat over the drawer in the same strip and
 * swallowed the tap. A handler test cannot see that. A coordinate can.
 *
 * Phase 1 audits hit-testing for every hotspot, every kit item and every header button.
 * Phase 2 dispatches one real tap at an item's centre and checks it actually selected.
 * Neither phase changes the game beyond one selection, which it undoes.
 */
(async function(){
  const out = {fail: [], pass: 0, missing: []};
  const name = el => el.id || (el.className && String(el.className).split(' ')[0]) || el.tagName;

  function probe(el, label){
    const r = el.getBoundingClientRect();
    if(r.width < 4 || r.height < 4){ out.missing.push(label + ' is ' + Math.round(r.width) + 'x' + Math.round(r.height)); return; }
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const under = document.elementFromPoint(x, y);
    const ok = under === el || el.contains(under);
    if(ok) out.pass++;
    else out.fail.push(label + ' at ' + Math.round(x) + ',' + Math.round(y) +
      ' -> ' + (under ? name(under) : 'nothing') +
      (under && under !== el && !el.contains(under) ? ' (should be ' + name(el) + ')' : ''));
  }

  /* hotspots in the current room */
  document.querySelectorAll('#hotspots .hot').forEach((h, i) =>
    probe(h, 'hotspot ' + i + ' [' + h.style.left + ',' + h.style.top + ']'));

  /* header buttons */
  ['hintbtn', 'kitbtn'].forEach(id => { const b = document.getElementById(id); if(b) probe(b, 'button ' + id); });

  /* kit items, with the drawer open */
  document.getElementById('kitbtn').dispatchEvent(new PointerEvent('pointerdown', {bubbles:true}));
  await new Promise(z => setTimeout(z, 400));
  const items = [...document.querySelectorAll('#items .item')];
  out.items = items.length;
  items.forEach((it, i) => probe(it, 'kit item ' + i + ' "' + it.textContent.trim() + '"'));

  /* phase 2: one real tap at an item's centre must select it */
  if(items.length){
    const r = items[0].getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const target = document.elementFromPoint(x, y);
    if(target){
      ['pointerdown','pointerup'].forEach(t => target.dispatchEvent(new PointerEvent(t, {bubbles:true, cancelable:true, clientX:x, clientY:y})));
      await new Promise(z => setTimeout(z, 250));
      const sel = window.VESPER.state.sel;
      if(sel) out.pass++; else out.fail.push('a real tap at the centre of kit item 0 did not select it');
      window.VESPER.state.sel = null;
    }
  }
  document.getElementById('kitbtn').dispatchEvent(new PointerEvent('pointerdown', {bubbles:true}));

  out.ok = out.fail.length === 0 && out.missing.length === 0;
  return out;
})()
