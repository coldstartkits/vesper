/* Vesper — engine. No framework, no build step. */
(function(){
  'use strict';

  var SAVE_KEY = 'vesper.save.v1';
  var W = 390, H = 844;

  var state = { room:'r1', inv:['lamp'], flags:{}, t0:Date.now() };
  /* ?trace=1 keeps a record of what each tap resolved to and which branch it took. A tap
     that does nothing leaves no trace anywhere else, and two of tonight's faults were
     silent in exactly that way. Off unless the flag is in the URL. */
  var TRACE = /(?:^|[?&])trace=1(?:&|$)/.test(location.search);
  /* a shipped page may not enter a room without a plate. The staging page may, because
     that is where an unpainted room is useful to see. build-full.py sets this true. */
  var SHIPPED = false;
  /* whether the end of setting one walks into deck two. Off until deck two ships;
     build-stage.py --deck2 sets it true for the deck-two run. */
  var SETTING2_OPEN = false;
  /* a staging-only instrument: every exit tap that resolves to an exit but does not change
     the room within most of a second says so out loud, and on the trace. build-stage.py
     sets it true. A player who hits a dead arrow can then screenshot the room and the id
     instead of describing it, which is what we have been reduced to. */
  var DEBUG = false;
  function tr(){
    if(!TRACE) return;
    (window.__trace = window.__trace || []).push([].slice.call(arguments));
  }
  /* which object last spoke. A tap on the thing that is already talking advances its
     line; a tap on anything else answers that thing now. Without this the door's two
     lines restart every time the player taps the door, and the pad never opens. */
  var speakingId = null;

  var el = {};
  ['stage','plate','actor','sprite','shadow','lamp','panel','speaker','line','loc','kitbtn','drawer','items','hintbtn','hotspots','fade','choices'].forEach(function(id){
    el[id] = document.getElementById(id);
  });

  /* ---------- save ---------- */
  function save(){
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({room:state.room, inv:state.inv, flags:state.flags})); } catch(e){}
  }
  function load(){
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if(!raw) return false;
      var s = JSON.parse(raw);
      if(!s || !s.room || !ROOMS[s.room]) return false;
      state.room = s.room; state.inv = s.inv||[]; state.flags = s.flags||{};
      return true;
    } catch(e){ return false; }
  }

  /* ---------- talking ---------- */
  var queue = [], onDone = null, typing = false, pending = false;
  /* A use may either call say itself or return the lines to say. Both are in the data,
     and the engine used to throw the returned ones away, so four objects moved their
     flags in silence and the two biggest beats of the story happened mute. */
  function emit(r){ if(!r) return; say(Array.isArray(r) ? r : [r]); }

  /* A tap answers the thing that was tapped, now. The old queue appended every line to
     one FIFO, so what a player read had no relation to what they had just touched, and a
     tap on the porthole could produce the line for the stairs. New speech replaces the
     old speech. */
  function say(lines, cb){
    queue = lines.map(function(l){
      return typeof l === 'string' ? {who:'Mara', text:l} : l;
    });
    onDone = cb || null;
    /* a sequence with a callback has not finished when its last line appears: the callback
       is the step after the reading. Remember it, so the next tap on the same thing
       completes the sequence instead of re-running the action and replacing the queue.
       That is exactly how the hatch stopped one line short on 90,491. */
    pending = !!cb;
    typing = true;
    next();
  }
  var choosing = false;
  /* closes the keypad if one is open. The stage handler uses it so a tap outside the pad
     is a way out rather than a swallowed tap. */
  var padClose = null;
  function ask(node){
    choosing = true; typing = true;
    /* a question is not a moment to be rummaging: with the kit open its chips sat over the
       speaker label and the question, and at 390 the label rendered as "WAT H". The drawer
       closes for the question and can be opened again after it. */
    el.drawer.classList.remove('open');
    el.drawer.style.display = 'none';
    el.speaker.textContent = node.who || 'Watch';
    el.line.textContent = node.text;
    el.panel.classList.remove('done');
    el.panel.classList.add('show');
    el.choices.innerHTML = '';
    el.choices.style.display = 'flex';
    (node.options || []).forEach(function(o){
      var b = document.createElement('button');
      b.className = 'choice';
      b.textContent = o.text;
      b.addEventListener('pointerup', function(ev){
        ev.stopPropagation();
        choosing = false; typing = false;
        el.drawer.style.display = '';
        el.choices.style.display = 'none'; el.choices.innerHTML = '';
        if(node.setAs){ state.flags[node.setAs] = o.value || o.text; save(); }
        if(o.then) queue = o.then.concat(queue);
        /* an answer can carry the beat that follows it, and the callback that closes the
           scene. Without this the word lands and nothing comes after it, which reads as a
           hang rather than an ending. */
        if(o.done){ onDone = o.done; pending = true; }
        next();
      });
      el.choices.appendChild(b);
    });
  }

  function next(){
    if(!queue.length){
      typing = false;
      /* the line stays on screen and the prompt goes. A panel that closes silently is
         indistinguishable from a panel that is stuck, and two players in a row read it
         as stuck. */
      el.panel.classList.add('done');
      placeDrawer();
      var cb = onDone; onDone = null; pending = false;
      if(cb) cb();
      return;
    }
    typing = true;
    var l = queue.shift();
    while(l && !l.options && (l.text === undefined || l.text === '')){ l = queue.length ? queue.shift() : null; }
    if(!l){ typing = false; el.panel.classList.add('done'); placeDrawer(); return; }
    if(l.options){ ask(l); return; }
    el.speaker.textContent = l.who || 'Mara';
    el.line.textContent = l.text;
    el.panel.classList.remove('done');
    el.panel.classList.add('show');
    placeDrawer();
  }
  el.panel.addEventListener('pointerdown', function(e){ e.stopPropagation(); if(typing && !choosing) next(); });
  var foot = document.querySelector('.panel .foot');
  if(foot) foot.addEventListener('pointerdown', function(e){
    e.stopPropagation();
    if(typing && !choosing){ next(); return; }
    el.panel.classList.remove('done'); el.panel.classList.remove('show'); placeDrawer();
  });
  /* TAP TO CONTINUE does not say where, so anywhere that is not a control has to work.
     A player who taps the picture on the first line of the game and gets nothing has
     decided the build is broken before the story starts. */


  /* the tap a player made, answered by the object it is nearest to. Two boxes can
     overlap on a plate (the hose sits over the pry bar on the bench) and the later box
     would win; distance settles it. */
  /* a way out is the strip along the edge it is drawn on. The band the data draws for an
     exit can cover a third of the wall, and the paper on the generator-room wall was
     unreadable across its top sixty pixels because that band ran over it. */
  function edgeBand(rc){
    var BW = 0.09, BH = 0.11;
    var cx = rc[0] + rc[2]/2, cy = rc[1] + rc[3]/2;
    var clampY = function(v){ return Math.max(0, Math.min(1-BH, v)); };
    var clampX = function(v){ return Math.max(0, Math.min(1-BW, v)); };
    /* a plate's exit band rarely lands on exactly 1.0: the crew office's right exit ends at
       0.98, so a test for 0.999 classified it as a top exit and put its hit area on the
       ceiling, which is why the right chevron was dead for forty taps. */
    if(rc[0] + rc[2] >= 0.95) return [1-BW, clampY(cy - BH/2), BW, BH];
    if(rc[0] <= 0.05)         return [0, clampY(cy - BH/2), BW, BH];
    if(rc[1] + rc[3] >= 0.95) return [clampX(cx - BW/2), 1-BH, BW, BH];
    return [clampX(cx - BW/2), clampY(cy - BH/2), BW, BH];
  }

  function objectAt(x, y){
    var r = ROOMS[state.room], best = null, bestD = Infinity;
    var PADX = 0.018*W, PADY = 0.018*H;
    (r.objects||[]).forEach(function(o){
      if(o.hidden && o.hidden(state)) return;
      var rc = o.exit ? edgeBand(o.rect) : o.rect;
      var x0 = rc[0]*W - PADX, x1 = (rc[0]+rc[2])*W + PADX;
      var y0 = rc[1]*H - PADY, y1 = (rc[1]+rc[3])*H + PADY;
      if(x < x0 || x > x1 || y < y0 || y > y1) return;
      var cx = (o.rect[0]+o.rect[2]/2)*W, cy = (o.rect[1]+o.rect[3]/2)*H;
      var d = (x-cx)*(x-cx) + (y-cy)*(y-cy);
      /* an exit band runs along the edge and swallows whatever is painted inside it: the
         notice on the generator-room wall threw the player out of the room. Anything that
         is not a band wins against a band, and distance settles it inside a class. */
      if(o.exit) d += 1e9;
      if(d < bestD){ bestD = d; best = o; }
    });
    return best;
  }

  /* ---------- inventory ---------- */
  function has(id){ return state.inv.indexOf(id) >= 0; }
  function give(id){
    if(has(id)) return;
    state.inv.push(id); renderInv();
    el.drawer.classList.add('open');
    placeDrawer();
    save();
  }
  function take(id){ state.inv = state.inv.filter(function(i){ return i !== id; }); renderInv(); save(); }
  /* the panel is pinned to the bottom of the stage, and the tray was pinned to the same
     edge underneath it, so on a phone the chips were laid out below the viewport: present,
     styled, and 15 pixels past the edge. The tray now sits on top of whatever the panel
     currently is, and follows it as the panel grows and shrinks. */
  function placeDrawer(){
    var h = 0;
    /* only while it is open: closed, the tray belongs off the bottom edge, not lying over
       the first line of the panel. Open, it sits on top of the panel so it cannot eat the
       line the player is reading. */
    if(el.drawer.classList.contains('open') &&
       (el.panel.classList.contains('show') || el.panel.classList.contains('done'))){
      h = el.panel.offsetHeight;
    }
    el.drawer.style.bottom = h + 'px';
  }

  function renderInv(){
    el.items.innerHTML = '';
    state.inv.forEach(function(id){
      var it = ITEMS[id]; if(!it) return;
      var b = document.createElement('button');
      b.className = 'item' + (state.sel === id ? ' sel' : '');
      b.innerHTML = '<span class="dot"></span>' + it.name;
      /* pointerdown, so a second tap reliably puts the item away */
      b.addEventListener('pointerdown', function(e){
        e.stopPropagation();
        state.sel = (state.sel === id) ? null : id;
        renderInv();
      });
      el.items.appendChild(b);
    });
    el.drawer.classList.toggle('empty', state.inv.length === 0);
  }

  /* ---------- movement ---------- */
  var pos = {x:0}, target = null, walking = false, anim = 0;
  function walkBand(){ return ROOMS[state.room].walk; }
  function yAt(x){ var w = walkBand(); return (w.y0 + (x/W)*w.dy) * H + (w.dyOff||0); }
  function hAt(x){ var w = walkBand(); return (w.h0 + (x/W)*w.dh) * H * (w.hs||1); }

  function place(x, moving){
    var h = hAt(x), y = yAt(x);
    var bob = moving ? Math.sin(anim*Math.PI*2*1.6)*1.6 : 0;
    el.sprite.style.height = h + 'px';
    el.actor.style.transform = 'translate(' + x + 'px,' + (y + bob) + 'px) translate(-50%,-100%)';
    var sw = h*0.62, sh = h*0.11;
    el.shadow.style.width = sw+'px'; el.shadow.style.height = sh+'px';
    el.shadow.style.transform = 'translate(' + (x-sw/2) + 'px,' + (y-sh*0.45) + 'px)';
    var lw = h*1.05, lh = h*0.34;
    el.lamp.style.width = lw+'px'; el.lamp.style.height = lh+'px';
    el.lamp.style.transform = 'translate(' + (x-lw/2) + 'px,' + (y-lh*0.55) + 'px)';
    el.sprite.src = moving ? POSES[Math.floor(anim*9)%4] : IDLE;
  }

  var queued = [];
  function walkTo(x, cb, speed){
    if(!isFinite(x)) return;
    var w = walkBand();
    x = Math.max(w.x0*W, Math.min(w.x1*W, x));
    /* A second tap while she is walking used to replace the first and lose it, so a
       player who tapped twice concluded the game had ignored them. Remember it instead. */
    if(target && cb){ queued.push({x:x, cb:cb, speed:speed}); if(queued.length > 4) queued.shift(); return; }
    target = {x:x, cb:cb||null, speed:speed||0};
  }

  var last = performance.now();
  function loop(now){
    /* the next frame is asked for before any work, so an exception below cannot stop the
       loop and wedge the game. A dead loop makes every tap wait for a walk that never
       ends, which is what a freeze looks like from the player's seat. */
    requestAnimationFrame(loop);
    var dt = Math.min(0.05, (now-last)/1000); last = now;
    if(target){
      var dx = target.x - pos.x, step = (target.speed || 132)*dt;
      if(Math.abs(dx) <= step){
        pos.x = target.x; walking = false;
        var cb = target.cb; target = null;
        if(cb) cb();
        if(queued.length){ var q = queued.shift(); walkTo(q.x, q.cb, q.speed); }
      }
      else { pos.x += Math.sign(dx)*step; walking = true; anim += dt; }
    } else walking = false;
    place(pos.x, walking);
  }

  /* ---------- rooms ---------- */
  var busyUntil = 0;
  function enterRoom(id, opts){
    if(SHIPPED && ROOMS[id] && ROOMS[id].placeholder){
      say([{who:'Mara', text:'That way is not built yet. Not tonight.'}]);
      return;
    }
    tr('room', id);
    speakingId = null;
    busyUntil = Date.now() + 340;   /* nothing takes a tap while the room comes up */
    /* the previous room's last line must not follow the player through the door */
    queue = []; typing = false; onDone = null; choosing = false;
    /* A pad left open used to stay in the DOM across a room change: a dead overlay on the
       next room, swallowing every tap, and on the player's screenshot a room with no
       character in it because the pad sat over her. The pad is part of the room. */
    var strayPad = el.stage.querySelector('.keypad');
    if(strayPad && strayPad.parentNode) strayPad.parentNode.removeChild(strayPad);
    el.choices.style.display = 'none'; el.choices.innerHTML = '';
    el.panel.classList.remove('show');
    el.panel.classList.remove('done');
    /* a hidden panel that still holds a speaker and an empty line shows exactly "MARA"
       over nothing the moment anything reveals it without setting a line. Clear it here,
       so the only way to see the panel is from the code that sets the line. */
    el.speaker.textContent = '';
    el.line.textContent = '';
    el.choices.style.display = 'none';
    placeDrawer();
    state.room = id;
    var r = ROOMS[id];
    el.plate.style.backgroundImage = 'url("' + r.plate + '")';
    el.plate.classList.remove('enter');
    void el.plate.offsetWidth;          /* restart the cue even for a repeat visit */
    el.plate.classList.add('enter');
    el.plate.classList.toggle('placeholder', !!r.placeholder);
    el.plate.setAttribute('data-title', r.placeholder || '');
    el.loc.innerHTML = '<b>' + r.name + '</b>' + (r.sub || '');
    pos.x = (opts && opts.at != null) ? opts.at*W : (r.entry != null ? r.entry : 0.35)*W;
    buildHotspots(r);
    renderInv(); save();
    if(r.onEnter && !state.flags['entered.'+id]){
      state.flags['entered.'+id] = true;
      /* the flag has to be on disk before the intro is spoken, or a reload during the
         intro replays it, which two players read as the room resetting itself */
      save();
      say(r.onEnter);
    }
  }

  function buildHotspots(r){
    el.hotspots.innerHTML = '';
    var built = [];
    (r.objects||[]).forEach(function(o){
      if(o.hidden && o.hidden(state)) return;
      var b = document.createElement('div');
      b.className = 'hot';
      /* the exit band runs to the edge of the room and overlaps whatever is painted there,
         so it has to sit under the things the player is meant to tap */
      b.style.zIndex = o.exit ? 1 : 2;
      /* a thumb is not a pixel. Without the pad, a tap four pixels off the stairwell
         falls through to the background, advances the last line, and the room appears
         to answer about the wrong object. */
      var PAD = 0.018;
      var px = Math.max(0, o.rect[0]-PAD), py = Math.max(0, o.rect[1]-PAD);
      b.style.left = (px*100)+'%';
      b.style.top = (py*100)+'%';
      b.style.width = (Math.min(1, o.rect[0]+o.rect[2]+PAD) - px)*100+'%';
      b.style.height = (Math.min(1, o.rect[1]+o.rect[3]+PAD) - py)*100+'%';
      /* zones are drawn for the exit marker only. Taps are resolved by the stage to the
         nearest object under the point, so one box cannot hide another. */
      b.style.pointerEvents = 'none';
      if(o.exit){
        var m = document.createElement('div');
        var cx = o.rect[0] + o.rect[2]/2, cy = o.rect[1] + o.rect[3]/2;
        var side = [[cx,'left'],[1-cx,'right'],[cy,'top'],[1-cy,'bottom']]
          .sort(function(a,b){ return a[0]-b[0]; })[0][1];
        m.className = 'exitmark ' + side;
        m.style.zIndex = 0;
        if(side === 'left' || side === 'right'){
          /* the glow has to sit on the edge the exit is nearest, or it points the wrong way */
          m.style.left = (side === 'left' ? 0 : 90)+'%';
          m.style.top = ((o.rect[1]-0.05)*100)+'%';
          m.style.height = ((o.rect[3]+0.10)*100)+'%';
          m.style.width = '10%';
        } else {
          m.style.left = ((o.rect[0]-0.05)*100)+'%';
          m.style.width = ((o.rect[2]+0.10)*100)+'%';
          m.style.height = '9%';
          /* without this the marker had no top and was laid out against the top of the
             room, behind the header: the one exit that is not on a side edge was the one
             with nothing drawn at it. */
          if(side === 'top') m.style.top = (o.rect[1]*100)+'%';
          else m.style.bottom = (o.rect[1]*100)+'%';
        }
        built.push({b:b, m:m, a:o.rect[2]*o.rect[3]});
        return;
      }
      built.push({b:b, a:o.rect[2]*o.rect[3]});
    });
    /* The biggest rectangle is the wall and the smallest is the thing drawn on it. Appending
       in data order let a wide area swallow the object painted inside it: the paper on the
       generator-room wall was dead across its face because the exit band was appended after
       it. Big first, small last, so the small thing is the thing you touch. */
    built.sort(function(p, q){ return q.a - p.a; });
    built.forEach(function(e){ if(e.m) el.hotspots.appendChild(e.m); el.hotspots.appendChild(e.b); });
  }

  function walkPointFor(o){ return (o.rect[0] + o.rect[2]/2) * W; }

  function tap(o){
    var x = walkPointFor(o);
    var w = walkBand();
    x = Math.max(w.x0*W, Math.min(w.x1*W, x));
    /* the walk is the game being a place, so it stays. But a tap on a door that takes
       three seconds looks like a tap that failed, so an exit walk is capped at about
       six tenths of a second: she crosses quickly instead of at her own pace. */
    var speed = 0;
    if(o.exit){ speed = Math.max(132, Math.abs(x - pos.x)/0.6); }
    walkTo(x, function(){ act(o); }, speed);
  }

  function act(o){
    speakingId = o.id;
    if(o.exit){
      var wasIn = state.room, wasLine = el.line.textContent;
      setTimeout(function(){
        /* only a door that has finished talking and still has not moved is stuck: a door
           that is mid-sequence is doing its job, and saying so would replace the sequence
           and lose the callback that ends the setting (which it did, once, in testing). */
        if(state.room === wasIn && el.line.textContent === wasLine){
          tr('exit-stuck', o.id, wasIn);
          /* trace only. This spoke to the player three times in engine syntax, including on
             the door to Hale's room, and an instrument must never become dialogue. */
          if(DEBUG && /(?:^|[?&])debug=1(?:&|$)/.test(location.search)){
            say([{who:'Watch', text:'The door did not move. ' + o.id + ' in ' + wasIn + '.'}]);
          }
        } else if(state.room !== wasIn){
          tr('exit-fired', o.id, wasIn, state.room);
        }
      }, 900);
    }
    tr('act', o.id, 'sel=' + (state.sel||'none'), 'go=' + (o.go||'none'), 'use=' + (!!o.use), 'open=' + (!!o.open));
    /* A door is not a thing to use an item on. A player walking through a door with
       something in their hand means to leave, not to try the lamp on the door frame, and
       the old path answered with the door's description and a refusal, so every exit cost
       two taps: one to be told about the door, one to go through it. The arrival already
       has its beat, the room name and the fade. That is where the texture belongs. */
    if(o.exit && state.sel){ state.sel = null; renderInv(); }
    if(state.sel){
      var item = state.sel;
      state.sel = null; renderInv();
      return useOn(item, o);
    }
    if(o.go && !o.use){
      if(!reachable(o.go)){ say([{who:'Mara', text:'That way is not built yet. Not tonight.'}]); return; }
      VESPER.enterRoom(o.go); return;
    }
    if(o.take){ return doTake(o); }
    if(o.open){ return doOpen(o); }
    if(o.use){ var r = o.use(state); emit(r); buildHotspots(ROOMS[state.room]); return; }
    look(o);
  }

  function look(o){
    var lines = typeof o.look === 'function' ? o.look(state) : o.look;
    if(lines) say(lines);
  }

  function doTake(o){
    var lines = typeof o.take === 'function' ? o.take(state) : o.take;
    if(o.gives){ give(o.gives); }
    if(lines) say(lines);
    if(o.onTaken) o.onTaken(state);
    buildHotspots(ROOMS[state.room]);
    save();
  }

  function doOpen(o){
    /* an object that has already been opened must say so. Without this the pry bar is
       spent, the tag is taken, and the next tap reports the thing jammed again: the
       player watches the game take the tool back. */
    if(o.already && state.flags[o.already]){
      return say(o.reopened ? (typeof o.reopened === 'function' ? o.reopened(state) : o.reopened)
                            : [{who:'Mara', text:'Open. It is already open.'}]);
    }
    var need = o.needs;
    if(need && !has(need)){
      return say(typeof o.locked === 'function' ? o.locked(state) : o.locked);
    }
    if(need) take(need);
    if(o.already) state.flags[o.already] = true;
    if(o.gives) give(o.gives);
    var lines = typeof o.open === 'function' ? o.open(state) : o.open;
    if(lines) say(lines);
    if(o.onOpen) o.onOpen(state);
    buildHotspots(ROOMS[state.room]);
    save();
  }

  function useOn(item, o){
    /* selecting the item an object says it needs is the obvious action, so it must work.
       Without this, using the pry bar on the jammed locker is refused while a bare tap
       opens it, which is the fiction contradicting the interaction. */
    if(o.open && o.needs && o.needs === item) return doOpen(o);
    var fn = o.onItem && o.onItem[item];
    if(fn) return say(typeof fn === 'function' ? fn(state) : fn);
    if(o.use){ var r = o.use(state, item); emit(r); return; }
    /* the refusal must not replace the description: a player holding something could not
       read the room at all. The object speaks first, the refusal is the second line. */
    var own = typeof o.look === 'function' ? o.look(state) : o.look;
    var lines = (own || []).slice();
    lines.push({who:'Mara', text:'Not this one. That wants something else.'});
    say(lines);
  }

  /* ---------- the door takes digits ---------- */
  /* The code has to be entered somewhere a player can see. A painted pad with no hotspot
     is scenery; a hotspot on bare wall is a lie. So the door itself opens the pad: one
     object, one interaction, and the thing that takes the code is the thing that is
     painted. */
  function keypad(opts){
    var answer = String(opts.answer || '');
    var entered = '';
    var wrap = document.createElement('div');
    wrap.className = 'keypad';
    wrap.addEventListener('pointerdown', function(e){ e.stopPropagation(); });
    var disp = document.createElement('div');
    disp.className = 'kdisplay';
    disp.textContent = '____';
    wrap.appendChild(disp);
    var grid = document.createElement('div');
    grid.className = 'kgrid';
    var keys = ['1','2','3','4','5','6','7','8','9','CLR','0','OK'];
    keys.forEach(function(k){
      var b = document.createElement('button');
      b.className = 'kkey' + (k === 'OK' ? ' kok' : (k === 'CLR' ? ' kclr' : ''));
      b.textContent = k;
      b.addEventListener('pointerup', function(ev){
        ev.stopPropagation();
        if(k === 'CLR'){ entered = ''; }
        else if(k === 'OK'){ close(entered === answer); return; }
        else if(entered.length < answer.length){ entered += k; }
        disp.textContent = (entered + '____').slice(0, answer.length);
      });
      grid.appendChild(b);
    });
    wrap.appendChild(grid);
    /* OK is not the only way out. A pad with no exit means a player who opens it before
       they know the code has one move: a failed attempt. Close control, and a tap on the
       room outside the pad closes it too (see the stage handler). */
    var shut = document.createElement('button');
    shut.className = 'kkey kclose';
    shut.textContent = '\u00d7';
    shut.addEventListener('pointerup', function(ev){ ev.stopPropagation(); close(false); });
    wrap.appendChild(shut);
    el.stage.appendChild(wrap);
    choosing = true;
    padClose = function(){ close(); };   /* no argument: closed, not answered */
    function close(ok){
      choosing = false;
      padClose = null;
      wrap.parentNode && wrap.parentNode.removeChild(wrap);
      /* closing the pad is not an attempt. Only a real answer runs onDone, or a player who
         changes their mind is told they typed the wrong code. */
      if(opts.onDone && typeof ok === 'boolean') opts.onDone(ok);
    }
  }

  /* ---------- hints ---------- */
  function hint(){
    var r = ROOMS[state.room];
    var h = (r.hints||[]).filter(function(x){ return x.when(state); })[0];
    if(!h) return say([{who:'Watch', text:'The record notes nothing outstanding.'}]);
    state.hintLevel = (state.hintLevel||0);
    var lvl = Math.min(state.hintLevel, h.lines.length-1);
    state.hintLevel = Math.min(lvl+1, h.lines.length-1);
    say([{who:'Watch', text:h.lines[lvl]}]);
  }

  /* ---------- end card ---------- */
  var ENDINGS = {
    setting1: {
      heading: 'End of setting one',
      lines: [
        'The water closes over the lamp. Three hours of air and the spool is below me.',
        'The record notes the diver has entered deck two.',
        'That is one of us keeping a record.'
      ],
      next: 'Deck two is next'
    },
    setting2: {
      heading: 'End of setting two',
      lines: [
        'The spool is sealed, and it is warm, and it has been turning since before I got here.',
        'The record notes the diver is leaving deck two.',
        'The record notes the diver is not leaving alone.'
      ],
      next: 'Deck one is next'
    },
    /* the same ending for a player who left him. "Not leaving alone" is true of the branch
       where he comes up, and a lie on the branch where he does not, and the last thing a
       player reads must not contradict the choice they made. */
    setting2_alone: {
      heading: 'End of setting two',
      lines: [
        'The spool is sealed, and it is warm, and it has been turning since before I got here.',
        'The record notes the diver is leaving deck two.',
        'The record notes the diver is leaving alone, and that the record was left running.'
      ],
      next: 'Deck one is next'
    }
  };

  /* Leave a setting: go on to the next room if it is built, otherwise close. One line
     in the data either way, so the live build and the staging build cannot disagree. */
  function exit(id, next){
    /* an unpainted room is not a room: the end of a setting closes even if the next
       setting's rooms exist in the data as placeholders. That is how setting one's ladder
       walked the player into a black screen with PLATE NOT PAINTED on it. */
    /* And a setting's door is wired when that setting ships, not before. The staging page
       carries deck two in its data, so without this the hatch walked a player into deck
       two the moment setting one ended. build-stage.py --deck2 opens it for the deck-two
       run and nothing else does. */
    if(next && SETTING2_OPEN && ROOMS[next] && !ROOMS[next].placeholder){ enterRoom(next); return; }
    finish(id);
  }

  function reachable(id){ return !!(ROOMS[id] && !ROOMS[id].placeholder); }

  /* rooms whose gates change mid-conversation rebuild their hotspots on demand */
  function buildHotspotsNow(){ buildHotspots(ROOMS[state.room]); }

  function finish(id){
    state.flags['finished.' + id] = true; save();
    /* what the player said, read now. A flag set by the branch survives a reload and then
       colours the other branch, which is how two endings came out identical. */
    var leftHim = id === 'setting2' && /leaving you the station/i.test(String(state.flags.haleChoice || ''));
    var e = (leftHim && ENDINGS.setting2_alone) ? ENDINGS.setting2_alone : (ENDINGS[id] || {lines: []});
    var d = document.createElement('div');
    d.style.cssText = 'position:absolute;inset:0;background:#04080a;display:flex;flex-direction:column;'
      + 'justify-content:center;align-items:center;padding:0 34px;text-align:center;'
      + 'opacity:0;transition:opacity .5s ease;z-index:20';
    d.addEventListener('pointerdown', function(ev){ ev.stopPropagation(); });

    /* the heading is the fact: what has ended, not where she is */
    var h = document.createElement('div');
    h.textContent = e.heading || '';
    h.style.cssText = 'font-family:"DejaVu Sans",system-ui,sans-serif;font-size:10.5px;'
      + 'letter-spacing:.32em;text-transform:uppercase;color:#d9a441;margin-bottom:30px';
    d.appendChild(h);

    (e.lines || []).forEach(function(txt){
      var q = document.createElement('p');
      q.textContent = txt;
      q.style.cssText = 'font-size:15px;line-height:1.5;color:#e9e5da;max-width:30ch;margin-bottom:14px';
      d.appendChild(q);
    });

    /* the pull forward reads as a promise, not a location, and stays plain */
    if(e.next){
      var n = document.createElement('div');
      n.textContent = e.next;
      n.style.cssText = 'font-size:13px;color:rgba(233,229,218,.5);margin:14px 0 30px';
      d.appendChild(n);
    }

    var b = document.createElement('button');
    b.textContent = 'Begin again';
    b.style.cssText = 'padding:12px 22px;border:1px solid rgba(217,164,65,.45);border-radius:8px;'
      + 'background:rgba(217,164,65,.08);color:#e9e5da;font-family:"DejaVu Sans",system-ui,sans-serif;'
      + 'font-size:13px;letter-spacing:.06em';
    b.addEventListener('pointerup', function(ev){
      ev.stopPropagation();
      try { localStorage.removeItem(SAVE_KEY); } catch(err){}
      location.reload();
    });
    d.appendChild(b);
    el.stage.appendChild(d);
    requestAnimationFrame(function(){ d.style.opacity = 1; });
  }

  /* ---------- boot ---------- */
  /* the stage takes the plate's shape, whatever the window is doing. The art is 773x1672
     and every hotspot is a percentage of the stage, so the two only agree while the stage
     has that aspect. */
  var PLATE_AR = 773/1672;
  var lastFitW = 0;
  function fitStage(force){
    var vw = window.innerWidth, vh = window.innerHeight;
    /* the phone's URL bar changes innerHeight during play, and refitting on that moved the
       art under the player's thumb: a switch that was third down was somewhere else once a
       longer line opened. Only a change of width refits. */
    if(!force && lastFitW && Math.abs(vw - lastFitW) < 40) return;
    lastFitW = vw;
    var w = Math.min(vw, vh*PLATE_AR, 520);
    el.stage.style.width = w + 'px';
    el.stage.style.height = (w/PLATE_AR) + 'px';
    placeDrawer();
  }
  window.addEventListener('resize', function(){ fitStage(false); });
  window.addEventListener('orientationchange', function(){ fitStage(true); });

  function boot(){
    fitStage();
    load();
    var q = new URLSearchParams(location.search);
    if(q.get('room') && ROOMS[q.get('room')]){ state.room = q.get('room'); }
    renderInv();
    enterRoom(state.room, {at:0.22});
    requestAnimationFrame(loop);
  }

  el.stage.addEventListener('pointerdown', function(e){
    try{
      if(Date.now() < busyUntil) return;
      var t = e.target;
      if(t.closest && t.closest('.topright, #drawer, #items, #choices, .keypad, #panel')) return;
      var r = el.stage.getBoundingClientRect();
      if(!r.width || !r.height) return;
      var x = (e.clientX - r.left) * (W/r.width);
      var y = (e.clientY - r.top) * (H/r.height);
      var o = objectAt(x, y);
      tr('tap', Math.round(x), Math.round(y), o ? o.id : null);
      /* A question waiting on a button is not a thing to answer by tapping the room. A tap
         on the stage while a choice is open used to act on whatever was under the finger
         and abandon the question; at the register that question is the only way on. The
         buttons have their own handlers, so the stage swallows the tap instead. */
      /* A question waiting on a button is not a thing to answer by tapping the room, but
         the guard must never be the thing that locks the player in: if no pad and no
         choices are on screen, choosing is stale and the tap goes through. */
      /* a tap outside the pad used to close it, which turned one tap on the store door into
         a refusal, a closed pad, and a third tap before the door would open. The pad has its
         own close control; a tap elsewhere while it is up is not a tap on the room. */
      if(choosing && padClose){ return; }
      if(choosing && el.choices.children.length){ return; }
      choosing = false;
      if(o){
        /* A line still draining is a line being read, so a tap on the thing that is
           talking advances it. That is not the two-tap fault: that fault was the finished
           line eating the next tap, and it is gone, because once the sequence has drained
           the tap acts. What went wrong on 90,491 was removing this branch as well: the
           hatch's last two lines carry a callback, and with every tap re-running the
           action the queue was replaced before it ever drained, so the ending could not
           fire. A sequence advances on a tap; an action runs on a tap; the finished line
           never costs one. An exit is never only advancing a line either: a player
           tapping a door means to leave. */
        if(typing && !choosing && speakingId === o.id && !o.exit){ next(); return; }
        /* an exit that is only talking is still a sequence: a door whose last line carries
           the callback that ends the setting must be able to drain, or the ending never
           fires. A door that moves you on a tap has no callback waiting, so it is not
           caught here and still takes one tap. */
        if(pending && !choosing && speakingId === o.id){ next(); return; }
        tap(o);
        return;
      }
      if(typing && !choosing){ next(); return; }
      /* nothing pending: a tap on the room dismisses the finished line, so a dead tap and
         a live one cannot look the same. There is no third state. */
      if(el.panel.classList.contains('done')){
        el.panel.classList.remove('done');
        el.panel.classList.remove('show');
        placeDrawer();
      }
      walkTo(x);
    }catch(err){
      if(window.console && console.error) console.error('tap failed', err);
    }
  });
  el.kitbtn.addEventListener('pointerdown', function(e){
    e.stopPropagation();
    placeDrawer();
    el.drawer.classList.toggle('open');
    el.drawer.addEventListener('transitionend', placeDrawer, { once:true });
  });
  el.hintbtn.addEventListener('pointerdown', function(e){
    e.stopPropagation();
    hint();
  });

  window.VESPER = {state:state, say:say, keypad:keypad, give:give, take:take, has:has, enterRoom:enterRoom, save:save, finish:finish, exit:exit, buildHotspotsNow:buildHotspotsNow,
    reset:function(){ try{localStorage.removeItem(SAVE_KEY);}catch(e){} location.reload(); }};

  document.fonts.ready.then(boot);
})();
