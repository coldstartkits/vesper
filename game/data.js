/* Vesper - rooms, objects, text. R1 written; R2-R5 wired with placeholder text. */

var IDLE = '../idle.png';
var POSES = ['../walk1.png','../walk2.png','../walk3.png','../walk4.png'];

var ITEMS = {
  tag:     {name:'crew tag'},
  prybar:  {name:'pry bar'},
  lamp:    {name:'helmet lamp'},
  spool:   {name:'log spool'},
  torch:   {name:'torch'}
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
      {who:'Mara', text:'The hatch to deck two. Shut, and the paint is broken at the grip of the wheel.'}],
     use:function(s){
       if(s.flags.pumpRunning){ VESPER.enterRoom('r5'); return; }
       VESPER.say([{who:'Mara', text:'Deck two is at four atmospheres. This side is at one. The hatch will not move.'}]);
     }},
    {id:'r1.wheel', rect:[0.575,0.30,0.10,0.10], look:[
      {who:'Mara', text:'Brass, worn smooth in the middle. Hands did that, not water.'}]},
    {id:'r1.pump', rect:[0.02,0.20,0.20,0.22], look:[
      {who:'Mara', text:'The pump. Dead, and the casing is warm, which is the wrong way round.'}],
     use:function(s){
       if(s.flags.power){ s.flags.pumpRunning = true; VESPER.save();
         VESPER.say([{who:'Mara', text:'It turns over on the third try. Somewhere below, the water starts moving the other way.'}]);
         return; }
       VESPER.say([{who:'Mara', text:'No power on this circuit. The bus is WATCH s, and WATCH wants a name.'}]);
     }},
    {id:'r1.valve', rect:[0.13,0.235,0.08,0.08], look:[
      {who:'Mara', text:'The red wheel turns freely. The valve was never the problem.'}]},
    {id:'r1.gauges', rect:[0.06,0.10,0.13,0.08], look:[
      {who:'Mara', text:'Brass gauges, all at zero. All but one, which sits at four and does not move.'}]},
    {id:'r1.locker', rect:[0.80,0.16,0.14,0.22], open:[
      {who:'Mara', text:'The door gives with a sound like a held breath. Hale s kit. His tag is on the hook.'}],
     needs:'prybar', gives:'tag',
     locked:[{who:'Mara', text:'Jammed. The door is bent outward, which means it was bent from the inside.'}]},
    {id:'r1.case', rect:[0.74,0.33,0.09,0.05], look:[
      {who:'Mara', text:'A metal case, dry, open. Not mine. Somebody unpacked something here and left the box.'}]},
    {id:'r1.coat', rect:[0.70,0.33,0.05,0.10], look:[
      {who:'Mara', text:'A coat over the rail. Stiff with salt. Every pocket turned out.'}]},
    {id:'r1.stairwell', rect:[0.42,0.46,0.16,0.14], look:[
      {who:'Mara', text:'Steps down into the water. The water is lit from underneath.'}]},
    {id:'r1.lamp', rect:[0.55,0.09,0.08,0.09], look:[
      {who:'Mara', text:'A caged lamp, still burning. The bus is alive, then. It is just not mine.'}]},
    {id:'r1.tidemark', rect:[0.20,0.33,0.10,0.05], look:[
      {who:'Mara', text:'A scum line on the bulkhead. It has been at this height a long time. It is rising.'}]},
    {id:'r1.grille', rect:[0.33,0.16,0.07,0.05], look:[
      {who:'Mara', text:'A speaker grille in the bulkhead. WATCH speaks from here.'}],
     use:function(){
       VESPER.say([
         {who:'Mara', text:'WATCH. I am here for the log spool. I need deck two.'},
         {who:'Watch', text:'The record requires a name.'},
         {who:'Mara', text:'Mara Voss. Contract 4471.'},
         {who:'Watch', text:'That is a contract. Names are on the crew list.'}
       ]);
     }},
    {id:'r1.kit', rect:[0.10,0.40,0.10,0.06], look:[
      {who:'Mara', text:'My kit. Four hours of air, one way out, and nothing in it I did not bring.'}]},
    {id:'r1.crate', rect:[0.62,0.34,0.08,0.05], look:[
      {who:'Mara', text:'Pipe fittings, sorted by size, labelled. One slot empty, and the label is still there.'}]},
    {id:'r1.toR2', rect:[0.895,0.195,0.105,0.160],
     use:function(s){
       if(s.flags.storeOpen){ VESPER.enterRoom('r2'); return; }
       VESPER.say([{who:'Watch', text:'The tool store is closed. It was closed before you arrived.'},
                   {who:'Mara', text:'Noted. I need what is inside it.'},
                   {who:'Watch', text:'Your requirement is recorded. A key is not.'}]);
     },
     look:[{who:'Mara', text:'The tool store door. There is a keypad beside it.'}]},
    {id:'r1.keypad', rect:[0.80,0.26,0.06,0.08],
     look:[{who:'Mara', text:'Four digits. The top row is worn pale and the rest of the pad is not.'}],
     use:function(s){
       if(s.flags.storeOpen){ VESPER.say([{who:'Mara', text:'It is already open.'}]); return; }
       if(s.flags.codeKnown){
         s.flags.storeOpen = true; VESPER.save();
         VESPER.say([{who:'Watch', text:'The tool store is open. The method was not force.'},
                     {who:'Mara', text:'The method was the code.'}]);
         return;
       }
       VESPER.say([{who:'Mara', text:'WATCH. The keypad.'},
                   {who:'Watch', text:'The door requires a code. No code is in the record.'},
                   {who:'Mara', text:'Where would a code be, if it were in the record?'},
                   {who:'Watch', text:'The record does not hold written things. It holds what was said.'},
                   {who:'Mara', text:'Then I will go and read the walls.'}]);
     }},
    {id:'r1.toR3', rect:[0.01,0.13,0.06,0.18], go:'r3', look:[{who:'Mara', text:'The crew office, through the bulkhead door.'}]},
    {id:'r1.toR4', rect:[0.34,0.10,0.10,0.06], go:'r4', look:[{who:'Mara', text:'The generator room, aft.'}]}
  ],
  hints:[
    {when:F('pumpRunning'), lines:['The deck is equalised. The hatch is open.']},
    {when:not('power'), lines:[
      'The pump circuit is closed to you. The record has no name to open it with.',
      'A name is on the crew list. The crew list is in the generator room.',
      'Hale s tag is in the locker in this room. The locker is jammed. A pry bar is in the tool store. The tool store wants four digits, and the digits are on the board in the office, under the lamp.']},
    {when:F('power'), lines:['The bus is live. The pump is waiting for you to ask it.']}
  ]
};

ROOMS.r2 = {
  name:'Vesper', sub:'Deck 3 / Tool store',
  plate:'../room-toolstore.png',
  entry:0.30,
  walk:{x0:0.06, x1:0.94, y0:0.440, dy:0.020, h0:0.166, dh:0.012, hs:0.75, dyOff:16},
  onEnter:[{who:'Mara', text:'A tool store with a keypad. Somebody did not want the tools taken.'}],
  objects:[
    {id:'r2.keypad', rect:[0.70,0.28,0.10,0.10],
     look:[{who:'Mara', text:'Four digits. The top row is worn to the metal.'}],
     use:function(s){
       if(s.flags.codeKnown){ s.flags.storeOpen = true; VESPER.save();
         VESPER.say([{who:'Mara', text:'Four digits. The bolt draws back.'}]); return; }
       VESPER.say([{who:'Mara', text:'I do not know the code. I am not going to guess four digits in a station that records everything.'}]);
     }},
    {id:'r2.door', rect:[0.70,0.18,0.16,0.10], look:[{who:'Mara', text:'Steel, forced once before, welded and painted over.'}]},
    {id:'r2.prybar', rect:[0.14,0.26,0.10,0.06], hidden:function(s){ return !s.flags.storeOpen; },
     take:[{who:'Mara', text:'A pry bar. The only thing on the shelf not in its outline.'}], gives:'prybar'},
    {id:'r2.pegboard', rect:[0.30,0.14,0.30,0.14], look:[
      {who:'Mara', text:'Eleven outlines, nine tools. Two gaps, and somebody has written the missing ones on the board in pencil.'}]},
    {id:'r2.bench', rect:[0.08,0.30,0.34,0.08], look:[
      {who:'Mara', text:'A valve, a rag, a mug. A job stopped in the middle and never picked up.'}]},
    {id:'r2.drain', rect:[0.44,0.40,0.08,0.04], look:[
      {who:'Mara', text:'Water going down the drain. Slowly. Something is already moving water in this station.'}]},
    {id:'r2.back', rect:[0.86,0.24,0.12,0.20], go:'r1', look:[{who:'Mara', text:'Back to the pump room.'}]}
  ],
  hints:[{when:function(){return true;}, lines:[
    'The door is closed. The record does not open doors.',
    'Four digits are written where writing can be removed.',
    'The board in the crew office. Wiping does not remove pressure. Hold the lamp across it.']}]
};

ROOMS.r3 = {
  name:'Vesper', sub:'Deck 3 / Crew office',
  plate:'../room-r3.png',
  entry:0.34,
  walk:{x0:0.06, x1:0.94, y0:0.337, dy:0.056, h0:0.158, dh:0.012, hs:0.75, dyOff:0},
  onEnter:[{who:'Mara', text:'Four desks for a crew of four. Three of them are tidy.'}],
  objects:[
    {id:'r3.whiteboard', rect:[0.124,0.132,0.174,0.065],
     look:[{who:'Mara', text:'A whiteboard, wiped. There is a number in the corner and a smear where the rest of it was.'}],
     use:function(s, item){
       if(item === 'lamp'){ s.flags.codeKnown = true; VESPER.save();
         VESPER.say([{who:'Mara', text:'Held low, the lamp finds them. Four digits, pressed into the board by a hand that wrote hard.'},
                     {who:'Mara', text:'Four, one, nine, two.'}]); return; }
       VESPER.say([{who:'Mara', text:'The board is wiped. The surface is not smooth where the writing was.'}]);
     }},
    {id:'r3.logbook', rect:[0.030,0.205,0.090,0.050], look:[
      {who:'Mara', text:'The log. Last entry, eleven years ago, in a hand that gets smaller towards the end.'},
      {who:'Renner', text:'If you are hearing this, the deck is already wet. Tell him the valve was never the problem.'}]},
    {id:'r3.terminal', rect:[0.764,0.221,0.091,0.036], look:[
      {who:'Mara', text:'WATCH s terminal. A prompt, waiting for a name, blinking at the speed of something patient.'}]},
    {id:'r3.calendar', rect:[0.427,0.141,0.070,0.048], look:[
      {who:'Mara', text:'A wall calendar, eleven years old. November has a ring around the fourteenth.'}]},
    {id:'r3.noticeboard', rect:[0.316,0.134,0.098,0.057], look:[
      {who:'Mara', text:'A rota, a safety poster, and a photograph with one face folded back.'}]},
    {id:'r3.back', rect:[0.86,0.24,0.12,0.20], go:'r1', look:[{who:'Mara', text:'Back to the pump room.'}]}
  ],
  hints:[{when:function(){return true;}, lines:[
    'The board has been wiped. Wiping is not the same as removing.',
    'The digits were pressed into the surface. Pressure needs light at an angle.',
    'Use the helmet lamp on the whiteboard, held low across it.']}]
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
      {who:'Mara', text:'Running, and the note is a third low. The floor hums up through the boots.'},
      {who:'Watch', text:'The generator is within tolerance.'},
      {who:'Mara', text:'It is not.'}]},
    {id:'r4.panel', rect:[0.42,0.18,0.12,0.11], look:[
      {who:'Mara', text:'Every breaker closed but one. That one has been wired around with a length of copper.'}]},
    {id:'r4.crewlist', rect:[0.12,0.16,0.15,0.08], look:[
      {who:'Mara', text:'Four names printed on card. The last is Hale\u2019s. The space after it is clean.'},
      {who:'Watch', text:'Hale is on the crew list. Hale is not present.'},
      {who:'Mara', text:'There is a space after his name.'},
      {who:'Watch', text:'The space is for a name. No name is in the record.'},
      {who:'Mara', text:'Somebody has wiped the dust off that space.'}]},
    {id:'r4.reader', rect:[0.60,0.26,0.09,0.08],
     look:[{who:'Mara', text:'A slot, and a light that is amber and not red.'},
           {who:'Watch', text:'Amber is not a refusal.'},
           {who:'Mara', text:'Then it is waiting.'}],
     use:function(s, item){
       if(item === 'tag'){
         s.flags.logged = true; VESPER.save();
         VESPER.say([{who:'Mara', text:'Tag in the slot. Amber to green.'},
                     {who:'Watch', text:'The record now holds a name.'},
                     {who:'Mara', text:'It is not my name.'},
                     {who:'Watch', text:'Your name is not required. A name is.'}]);
         return;
       }
       VESPER.say([{who:'Mara', text:'Nothing in the slot. Nothing happens.'},
                   {who:'Watch', text:'The reader is not a lock. The reader is a list.'},
                   {who:'Mara', text:'Then it wants something I do not have.'},
                   {who:'Watch', text:'A list of names. You are not carrying one.'}]);
     }},
    {id:'r4.pumpswitch', rect:[0.28,0.22,0.10,0.10],
     look:[{who:'Mara', text:'The switch will not close. There is a small screen above it, and the screen is blank.'}],
     use:function(s){
       if(s.flags.power){ VESPER.say([{who:'Mara', text:'It is already live.'}]); return; }
       if(s.flags.logged){
         s.flags.power = true; VESPER.save();
         VESPER.say([{who:'Mara', text:'Green. The switch closes.'},
                     {who:'Watch', text:'The pump circuit is live. The pump is running.'},
                     {who:'Mara', text:'Then the deck is equalising.'},
                     {who:'Watch', text:'The level on deck two is rising.'}]);
         return;
       }
       VESPER.say([{who:'Mara', text:'The switch moves a centimetre and stops.'},
                   {who:'Watch', text:'The circuit is not authorised.'},
                   {who:'Mara', text:'Who authorises it?'},
                   {who:'Watch', text:'The crew list does. I read it.'}]);
     }},
    {id:'r4.exhaust', rect:[0.24,0.10,0.10,0.08], look:[
      {who:'Mara', text:'The stack is too hot to hold a hand near. The heat goes up into the deck above.'}]},
    {id:'r4.defenders', rect:[0.72,0.20,0.08,0.07], look:[
      {who:'Mara', text:'Two pairs on three hooks. The label under the empty hook has been peeled off clean.'}]},
    {id:'r4.extinguisher', rect:[0.84,0.30,0.06,0.08], look:[
      {who:'Mara', text:'Full, tagged, and the tag is nine years out of date.'}]},
    {id:'r4.drum', rect:[0.50,0.30,0.08,0.09], look:[
      {who:'Mara', text:'Half full. The bung has been levered out, and the marks in the brass are wide and flat.'}]},
    {id:'r4.gauges', rect:[0.06,0.14,0.10,0.06], look:[
      {who:'Mara', text:'One needle, sitting a third below the mark the plate says it should hold.'}]},
    {id:'r4.back', rect:[0.86,0.24,0.12,0.20], go:'r1', look:[{who:'Mara', text:'Back to the pump room.'}]}
  ],
  hints:[
    {when:function(s){ return !s.flags.logged; }, lines:[
      'The switch is not authorised. The reader beside it is waiting.',
      'The reader is a list, not a lock. It wants a name that is already written.',
      'The crew list is on the wall behind you. The blank after Hale is the shape of a tag, and the tag is in your kit.']},
    {when:function(s){ return s.flags.logged && !s.flags.power; }, lines:[
      'A name is in the record. The circuit is still open.',
      'The switch is the thing that closes it. It has been waiting eleven years.',
      'Close the pump circuit switch. Then the pump in the other room will answer.']}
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
         VESPER.say([{who:'Mara', text:'It is open. The water is not coming in. It is going out, slowly.'}]);
         return;
       }
       s.flags.hatchOpen = true; VESPER.save();
       VESPER.say([
         {who:'Mara', text:'The wheel comes round and the hatch lets go of the wall with a sound like a door closing somewhere else.'},
         {who:'Mara', text:'Deck two is not a room. Deck two is water, to the ceiling, and it is going down a centimetre at a time.'},
         {who:'Watch', text:'The record notes the hatch is open. The record notes the diver is still on deck three.'},
         {who:'Mara', text:'The diver is thinking.'}
       ]);
     }},
    {id:'r5.gauge', rect:[0.34,0.18,0.08,0.06], look:[
      {who:'Mara', text:'Three atmospheres and falling. The needle moves about as fast as a minute hand, which is the wrong speed for a gauge.'}]},
    {id:'r5.ladder', rect:[0.42,0.34,0.14,0.18], look:[
      {who:'Mara', text:'The ladder goes down into it. The top three rungs are dry. The fourth is not.'}]},
    {id:'r5.below', rect:[0.36,0.44,0.22,0.12], look:[
      {who:'Mara', text:'The water below the hatch is lit from underneath, and it is moving, and it is not still enough to see through.'}]},
    {id:'r5.stencil', rect:[0.22,0.14,0.16,0.07], look:[
      {who:'Mara', text:'DECK 2 - FLOODED. Painted over, then painted again, as if the second coat would settle it.'}]},
    {id:'r5.descend', rect:[0.42,0.52,0.18,0.12], hidden:function(s){ return !s.flags.hatchOpen; },
     use:function(s){
       VESPER.say([
         {who:'Mara', text:'Three hours of air. One way down. The spool is on deck two and it has been recording for eleven years.'},
         {who:'Mara', text:'The line goes taut, and the water closes over the lamp.'}
       ], function(){ VESPER.finish('setting1'); });
     },
     look:[{who:'Mara', text:'Down. Into it.'}]},
    {id:'r5.back', rect:[0.86,0.24,0.12,0.20], go:'r1', look:[{who:'Mara', text:'Back to the pump room.'}]}
  ],
  hints:[
    {when:function(s){ return !s.flags.hatchOpen; }, lines:[
      'The gauge is falling. The hatch is the thing between you and the rest of the contract.',
      'The wheel turns once the pressure is off it. The pressure is off it.',
      'Turn the hatch wheel. Then decide whether the water is a reason or a door.']},
    {when:function(s){ return s.flags.hatchOpen; }, lines:['The hatch is open. The way down is water, and the water is going down.']}
  ]
};


/* ---------- setting two: R9 recorder room, R10 Hale ---------- */
ROOMS.r9 = {
  name:'Vesper', sub:'Deck 2 / Recorder room',
  plate:'../room-r9.png',
  entry:0.30,
  walk:{x0:0.06, x1:0.94, y0:0.343, dy:0.038, h0:0.158, dh:0.014, hs:0.75, dyOff:0},
  onEnter:[
    {who:'Watch', text:'You are in the recorder room. The record is kept here.'},
    {who:'Mara', text:'Kept, or made?'},
    {who:'Watch', text:'Kept. It was made everywhere.'}
  ],
  objects:[
    {id:'r9.deck', rect:[0.54,0.16,0.32,0.22],
     look:[{who:'Mara', text:'Two spindles. The left one is turning, and the spool on it is not the spool in my hand.'},
           {who:'Mara', text:'My spool fits the right one. The right spindle is the record.'}]},
    {id:'r9.register', rect:[0.29,0.17,0.14,0.13],
     look:[{who:'Mara', text:'A board of seals, each numbered. One number is missing and the gap is clean.'}],
     use:function(s){
       if(s.flags.sealAnswered){ VESPER.say([{who:'Watch', text:'Seal fourteen is answered.'}]); return; }
       VESPER.say([
         {who:'Mara', text:'One seal missing off the board. Number fourteen.'},
         {who:'Watch', text:'Seal fourteen was broken at 13:41.'},
         {who:'Mara', text:'By me.'},
         {who:'Watch', text:'By a hand in this station. The record does not name hands. I want the contents.'},
         {who:'Watch', text:'State what was in the drawer.', setAs:'sealAnswer', options:[
           {text:'The drawer was empty.', then:[{who:'Watch', text:'Noted. The seal is answered.'}]},
           {text:'One tube, labelled, and the tube was empty.', then:[{who:'Watch', text:'Noted. The seal is answered.'}]},
           {text:'I did not open it far enough to see.', then:[{who:'Watch', text:'Noted. The seal is answered.'}]}
         ]}
       ], function(){ s.flags.sealAnswered = true; VESPER.save(); });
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
    {id:'r9.floodline', rect:[0.29,0.31,0.16,0.07], look:[
      {who:'Mara', text:'Salt at chest height, and everything under it has been scrubbed.'},
      {who:'Watch', text:'The record does not note the scrubbing.'},
      {who:'Mara', text:'The scrubbing is the only thing in this room that is not in the record.'}]},
    {id:'r9.hatch', rect:[0.09,0.11,0.19,0.25], look:[{who:'Mara', text:'A door in the aft bulkhead, dogged from this side, and warm to the back of the hand.'}],
     use:function(s){
       if(s.flags.sealAnswered){ VESPER.enterRoom('r10'); return; }
       VESPER.say([{who:'Mara', text:'Dogged from this side.'},
                   {who:'Watch', text:'The door does not open while a seal is unanswered.'}]);
     }},
    {id:'r9.back', rect:[0.00,0.18,0.08,0.22], go:'r5', look:[{who:'Mara', text:'Back toward the shaft.'}]}
  ],
  hints:[{when:function(s){ return !s.flags.sealAnswered; }, lines:[
    'The record wants the contents of a drawer it would not open.',
    'The board of seals has a gap where fourteen was. WATCH will not close it without an answer.',
    'Answer the register. Any answer closes it, and WATCH writes down what you say.']}]
};

ROOMS.r10 = {
  name:'Vesper', sub:'Deck 2 / Hale',
  plate:'../room-r10.png',
  entry:0.34,
  walk:{x0:0.06, x1:0.94, y0:0.330, dy:0.038, h0:0.158, dh:0.014, hs:0.75, dyOff:0},
  onEnter:[
    {who:'Hale', text:'You came through the store.'},
    {who:'Mara', text:'I came through the store.'},
    {who:'Hale', text:'Then you know what is in the drawer.'},
    {who:'Mara', text:'The drawer was empty.'},
    {who:'Hale', text:'Yes.'}
  ],
  objects:[
    {id:'r10.hale', rect:[0.40,0.21,0.17,0.14], look:[
      {who:'Mara', text:'A man in a dry suit with the hood down. His hands are clean and his cuffs are wet.'}]},
    {id:'r10.why', rect:[0.44,0.23,0.09,0.09], look:[{who:'Mara', text:'He is waiting for me to ask.'}],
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
           {text:'Come up with me.', then:[{who:'Hale', text:'No.'}]},
           {text:'I am taking the spool and leaving you the station.', then:[{who:'Hale', text:'Yes.'}]}
         ]}
       ]);
     }},
    {id:'r10.bench', rect:[0.75,0.19,0.11,0.09], look:[
      {who:'Mara', text:'A workbench, a soldering iron, and forty small repairs done to the same board.'}]},
    {id:'r10.bed', rect:[0.19,0.17,0.22,0.13], look:[
      {who:'Mara', text:'A cot, made. Not tidy. Made, the way you make a bed you expect to come back to.'}]},
    {id:'r10.marks', rect:[0.55,0.13,0.09,0.08], look:[
      {who:'Mara', text:'Eleven marks on the bulkhead, in a column, each one a year.'},
      {who:'Hale', text:'I stopped at eleven. It seemed like enough to be going on with.'}]},
    {id:'r10.spool', rect:[0.58,0.19,0.07,0.09], look:[
      {who:'Mara', text:'A spool on the bench, unwound, the tape run through his fingers until it went slack.'},
      {who:'Hale', text:'I played it once. It is the last eleven minutes of the deck before the water.'},
      {who:'Mara', text:'Whose voice?'},
      {who:'Hale', text:'Renner\u2019s.'}]},
    {id:'r10.back', rect:[0.00,0.08,0.10,0.22], go:'r9', look:[{who:'Mara', text:'Back to the recorder room.'}]}
  ],
  hints:[{when:function(){ return true; }, lines:[
    'He is not standing in the way of anything.',
    'He has kept the recorder running by hand for eleven years.',
    'He will give you the spool. He wants the last eleven years to be somebody else\u2019s.']}]
};
