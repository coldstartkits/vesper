/* Vesper - rooms, objects, text.
   Setting one: R1-R5. Setting two: R6-R10.
   Rects commented "unplaced" sit on a surface with no painted silhouette: the text
   exists but the plate does not contain the object. Repaint or cut before shipping. */

var IDLE = '../idle.png';
var POSES = ['../walk1.png','../walk2.png','../walk3.png','../walk4.png'];

/* the tool store code. One place. The whiteboard reveal, the keypad and the hint
   ladder all read this, so they cannot drift apart. */
var STORE_CODE = '4192';
var STORE_CODE_SPOKEN = 'Four, one, nine, two.';

var ITEMS = {
  tag:     {name:'crew tag'},
  prybar:  {name:'pry bar'},
  lamp:    {name:'helmet lamp'},
  spool:   {name:'log spool'},
  torch:   {name:'torch'},
  hose:    {name:'cut hose'}
};

function F(k){ return function(s){ return !!s.flags[k]; }; }
function not(k){ return function(s){ return !s.flags[k]; }; }

var ROOMS = {};

ROOMS.r1 = {
  name:'Vesper', sub:'Deck 3 / Pump room',
  plate:'../room-pump.png',
  entry:0.24,
  walk:{x0:0.06, x1:0.94, y0:0.398, dy:0.018, h0:0.158, dh:0.014, hs:0.75, dyOff:16},
  onEnter:[
    {who:'Mara', text:'Vesper station. Contract 4471. Recovery of one item, no contact, no delay.'},
    {who:'Mara', text:'The deck is wet. The lamps are on. Nobody has been paying for that for eleven years.'},
    {who:'Watch', text:'State your purpose.'}
  ],
  objects:[
    {id:'r1.hatch', rect:[0.52,0.24,0.22,0.14], look:[
      {who:'Mara', text:'The hatch to deck two. Shut, and the paint is broken at the grip of the wheel.'},
      {who:'Mara', text:'Brass, worn smooth in the middle. Hands did that, not water.'}],
     use:function(s){
       if(s.flags.pumpRunning){ VESPER.enterRoom('r5'); return; }
       if(s.flags.power){
         VESPER.say([{who:'Mara', text:'The circuit is live and nothing is moving the water. The pump is the thing that moves the water.'}]);
         return;
       }
       VESPER.say([{who:'Mara', text:'Deck two is at four atmospheres. This side is at one. The hatch will not move.'}]);
     }},
    {id:'r1.pump', rect:[0.02,0.20,0.20,0.22], look:[
      {who:'Mara', text:'The pump. Dead, and the casing is warm, which is the wrong way round.'},
      {who:'Mara', text:'It is what lifts this deck to four. Four is what opens the hatch.'}],
     use:function(s){
       if(s.flags.power){ s.flags.pumpRunning = true; VESPER.save();
         VESPER.say([{who:'Mara', text:'It turns over on the third try. Somewhere below, the water starts moving the other way.'}]);
         return; }
       VESPER.say([{who:'Mara', text:'No power on this circuit. The bus is WATCH’s, and WATCH wants a name.'}]);
     }},
    {id:'r1.valve', rect:[0.13,0.235,0.08,0.08], look:[
      {who:'Mara', text:'The red wheel turns freely. The valve was never the problem.'}]},
    {id:'r1.gauges', rect:[0.06,0.10,0.13,0.08], look:[
      {who:'Mara', text:'Brass gauges, all at zero. All but one, which sits at four and does not move.'}]},
    {id:'r1.locker', rect:[0.855,0.170,0.125,0.200], open:[
      {who:'Mara', text:'The bar goes into the gap and stays there. The door gives with a sound like a held breath.'},
      {who:'Mara', text:'Hale’s kit. His tag is on the hook.'},
      {who:'Mara', text:'Hale. I know the name.'},
      {who:'Watch', text:'Acquaintance is not part of the inquiry.'},
      {who:'Mara', text:'No. It is part of mine.'},
      {who:'Mara', text:'His tag is on the hook. I take it.'}],
     needs:'prybar', gives:'tag', already:'lockerOpen',
     reopened:[{who:'Mara', text:'Open. The bolt is already back, and my bar is still in the gap where I left it. Hale’s kit is still on the shelf.'}],
     locked:[{who:'Mara', text:'Jammed. The door is bent outward, which means it was bent from the inside.'}]},
    {id:'r1.case', rect:[0.74,0.33,0.09,0.05], look:[
      {who:'Mara', text:'A metal case, dry, open. Not mine. Somebody unpacked something here and left the box.'}]},
    {id:'r1.stairwell', rect:[0.42,0.46,0.16,0.14], look:[
      {who:'Mara', text:'Steps down into the water. The water is lit from underneath.'}]},
    {id:'r1.lamp', rect:[0.55,0.09,0.08,0.09], look:[
      {who:'Mara', text:'A caged lamp, still burning. The bus is alive, then. It is just not mine.'}]},
    {id:'r1.tidemark', rect:[0.20,0.33,0.10,0.05], look:[
      {who:'Mara', text:'A scum line on the bulkhead. It has been at this height a long time. It is rising.'}]},
    {id:'r1.kit', rect:[0.10,0.40,0.10,0.06], look:[
      {who:'Mara', text:'My kit. Four hours of air, one way out, and nothing in it I did not bring.'}]},
    {id:'r1.crate', rect:[0.62,0.34,0.08,0.05], look:[
      {who:'Mara', text:'Pipe fittings, sorted by size, labelled. One slot empty, and the label is still there.'}]},
    {id:'r1.toR2', exit:true, rect:[0.925,0.400,0.075,0.200],
     use:function(s){
       if(s.flags.storeOpen){ VESPER.enterRoom('r2'); return; }
       /* the door is painted and the door takes the code, so the door opens the pad.
          A player with the digits types them; a player without them types what they
          think and is told, in the station's voice, that it is wrong. */
       /* one object, one interaction: the pad opens on the first tap and the line plays
          behind it. Two taps of narration before anything happens read as a dead door. */
       VESPER.say([{who:'Mara', text:'The catch takes four digits. The paint there is worn pale.'},
                   {who:'Watch', text:'The tool store is closed. The pad is lit.'}]);
       VESPER.keypad({answer: STORE_CODE, onDone: function(ok){
         if(ok){
           s.flags.storeOpen = true; VESPER.save();
           VESPER.say([
             {who:'Mara', text:'Four digits into the catch beside the door. ' + STORE_CODE_SPOKEN},
             {who:'Watch', text:'The tool store is open. The record notes the method was not force.'},
             {who:'Mara', text:'The method was the code. The door is back.'}]);
           VESPER.buildHotspotsNow();
         } else {
           VESPER.say([
             {who:'Watch', text:'The door remains closed. That is not the code.'},
             {who:'Mara', text:'Then it is four other digits.'}]);
         }
       }});
     },
     look:[{who:'Mara', text:'The tool store door. The catch beside it takes four digits, and the paint is worn pale where a hand went.'}]},
    {id:'r1.toR3', exit:true, rect:[0.000,0.430,0.060,0.200], go:'r3', look:[{who:'Mara', text:'The crew office, through the bulkhead door.'}]},
    {id:'r1.toR4', exit:true, rect:[0.300,0.072,0.160,0.080], go:'r4', look:[{who:'Mara', text:'The generator room, aft.'}]}
  ],
  hints:[
    {when:F('pumpRunning'), lines:['The deck is equalised. The hatch is open.']},
    {when:function(s){ return s.flags.lockerOpen; }, lines:[
      'You have Hale’s tag. The pump will take it, and the pump is in this room.']},
    {when:function(s){ return !s.flags.storeOpen; }, lines:[
      'The pump circuit is closed to you. The record has no name to open it with.',
      'A name has to come off a tag. Hale’s tag is in the locker in this room.',
      'Hale’s tag is in the locker in this room. The locker is jammed. A pry bar is in the tool store. The tool store wants four digits, and the digits are on the board in the office, under the lamp.']},
    {when:function(s){ return s.flags.storeOpen && !VESPER.has('prybar'); }, lines:[
      'The tool store is open. The pry bar is on the bench in there.',
      'The pry bar is on the bench. Take it back to the locker in the pump room.']},
    {when:function(s){ return VESPER.has('prybar') && !s.flags.lockerOpen; }, lines:[
      'You are carrying the pry bar. The locker in the pump room is jammed.',
      'The locker is the tall grey cabinet on the right of the pump room. Use the bar on it.']},
    {when:F('power'), lines:['The bus is live. The pump is waiting for you to ask it.']}
  ]
};

ROOMS.r2 = {
  name:'Vesper', sub:'Deck 3 / Tool store',
  plate:'../room-toolstore.png',
  entry:0.30,
  walk:{x0:0.06, x1:0.94, y0:0.440, dy:0.020, h0:0.166, dh:0.012, hs:0.75, dyOff:16},
  onEnter:[
    {who:'Watch', text:'The tool store is open. The record shows it was closed before you arrived.'},
    {who:'Mara', text:'Noted. I need what is inside it.'},
    {who:'Watch', text:'The record has your requirement. The record does not have a key.'}
  ],
  objects:[
    {id:'r2.door', rect:[0.70,0.18,0.16,0.14],
     look:[
      {who:'Mara', text:'Steel door. It has been forced before and welded after. The weld is newer than the door.'},
      {who:'Watch', text:'The repair is eleven years old. It is holding.'},
      {who:'Mara', text:'And the catch beside it. Four digits, and the paint worn pale where a hand went.'}],
     use:function(s){
       if(s.flags.storeOpen){ VESPER.say([{who:'Mara', text:'Open. The bolt is already back.'}]); return; }
       if(s.flags.codeKnown){
         s.flags.storeOpen = true; VESPER.save();
         VESPER.say([
           {who:'Mara', text:'Four digits into the catch. ' + STORE_CODE_SPOKEN},
           {who:'Watch', text:'The tool store is open. The record notes the method was not force.'},
           {who:'Mara', text:'The method was the code.'}]);
         VESPER.buildHotspotsNow(); return;
       }
       VESPER.say([
         {who:'Mara', text:'WATCH. The store door.'},
         {who:'Watch', text:'The door requires a code. The code is not in the record.'},
         {who:'Mara', text:'Where would a code be, if it were in the record?'},
         {who:'Watch', text:'The record does not hold written things. It holds what was said.'},
         {who:'Mara', text:'Then I will go and read the walls.'}]);
     }},
    {id:'r2.prybar', rect:[0.14,0.26,0.10,0.06], hidden:function(s){ return !s.flags.storeOpen || s.flags.tookPrybar; },
     onTaken:function(s){ s.flags.tookPrybar = true; VESPER.save(); },
     take:[{who:'Mara', text:'Pry bar. I have a use for this.'},
           {who:'Watch', text:'Removal of station property is recorded.'},
           {who:'Mara', text:'Record it.'}], gives:'prybar'},
    {id:'r2.hose', rect:[0.175,0.302,0.085,0.045], hidden:function(s){ return !s.flags.storeOpen; }, /*unplaced*/
     look:[{who:'Mara', text:'A cut hose, coiled and left where it was cut.'},
           {who:'Watch', text:'The record has no entry for a cut hose.'},
           {who:'Mara', text:'Then the record is behind.'}]},
    {id:'r2.batteries', rect:[0.010,0.115,0.130,0.070], look:[
      {who:'Mara', text:'A drawer of batteries. Every one is dead, and every one is dead the same way.'}]},
    {id:'r2.pegboard', rect:[0.30,0.14,0.30,0.14], look:[
      {who:'Mara', text:'Eleven painted outlines, nine tools hanging. Two gaps, both clean-edged.'},
      {who:'Mara', text:'The tool inventory is pinned under the last hook. The last line is a pry bar, signed out, never signed back in.'}]},
    {id:'r2.bench', rect:[0.08,0.30,0.34,0.08], look:[
      {who:'Mara', text:'A valve in the vice, a rag, a mug. Somebody stopped in the middle of this.'},
      {who:'Watch', text:'The record has the repair open. The record has it open eleven years.'},
      {who:'Mara', text:'Then the record is right.'}]},
    {id:'r2.mug', rect:[0.395,0.293,0.055,0.030], look:[ /*unplaced*/
      {who:'Mara', text:'Tea, evaporated to a brown stain. The mug sits on bare wood with no ring under it.'}]},
    {id:'r2.drain', rect:[0.44,0.40,0.08,0.04], look:[
      {who:'Mara', text:'The drain is taking water. The pump is dead. Something else is moving it.'},
      {who:'Watch', text:'The record notes the deck is not level.'},
      {who:'Mara', text:'No. It is not.'}]},
    {id:'r2.light', rect:[0.170,0.065,0.400,0.030], look:[
      {who:'Mara', text:'One tube flickers. The other is dead and has been dead a while.'}]},
    {id:'r2.back', exit:true, rect:[0.86,0.24,0.12,0.20], go:'r1', look:[{who:'Mara', text:'Back to the pump room.'}]}
  ],
  hints:[
    {when:function(s){ return !s.flags.storeOpen; }, lines:[
      'The tool store door is locked. The record shows it locked before you arrived.',
      'The record has no code. The code was written on the board in the office, and the board is still there.',
      'The code is pressed into the board in the crew office. Hold the helmet lamp flat across it.']},
    {when:function(s){ return s.flags.storeOpen && !VESPER.has('hose'); }, lines:[
      'The hose is in this room, cut clean. It is not needed down here.',
      'A cut end is not damage. A cut end is a fitting.',
      'Take the coil of hose off the bench. It is the only thing in here cut to size.']}
  ]
};

ROOMS.r3 = {
  name:'Vesper', sub:'Deck 3 / Crew office',
  plate:'../room-r3.png',
  entry:0.58,
  walk:{x0:0.06, x1:0.94, y0:0.315, dy:0.022, h0:0.158, dh:0.012, hs:0.75, dyOff:16},
  onEnter:[
    {who:'Watch', text:'The crew office is dry. It is the driest room on this deck.'},
    {who:'Mara', text:'Then the water is somewhere I have not been yet.'},
    {who:'Watch', text:'The record notes the level on deck two is rising.'}
  ],
  objects:[
    {id:'r3.whiteboard', rect:[0.124,0.132,0.174,0.065],
     look:function(s){
       if(s.flags.codeKnown) return [{who:'Mara', text:'Four digits, pressed in. ' + STORE_CODE_SPOKEN}];
       return [
         {who:'Mara', text:'Something was written here. Four of something.'},
         {who:'Mara', text:'There is a dry marker in the tray, lid on. The board was wiped on purpose, and tidily.'},
         {who:'Watch', text:'The board is clean. The record shows it clean before you arrived.'},
         {who:'Mara', text:'The board is not clean.'}];
     },
     use:function(s, item){
       /* The code is the one thing in setting one nobody can guess, so it is readable
          every time the lamp is in the kit and not only on the tap right after selecting
          it. A player who taps twice used to lose the digits to the wipe line. */
       if(s.flags.codeKnown){
         return [{who:'Mara', text:'Already read. ' + STORE_CODE_SPOKEN}];
       }
       if(item !== 'lamp' && !VESPER.has('lamp')){
         return [{who:'Mara', text:'The code has been wiped off. Where the digits were, the surface is not smooth. It catches the light.'}];
       }
       s.flags.codeKnown = true; VESPER.save();
       return [
         {who:'Mara', text:'Held flat, the light finds the edges. Four digits. They were pressed, not written.'},
         {who:'Mara', text:STORE_CODE_SPOKEN},
         {who:'Watch', text:'The record notes a reading. The record does not note a method.'}];
     }},
    {id:'r3.desk', rect:[0.090,0.215,0.130,0.050], look:[ /*unplaced*/
      {who:'Mara', text:'The desk is clear and the chair is pushed in. Nobody leaves in a hurry and does that.'}]},
    {id:'r3.logbook', rect:[0.030,0.205,0.090,0.050],
     look:[
       {who:'Mara', text:'The station log, open at Renner’s last entry. It stops in the middle of a word.'},
       {who:'Renner', text:'Deck two is at four atmospheres and that gauge has been lying since Tuesday.'},
       {who:'Renner', text:'I have written the valve up four times. Nobody reads the valve.'},
       {who:'Renner', text:'Somebody wiped the board. It was not me. I want that in the log.'},
       {who:'Renner', text:'The pump circuit is —'}],
     use:function(s){
       if(s.flags.logRead) return [{who:'Mara', text:'I have the last line. It does not get better.'}];
       s.flags.logRead = true; VESPER.save();
       return [
         {who:'Mara', text:'Renner’s last entry. It does not finish.'},
         {who:'Watch', text:'The log is station property. Reading it is recorded.'}];
     }},
    {id:'r3.terminal', rect:[0.764,0.221,0.091,0.036],
     look:[{who:'Mara', text:'WATCH’s terminal. A cursor blinking in a field that wants a name.'}],
     use:function(s){
       if(s.flags.terminalUsed) return [
         {who:'Watch', text:'This terminal is not for the diver. Nothing you say to it will be entered.'},
         {who:'Mara', text:'Then I will stop saying things to it.'}];
       s.flags.terminalUsed = true; VESPER.save();
       return [
         {who:'Watch', text:'State your purpose.'},
         {who:'Mara', text:'Recovery. The log spool.'},
         {who:'Watch', text:'The record requires a name.'},
         {who:'Mara', text:'Voss. Mara Voss.'},
         {who:'Watch', text:'Voss is not on the crew list.'},
         {who:'Mara', text:'Then put me on it.'},
         {who:'Watch', text:'The crew list is a document. It does not accept instructions.'},
         {who:'Mara', text:'What does it accept?'},
         {who:'Watch', text:'A name already written on it.'}];
     }},
    {id:'r3.chair', rect:[0.084,0.255,0.050,0.045], look:[ /*unplaced*/
      {who:'Mara', text:'The seat is worn pale at the front edge. Somebody sat forward at this desk. Often.'}]},
    {id:'r3.window', rect:[0.530,0.110,0.200,0.100], look:[
      {who:'Mara', text:'The hatch from here. Somebody stood at this glass and wiped a hole in it.'},
      {who:'Watch', text:'The glass is not required to be clean.'}]},
    {id:'r3.noticeboard', rect:[0.316,0.134,0.098,0.057],
     look:function(s){
       if(VESPER.has('tag')) return [
         {who:'Mara', text:'The crew photograph. One face folded back so it is not in the picture.'},
         {who:'Watch', text:'The photograph is not part of the inquiry.'},
         {who:'Mara', text:'I have his tag in my pocket. The fold is his face.'},
         {who:'Mara', text:'Somebody folded him out of the picture and left him on a hook.'},
         {who:'Watch', text:'The record notes the fold. The record does not note a decision.'}];
       return [
         {who:'Mara', text:'A crew photograph. One face folded back so it is not in the picture.'},
         {who:'Watch', text:'The photograph is not part of the inquiry.'}];
     }},
    {id:'r3.calendar', rect:[0.427,0.141,0.070,0.048], look:[
      {who:'Mara', text:'November the fourteenth. Ringed, in pencil, eleven years ago.'},
      {who:'Watch', text:'The date is recorded. The reason is not.'}]},
    {id:'r3.cup', rect:[0.550,0.243,0.040,0.025], look:[ /*unplaced*/
      {who:'Mara', text:'A cup, clean, upside down on a coaster. Somebody washed it and put it away.'}]},
    {id:'r3.intercom', rect:[0.300,0.243,0.050,0.040], look:[ /*unplaced*/
      {who:'Mara', text:'The intercom cord has been cut and rejoined. The join is taped badly and it holds.'}]},
    {id:'r3.back', exit:true, rect:[0.86,0.24,0.12,0.20], go:'r1', look:[{who:'Mara', text:'Back to the pump room.'}]}
  ],
  hints:[
    {when:function(s){ return !s.flags.codeKnown; }, lines:[
      'The board is blank. The record notes it was wiped before you arrived.',
      'The record has the code. It is still where it was written, and writing leaves a mark.',
      'The digits are pressed into the board. Writing leaves a mark, and you carry a light.']},
    {when:function(s){ return !s.flags.logRead; }, lines:[
      'The log is open. The record notes the last entry is not finished.',
      'The entry is the commander’s. The inquiry requires her account to the end.',
      'Read it to the last line. The last line stops mid-word. What follows is not on the page.']},
    {when:function(){ return true; }, lines:[
      'The terminal is waiting. It has been waiting eleven years.',
      'The record requires a name. A name is required to be on the crew list.',
      'The reader takes a tag in its slot. Hale’s tag is in his locker in the pump room, and the locker is jammed.']}
  ]
};

ROOMS.r4 = {
  name:'Vesper', sub:'Deck 3 / Generator room',
  plate:'../room-r4.png',
  entry:0.28,
  walk:{x0:0.06, x1:0.94, y0:0.398, dy:0.018, h0:0.158, dh:0.014, hs:0.75, dyOff:16},
  onEnter:[
    {who:'Watch', text:'The emergency bus is running. It has been running eleven years.'},
    {who:'Mara', text:'Somebody has been feeding it.'},
    {who:'Watch', text:'The bus is not on the crew list. The pump circuit is.'},
    {who:'Mara', text:'Where is the list?'}
  ],
  objects:[
    {id:'r4.generator', rect:[0.05,0.24,0.18,0.16], look:[
      {who:'Mara', text:'The note is a third low. It has been a third low a long time.'},
      {who:'Watch', text:'The generator is within tolerance.'},
      {who:'Mara', text:'It is not.'}]},
        {id:'r4.reader', rect:[0.60,0.222,0.09,0.075],
     look:[{who:'Mara', text:'A slot and a lamp over it. The lamp is amber. Amber is not red.'},
           {who:'Watch', text:'Amber is not a refusal.'},
           {who:'Mara', text:'Then it is waiting.'}],
     needs:'tag', already:'logged',
     open:[
       {who:'Mara', text:'Tag in the slot. The name is held.'},
       {who:'Watch', text:'The record now holds a name.'},
       {who:'Mara', text:'It is not my name.'},
       {who:'Watch', text:'The record does not require your name. It requires a name.'},
       {who:'Watch', text:'Eleven years I have held a space open for one.'},
       {who:'Mara', text:'You wanted a name. Any name.'},
       {who:'Mara', text:'It is not closed. It is signed.'},
       {who:'Mara', text:'The name holds. The switch beside it has waited a long time for one.'}],
     reopened:[{who:'Watch', text:'The record holds a name. It does not need a second.'}],
     locked:[
       {who:'Mara', text:'Nothing in the slot. Nothing happens.'},
       {who:'Watch', text:'The reader is not a lock. The reader is a list.'},
       {who:'Mara', text:'Then it wants something I do not have.'},
       {who:'Watch', text:'A list of names. You are not carrying one.'}]},
    {id:'r4.sw1', rect:[0.318,0.226,0.04,0.03], look:[{who:'Mara', text:'The lever is painted over. Somebody wanted it to stay where it is.'}]},
    {id:'r4.sw2', rect:[0.318,0.258,0.04,0.03], look:[{who:'Mara', text:'The lever has not moved in years. The dust on it is even.'}]},
    {id:'r4.sw3', rect:[0.318,0.29,0.04,0.03], look:[{who:'Mara', text:'A lever, up. No label. The paint around it is worn on one side only.'}]},
    {id:'r4.sw4', rect:[0.318,0.322,0.04,0.03], look:[{who:'Mara', text:'This one is wired, but the wire goes nowhere. It ends in a coil.'}]},
    {id:'r4.sw5', rect:[0.36,0.226,0.04,0.03], look:[{who:'Mara', text:'The switch will not close. There is a small screen above it, and the screen is blank.'}],
     use:function(s){
       if(s.flags.power){ return [{who:'Mara', text:'It is already live.'}]; }
       if(s.flags.logged){
         s.flags.power = true; VESPER.save();
         return [
           {who:'Mara', text:'Green. The switch closes.'},
           {who:'Watch', text:'The pump circuit is live. The record notes the pump is running.'},
           {who:'Mara', text:'Then the deck is equalising.'},
           {who:'Watch', text:'The level on deck two is rising.'}];
       }
       return [
         {who:'Mara', text:'The switch moves a centimetre and stops.'},
         {who:'Watch', text:'The circuit is not authorised.'}];
     }},
    {id:'r4.sw6', rect:[0.36,0.258,0.04,0.03], look:[{who:'Mara', text:'A lever, down, and a scratch beside it, like somebody counted.'}]},
    {id:'r4.sw7', rect:[0.36,0.29,0.04,0.03], look:[{who:'Mara', text:'The lever is bent. It was forced once and it did not survive it.'}]},
    {id:'r4.sw8', rect:[0.36,0.322,0.04,0.03], look:[{who:'Mara', text:'A blank plate where a lever was. Two screws and a shadow.'}]},
    {id:'r4.sw9', rect:[0.4,0.226,0.04,0.03], look:[{who:'Mara', text:'The lever moves freely and nothing happens anywhere.'}]},
    {id:'r4.sw10', rect:[0.4,0.258,0.04,0.03], look:[{who:'Mara', text:'The lever is sealed with a wire and a blank lead tag. The seal is not mine to break.'}]},
    {id:'r4.sw11', rect:[0.4,0.29,0.04,0.03], look:[{who:'Mara', text:'A lever, down, and the paint behind it is the same colour as the paint in front.'}]},
    {id:'r4.sw12', rect:[0.4,0.322,0.04,0.03], look:[{who:'Mara', text:'The lever is painted over. Somebody wanted it to stay where it is.'}]},
{id:'r4.exhaust', rect:[0.24,0.10,0.10,0.08], look:[
      {who:'Mara', text:'The heat goes up. Up is the way down.'},
      {who:'Watch', text:'The deck above is at four atmospheres.'},
      {who:'Mara', text:'Then it is warm water at four atmospheres.'}]},
    {id:'r4.defenders', rect:[0.72,0.20,0.08,0.07], look:[
      {who:'Mara', text:'Two pairs on three hooks. The label under the empty hook has been peeled off clean.'}]},
    /* the crew list, back on the riveted plate the handover names: measured at 2x the
       plate is plate x 108-205, y 243-300. The old box was down on the drive belt. */
    {id:'r4.crewlist', rect:[0.140,0.145,0.125,0.036], look:[
      {who:'Mara', text:'Four names under the header. Three have gone soft with damp and there is nothing left to read. Hale’s is the last one, and somebody has wiped the dust off it.'},
      {who:'Watch', text:'Hale is on the crew list. Hale is not present.'},
      {who:'Mara', text:'There is a space after his name.'},
      {who:'Watch', text:'The space is for a name. The record does not hold the name.'},
      {who:'Mara', text:'Somebody has wiped the dust off that space.'}]},
    {id:'r4.notice', rect:[0.792,0.219,0.113,0.074], look:[
      {who:'Mara', text:'A service sheet, pinned. Serviced nine years ago. Two years after everyone left.'},
      {who:'Watch', text:'The record has one service after the evacuation.'},
      {who:'Mara', text:'Then the record stops.'}]},
    {id:'r4.drum', rect:[0.50,0.30,0.08,0.09], look:[
      {who:'Mara', text:'Half full. The bung has been levered out, and the marks in the brass are wide and flat.'}]},
    {id:'r4.gauges', rect:[0.06,0.14,0.10,0.06], look:[
      {who:'Mara', text:'One needle, sitting a third below the mark the plate says it should hold.'}]},
    {id:'r4.back', exit:true, rect:[0.86,0.24,0.12,0.20], go:'r1', look:[{who:'Mara', text:'Back to the pump room.'}]}
  ],
  hints:[
    {when:function(s){ return !s.flags.logged; }, lines:[
      'The reader takes a tag, not a list. Hale’s tag is in his locker in the pump room.',
      'The inquiry requires a name on the list. A name is carried by a person, not spoken.',
      'Hale’s name is the last. The space after it is blank. Hale’s tag is in his locker in the pump room.']},
    {when:function(s){ return !s.flags.logged; }, lines:[
      'The reader is amber. The record notes it amber before you arrived.',
      'The reader requires a tag. A tag requires a locker, and the locker is jammed.',
      'The locker is in the pump room and the door is bent outward. Leverage opens what a hand will not.']},
    {when:function(s){ return s.flags.logged && !s.flags.power; }, lines:[
      'The switch will not close. The record notes the circuit is not authorised.',
      'The circuit is authorised to names. The reader is the only thing on this deck that takes a name.',
      'Read the tag first, then the switch. The screen shows what the reader took.']}
  ]
};

ROOMS.r5 = {
  name:'Vesper', sub:'Deck 3 / Hatch',
  plate:'../room-r5.png',
  entry:0.30,
  walk:{x0:0.06, x1:0.94, y0:0.398, dy:0.018, h0:0.158, dh:0.014, hs:0.75, dyOff:16},
  onEnter:[
    {who:'Mara', text:'The hatch chamber. The pump has been at it for a minute and the gauge has moved a whole atmosphere.'},
    {who:'Watch', text:'Deck two is at three atmospheres and falling.'}
  ],
  objects:[
    {id:'r5.wheel', rect:[0.46,0.22,0.18,0.16],
     look:[{who:'Mara', text:'It turns. A quarter, then a half, then the whole way, and the dogs come off the rim one at a time.'}],
     use:function(s){
       if(s.flags.hatchOpen){
         VESPER.say([
           {who:'Mara', text:'Three hours of air. One way down. The spool is on deck two and it has been recording for eleven years.'},
           {who:'Mara', text:'The line goes taut, and the water closes over the lamp.'}
         ], function(){ VESPER.exit('setting1','r6'); });
         return;
       }
       s.flags.hatchOpen = true; VESPER.save();
       VESPER.say([
         {who:'Mara', text:'The wheel comes round and the hatch lets go of the wall with a sound like a door closing somewhere else.'},
         {who:'Mara', text:'Deck two is not a room. Deck two is water, to the ceiling, and it is going down a centimetre at a time.'},
         {who:'Watch', text:'The record notes the hatch is open. The record notes the diver is still on deck three.'},
         {who:'Mara', text:'The hatch is the way down now. It will take my weight.'}
       ]);
     }},
    {id:'r5.gauge', rect:[0.80,0.15,0.10,0.07], look:[
      {who:'Mara', text:'Three atmospheres and falling. The needle moves about as fast as a minute hand, which is the wrong speed for a gauge.'}]},
    {id:'r5.ladder', rect:[0.42,0.42,0.14,0.14], look:[
      {who:'Mara', text:'The ladder goes down into it. The top three rungs are dry. The fourth is not.'}]},
    {id:'r5.below', rect:[0.36,0.44,0.22,0.12], look:[
      {who:'Mara', text:'The water below the hatch is lit from underneath, and it is moving, and it is not still enough to see through.'}]},
    {id:'r5.back', exit:true, rect:[0.86,0.24,0.12,0.20], go:'r1', look:[{who:'Mara', text:'Back to the pump room.'}]}
  ],
  hints:[
    {when:function(s){ return !s.flags.hatchOpen; }, lines:[
      'The gauge is falling. The hatch is the thing between you and the rest of the contract.',
      'The wheel turns once the pressure is off it. The pressure is off it.',
      'Turn the hatch wheel. Then decide whether the water is a reason or a door.']},
    {when:function(s){ return s.flags.hatchOpen; }, lines:['The hatch is open. It will take my weight. The hatch is the way down.']}
  ]
};

ROOMS.r6 = {
  name:'Vesper', sub:'Deck 2 / Landing',
  plate:'../room-r6.png',
  entry:0.24,
  walk:{x0:0.06, x1:0.94, y0:0.398, dy:0.018, h0:0.158, dh:0.014, hs:0.75, dyOff:16},
  onEnter:[
    {who:'Watch', text:'The landing is flooded to one metre forty. The record notes the level is stable.'},
    {who:'Mara', text:'Stable.'},
    {who:'Watch', text:'Stable is not falling.'},
    {who:'Mara', text:'Two hundred and ten.'},
    {who:'Watch', text:'The record notes the figure.'},
    {who:'Mara', text:'Say it back to me in an hour.'},
    {who:'Watch', text:'I will say it when it changes.'}
  ],
  objects:[
    {id:'r6.stair', exit:true, rect:[0.38,0.46,0.18,0.16],
     look:[{who:'Mara', text:'The stair goes down and I cannot see where to.'},
           {who:'Watch', text:'The stair is recorded as twelve steps.'},
           {who:'Mara', text:'Then eleven of them are guesswork.'}],
     use:function(s){
       /* the stair used to refuse until a case nobody could see had been "set down", which
          is a gate with no key on it. The case is colour now, not a condition. */
       VESPER.enterRoom('r7');
     }},
    {id:'r6.hatch', exit:true, rect:[0.08,0.14,0.16,0.24], go:'r5',
     look:[{who:'Mara', text:'It came down on its own weight. The pump is still pushing, so it will go back up.'},
           {who:'Watch', text:'The hatch remains open in the record.'}]},
    {id:'r6.gauge', rect:[0.635,0.24,0.08,0.06], look:[
      {who:'Mara', text:'Two hundred and ten. I say the number out loud. The gauge does not need me to.'}]},
    {id:'r6.line', rect:[0.313,0.28,0.06,0.22], look:[
      {who:'Mara', text:'The line runs from my belt to the hatch ring. Not much of it is left on the reel.'}]},
    {id:'r6.current', rect:[0.72,0.34,0.14,0.10], look:[
      {who:'Mara', text:'The water at the corridor mouth is coming at me.'},
      {who:'Watch', text:'The current is recorded as outflow.'},
      {who:'Mara', text:'Then the record has it backwards.'}]},
    {id:'r6.locker', rect:[0.095,0.425,0.115,0.070],
     look:[
      {who:'Mara', text:'A locker on its side, floating, door open. The hinges have seized.'},
      {who:'Watch', text:'The locker is recorded as secured.'},
      {who:'Mara', text:'It is not secured now.'}],
     take:[
      {who:'Mara', text:'A hose, coiled, cut clean at one end. Somebody was going to need it.'},
      {who:'Watch', text:'The record notes the hose is no longer in the locker.'}],
     gives:'hose', hidden:function(s){ return VESPER.has('hose') || s.flags.tookHose; },
     onTaken:function(s){ s.flags.tookHose = true; VESPER.save(); }},
    {id:'r6.sign', rect:[0.5,0.165,0.14,0.06], look:[
      {who:'Mara', text:'DECK 2. There is a second word under it.'},
      {who:'Watch', text:'The record notes the sign was amended.'},
      {who:'Mara', text:'Somebody painted it out and left the paint.'}]},
    {id:'r6.lamp', rect:[0.44,0.32,0.07,0.06], look:[
      {who:'Mara', text:'The lamp is under a metre of water and still burning.'},
      {who:'Watch', text:'The lamp is on the emergency bus.'},
      {who:'Mara', text:'Then the bus reaches down here.'}]},
    {id:'r6.scum', rect:[0.20,0.24,0.12,0.05], look:[
      {who:'Mara', text:'A scum line at head height, above the water. The water has been higher than this.'}]},
    {id:'r6.case', rect:[0.86,0.44,0.1,0.07],
     look:[{who:'Mara', text:'My own case, on the grating above the waterline. It is the only thing here that is mine.'}],
     use:function(s){
       if(s.flags.caseLeft){ VESPER.say([{who:'Mara', text:'Already down. It will still be here.'}]); return; }
       s.flags.caseLeft = true; VESPER.save();
       VESPER.say([
         {who:'Mara', text:'The case stays here. One hand for the line, one for whatever I find.'},
         {who:'Watch', text:'The record notes the case was left.'},
         {who:'Mara', text:'Note it. It will still be here.'}]);
       VESPER.buildHotspotsNow();
     }}
  ],
  hints:[
    {when:function(s){ return !s.flags.caseLeft; }, lines:[
      'The case is still on the grating. The record notes it is still on the grating.',
      'The stair is twelve steps and the line reaches the bottom of it. The line does not reach the corridor.',
      'Set the case down at the hatch. One hand for the line, one hand for whatever you find.']},
    {when:function(s){ return s.flags.caseLeft; }, lines:[
      'The water at the corridor mouth is moving. The record notes outflow.',
      'Outflow requires a pump below. The pump below is not on this deck.',
      'The current runs one way and the line is anchored the other. Hold the line and go down the stair.']}
  ]
};

ROOMS.r7 = {
  name:'Vesper', sub:'Deck 2 / Long corridor',
  plate:'../room-r7.png',
  entry:0.22,
  walk:{x0:0.06, x1:0.94, y0:0.398, dy:0.018, h0:0.158, dh:0.014, hs:0.75, dyOff:16},
  onEnter:[
    {who:'Watch', text:'The corridor is flooded to the ceiling for nine metres.'},
    {who:'Mara', text:'And the door at the end?'},
    {who:'Watch', text:'The door is recorded as closed.'},
    {who:'Mara', text:'One hundred and forty.'},
    {who:'Watch', text:'The record notes the figure.'},
    {who:'Mara', text:'It goes down. Everything else down here comes at me.'}
  ],
  objects:[
    {id:'r7.flood', rect:[0.36,0.30,0.24,0.18],
     look:[{who:'Mara', text:'Ceiling to floor, nine metres, and a door at the end with light behind it.'},
           {who:'Watch', text:'The door is closed. The light is in the recorder room.'},
           {who:'Mara', text:'Then somebody left the light on eleven years ago.'}]},
    {id:'r7.airline', rect:[0.2,0.125,0.6,0.05], look:[
      {who:'Mara', text:'Air line along the ceiling. Intact. It stops at a coupling with nothing on it.'},
      {who:'Watch', text:'The air line is not recorded as broken.'},
      {who:'Mara', text:'It is not broken. It is unfinished.'}]},
    {id:'r7.hose', rect:[0.715,0.130,0.130,0.100],
     look:[{who:'Mara', text:'The coupling wants a hose. Clean end, threaded collar.'},
           {who:'Watch', text:'The record notes no hose on this deck.'},
           {who:'Mara', text:'Noted.'}],
     use:function(s, item){
       if(s.flags.airlineLive){ VESPER.say([{who:'Mara', text:'Live. The far end is breathing.'}]); return; }
       if(item === 'hose'){
         s.flags.airlineLive = true; VESPER.save();
         VESPER.say([
           {who:'Mara', text:'Clean cut end, threaded collar. It takes.'},
           {who:'Watch', text:'The air line is live. The record notes a supply at the far end.'},
           {who:'Mara', text:'Then the middle is a place I can stand in.'}]);
         VESPER.buildHotspotsNow(); return;
       }
       if(VESPER.has('hose')){
         /* the line named the hose and a player reasonably expected that to be enough */
         VESPER.take('hose');
         s.flags.airlineLive = true; VESPER.save();
         VESPER.say([
           {who:'Mara', text:'The hose out of the kit, cut end first. The collar takes it.'},
           {who:'Watch', text:'The air line is live. The record notes a supply at the far end.'},
           {who:'Mara', text:'Then the middle is a place I can stand in.'}]);
         VESPER.buildHotspotsNow(); return;
       }
       VESPER.say([{who:'Mara', text:'It wants a hose and I am not carrying one.'}]);
     }},
    {id:'r7.door', exit:true, rect:[0.775,0.285,0.14,0.14],
     look:[{who:'Mara', text:'A wheel under the water and a window with light in it.'},
           {who:'Watch', text:'The recorder room is lit. The recorder room has been lit eleven years.'},
           {who:'Mara', text:'Eleven years of light, and nobody in the room.'}],
     use:function(s){
       if(s.flags.airlineLive){ VESPER.enterRoom('r8'); return; }
       VESPER.say([{who:'Mara', text:'Nine metres of it. I get one breath and the far end is not one breath.'}]);
     }},
    {id:'r7.grate', rect:[0.44,0.42,0.10,0.05], look:[
      {who:'Mara', text:'The grate is putting water out, one direction, no change in it.'},
      {who:'Watch', text:'The grate is recorded as a drain.'},
      {who:'Mara', text:'It is running the wrong way for a drain.'}]},
    {id:'r7.marks', rect:[0.26,0.205,0.1,0.06], look:[
      {who:'Mara', text:'Groups of five, in pencil, at shoulder height.'},
      {who:'Watch', text:'The marks are not in the record.'},
      {who:'Mara', text:'Then whoever made them did not tell you.'}]},
    {id:'r7.coat', rect:[0.12,0.30,0.09,0.09], look:[
      {who:'Mara', text:'A coat on a pipe. Smaller than the one upstairs. The shoulder is torn out, not worn out.'},
      {who:'Watch', text:'The coat is not in the record.'},
      {who:'Mara', text:'Then the record was not standing here.'}]},
    {id:'r7.light', rect:[0.5,0.27,0.14,0.05], look:[
      {who:'Mara', text:'The tube is half under and it flickers with the water.'},
      {who:'Watch', text:'The fitting is rated for immersion.'},
      {who:'Mara', text:'Somebody thought about this room before it flooded.'}]},
    {id:'r7.back', exit:true, rect:[0.00,0.12,0.08,0.22], go:'r6', look:[{who:'Mara', text:'Back to the landing.'}]}
  ],
  hints:[
    {when:function(s){ return !s.flags.airlineLive; }, lines:[
      'The coupling is bare. The record notes the air line is intact.',
      'The coupling requires a hose. No hose is recorded on this deck.',
      'The tool store above has a hose cut clean. The cut end is the end the coupling wants.']},
    {when:function(s){ return s.flags.airlineLive; }, lines:[
      'The middle is full. The record notes nine metres.',
      'Nine metres is more than one breath. The record notes an air line along the ceiling.',
      'The line is live. Swim the ceiling and breathe as you go. The far door has a wheel.']}
  ]
};

ROOMS.r8 = {
  name:'Vesper', sub:'Deck 2 / Sample store',
  plate:'../room-r8.png',
  entry:0.28,
  walk:{x0:0.06, x1:0.94, y0:0.398, dy:0.018, h0:0.158, dh:0.014, hs:0.75, dyOff:16},
  onEnter:[
    {who:'Watch', text:'The sample store is a controlled space. The record requires it logged.'},
    {who:'Mara', text:'Logged by who?'},
    {who:'Watch', text:'By whoever is in it. You are in it.'},
    {who:'Mara', text:'Ninety.'},
    {who:'Watch', text:'The record notes ninety. The record does not note the way back.'},
    {who:'Mara', text:'Then I will note it for you.'}
  ],
  objects:[
    {id:'r8.rack', rect:[0.10,0.20,0.30,0.14], look:[
      {who:'Mara', text:'Every tube labelled. Every tube empty. One hand on all of them.'},
      {who:'Watch', text:'The record notes the samples were removed.'},
      {who:'Mara', text:'All of them.'}]},
    {id:'r8.drawer', rect:[0.44,0.30,0.16,0.08],
     look:function(s){
       if(s.flags.sealBroken) return [{who:'Mara', text:'Open, and empty. The record has it as logged.'}];
       return [
         {who:'Mara', text:'Wire round the handle, lead tag, WATCH\u2019s number on it.'},
         {who:'Watch', text:'The seal is mine. The drawer is not.'},
         {who:'Mara', text:'Whose is the drawer?'}];
     },
     use:function(s){
       if(s.flags.sealBroken){ VESPER.say([{who:'Mara', text:'Logged and open. There was nothing in it.'}]); return; }
       s.flags.sealBroken = true; VESPER.save();
       VESPER.say([
         {who:'Mara', text:'One sealed drawer, logging it.'},
         {who:'Watch', text:'The record wants the contents. I write them down: nothing.'},
         {who:'Mara', text:'I cannot see the contents. The seal is yours.'},
         {who:'Watch', text:'The record requires the contents. The seal may be broken.'},
         {who:'Mara', text:'You are giving me your own seal.'},
         {who:'Watch', text:'I am stating a requirement.'},
         {who:'Mara', text:'The wire comes off. The drawer is empty.'},
         {who:'Watch', text:'The seal is broken. The record notes the contents were not in it.'}
       ], function(){ VESPER.buildHotspotsNow(); });
     }},
    {id:'r8.ledger', rect:[0.60,0.26,0.12,0.06], look:[
      {who:'Mara', text:'The last page has one line on it. Below the line, white paper to the bottom.'}]},
    {id:'r8.sink', rect:[0.78,0.265,0.1,0.07], look:[
      {who:'Mara', text:'Clean sink, dripping tap, dry bowl.'},
      {who:'Watch', text:'The sink is in the record as clean.'},
      {who:'Mara', text:'Clean is not the same as dry.'}]},
    {id:'r8.fridge', rect:[0.22,0.32,0.10,0.10], look:[
      {who:'Mara', text:'The fridge is open and warm. The light inside is on.'},
      {who:'Watch', text:'The fridge was on the emergency bus.'},
      {who:'Mara', text:'It is warm now.'}]},
    {id:'r8.notes', rect:[0.5,0.185,0.08,0.05], look:[
      {who:'Mara', text:'The same sentence four times. Different words each time.'},
      {who:'Watch', text:'The notes are not in the record.'},
      {who:'Mara', text:'Somebody was trying to get it right.'}]},
    {id:'r8.window', rect:[0.87,0.15,0.12,0.1], look:[
      {who:'Mara', text:'Nothing outside. The glass is thicker than the wall.'},
      {who:'Watch', text:'The window is rated to four thousand metres.'},
      {who:'Mara', text:'Careful people built this room.'}]},
    {id:'r8.boots', rect:[0.34,0.44,0.08,0.05], look:[
      {who:'Mara', text:'Boots by the door, standing, full of water.'},
      {who:'Watch', text:'The boots are not in the record.'},
      {who:'Mara', text:'Wet boots fall over. These are standing.'}]},
    {id:'r8.door', exit:true, rect:[0.02,0.14,0.1,0.24],
     look:[{who:'Mara', text:'The door on to the recorder room.'}],
     use:function(s){
       if(s.flags.sealBroken){ VESPER.enterRoom('r9'); return; }
       VESPER.say([{who:'Watch', text:'The record requires this room logged before the next one is entered.'}]);
     }},
    {id:'r8.back', exit:true, rect:[0.88,0.12,0.10,0.22], go:'r7', look:[{who:'Mara', text:'Back to the corridor.'}]}
  ],
  hints:[
    {when:function(s){ return !s.flags.sealBroken; }, lines:[
      'The drawer is sealed. The record requires it logged.',
      'The record requires the contents. A seal is a requirement, not a lock.',
      'State the drawer and break the seal. The record takes the contents after.']},
    /* with the drawer logged the old list matched nothing and the hint said "nothing
       outstanding" in a room with two dead ends in it, which reads as a lie */
    {when:function(s){ return s.flags.sealBroken; }, lines:[
      'The drawer is logged and empty. The door at the back wants the room entered in the record.',
      'The ledger and the notes are both dead ends. The way on is the door you came for.',
      'The door at the back is open now. Walk it.']}
  ]
};



ROOMS.r9 = {
  name:'Vesper', sub:'Deck 2 / Recorder room',
  plate:'../room-r9.png',
  entry:0.30,
  walk:{x0:0.06, x1:0.94, y0:0.345, dy:0.030, h0:0.158, dh:0.014, hs:0.75, dyOff:0},
  onEnter:[
    {who:'Watch', text:'You are in the recorder room. The record is kept here.'},
    {who:'Mara', text:'Kept, or made?'},
    {who:'Watch', text:'Kept. It was made everywhere.'}
  ],
  objects:[
    {id:'r9.deck', rect:[0.54,0.16,0.32,0.22],
     look:[{who:'Mara', text:'Two spindles. The left one is turning, and the spool on it is not the spool in my hand.'},
           {who:'Mara', text:'My spool fits the right one. The right spindle is the record.'}]},
    {id:'r9.register', rect:[0.28,0.17,0.20,0.09],
     look:[{who:'Mara', text:'A board of seals, each numbered. One number is missing and the gap is clean.'}],
     use:function(s){
       /* the grant is the answer itself, set by the button that gives it, so a tap that
          lands on the room while this is talking cannot lock the player out of r10 */
       if(s.flags.sealAnswer){ VESPER.say([{who:'Watch', text:'Seal fourteen is answered.'}]); return; }
       VESPER.say([
         {who:'Mara', text:'One seal missing off the board. Number fourteen, and the gap is clean.'},
         {who:'Watch', text:'Seal fourteen was broken at 13:41 by a hand in this station. The record does not name hands. I want the contents.'},
         {who:'Watch', text:'State what was in the drawer.', setAs:'sealAnswer', options:[
           {text:'The drawer was empty.', then:[{who:'Watch', text:'Noted. The seal is answered.'}]},
           {text:'One tube, labelled, and the tube was empty.', then:[{who:'Watch', text:'Noted. The seal is answered.'}]},
           {text:'I did not open it far enough to see.', then:[{who:'Watch', text:'Noted. The seal is answered.'}]}
         ]}
       ]);
     }},
    {id:'r9.tape', rect:[0.87,0.15,0.13,0.26], look:[
      {who:'Mara', text:'Hundreds of reels. The last forty are blank.'},
      {who:'Watch', text:'The blanks are for the next forty years.'},
      {who:'Mara', text:'That is a lot of confidence for a station with a wet floor.'}]},
    {id:'r9.chair', rect:[0.45,0.27,0.09,0.12], look:[
      {who:'Mara', text:'Bolted down, worn at the front edge. Whoever sat here leaned at the tape, not at the desk.'},
      {who:'Watch', text:'The operator sat here for nine years.'},
      {who:'Mara', text:'What was the operator called?'},
      {who:'Watch', text:'Hale.'}]},
    {id:'r9.floodline', rect:[0.29,0.255,0.16,0.07], look:[
      {who:'Mara', text:'Salt at chest height, and everything under it has been scrubbed.'},
      {who:'Watch', text:'The record does not note the scrubbing.'},
      {who:'Mara', text:'The scrubbing is the only thing in this room that is not in the record.'}]},
    {id:'r9.hatch', exit:true, rect:[0.09,0.11,0.19,0.25], look:[{who:'Mara', text:'A door in the aft bulkhead, dogged from this side, and warm to the back of the hand.'}],
     use:function(s){
       if(s.flags.sealAnswer){ VESPER.enterRoom('r10'); return; }
       VESPER.say([{who:'Mara', text:'Dogged from this side.'},
                   {who:'Watch', text:'The door does not open while a seal is unanswered.'}]);
     }},
    {id:'r9.back', exit:true, rect:[0.00,0.18,0.08,0.22], go:'r8', look:[{who:'Mara', text:'Back toward the shaft.'}]}
  ],
  hints:[{when:function(s){ return s.flags.sealAnswer; }, lines:[
    'Seal fourteen is answered. The way on is the door in the aft bulkhead, on the left.',
    'The door on the left is dogged from this side. It will open for you now.',
    'Left. The door with the wheel on it.']},
   {when:function(s){ return !s.flags.sealAnswer; }, lines:[
    'The record wants the contents of a drawer it would not open.',
    'The board of seals has a gap where fourteen was. WATCH will not close it without an answer.',
    'Answer the seal board on the wall. Any answer closes it, and WATCH writes down what you say.']}]
};

ROOMS.r10 = {
  name:'Vesper', sub:'Deck 2 / Hale',
  plate:'../room-r10.png',
  entry:0.34,
  walk:{x0:0.06, x1:0.94, y0:0.335, dy:0.030, h0:0.158, dh:0.014, hs:0.75, dyOff:0},
  onEnter:[
    {who:'Hale', text:'You came through the store.'},
    {who:'Mara', text:'I came through the store.'},
    {who:'Hale', text:'Then you know what is in the drawer.'},
    {who:'Mara', text:'The drawer was empty.'},
    {who:'Hale', text:'Yes.'}
  ],
  objects:[
    /* tapping the man asks the question. The why hotspot sits on his head and a player who
       reached for his face or his hands got a description and no way on, which is the same
       fault as the register: the thing that answers is not the thing you would touch. */
    {id:'r10.hale', rect:[0.40,0.21,0.17,0.14], look:[
      {who:'Mara', text:'A man in a dry suit with the hood down. His hands are clean and his cuffs are wet.'}],
     use:function(s){
       if(s.flags.haleChoice){ VESPER.say([{who:'Hale', text:'You have said your piece. I have said mine.'}]); return; }
       VESPER.say([
         {who:'Mara', text:'Eleven years.'},
         {who:'Hale', text:'The bus needs a hand on it every nine hours. The recorder needs a spool every forty days.'},
         {who:'Mara', text:'Nobody is reading it.'},
         {who:'Hale', text:'That is not the same as it not being read.'},
         {who:'Mara', text:'It is exactly the same.'},
         {who:'Hale', text:'Then say it into the microphone and I will believe you.'},
         {who:'Hale', text:'Take the spool. It is on the right spindle, and the right spindle is the record.'},
         {who:'Watch', text:'State your position.', setAs:'haleChoice', options:[
           {text:'Come up with me.',
            then:[{who:'Hale', text:'No.'},
                  {who:'Hale', text:'You have said your piece. I have said mine. Go up while the water is still below the hatch.'}],
            done:function(){ VESPER.exit('setting2'); }},
           {text:'I am taking the spool and leaving you the station.',
            then:[{who:'Hale', text:'Then take it. Do not make it a kindness and do not come back down for me.'},
                  {who:'Hale', text:'You have said your piece. I have said mine. Go up while the water is still below the hatch.'}],
            done:function(){ VESPER.exit('setting2'); }}
         ]}
       ]);
     }},
    {id:'r10.bench', rect:[0.855,0.19,0.11,0.09], look:[
      {who:'Mara', text:'A workbench, a soldering iron, and forty small repairs done to the same board.'}]},
    {id:'r10.bed', rect:[0.1,0.205,0.22,0.13], look:[
      {who:'Mara', text:'A cot, made. Not tidy. Made, the way you make a bed you expect to come back to.'}]},
    {id:'r10.marks', rect:[0.52,0.13,0.09,0.08], look:[
      {who:'Mara', text:'Eleven marks on the bulkhead, in a column, each one a year.'},
      {who:'Hale', text:'I stopped at eleven. It seemed like enough to be going on with.'}]},
    {id:'r10.spool', rect:[0.58,0.19,0.07,0.09], look:[
      {who:'Mara', text:'A spool on the bench, unwound, the tape run through his fingers until it went slack.'},
      {who:'Hale', text:'I played it once. It is the last eleven minutes of the deck before the water.'},
      {who:'Mara', text:'Whose voice?'},
      {who:'Hale', text:'Renner\u2019s.'}]},
    {id:'r10.shaft', exit:true, rect:[0.84,0.045,0.14,0.22], hidden:function(s){ return !s.flags.haleChoice; },
     look:[{who:'Mara', text:'The shaft up. A ladder, a long climb, and then the surface.'}],
     use:function(s){
       VESPER.say([
         {who:'Mara', text:'The spool is sealed and it is recording. Whatever I say on the way up is on it.'},
         {who:'Hale', text:'Then say something worth eleven years.'}
       ], function(){ VESPER.exit('setting2'); });
     }},
    {id:'r10.back', exit:true, rect:[0.00,0.08,0.10,0.22], go:'r9', look:[{who:'Mara', text:'Back to the recorder room.'}]}
  ],
  hints:[{when:function(){ return true; }, lines:[
    'He is not standing in the way of anything.',
    'He has kept the recorder running by hand for eleven years.',
    'He will give you the spool. He wants the last eleven years to be somebody else\u2019s.']}]
};
