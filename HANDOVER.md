# VESPER — handover notes

Written 16 December 2026 by the build agent, for whoever picks this up next.
Everything here was measured on the artefacts, not estimated. Where a number has a
date on it, re-measure before relying on it.

---

## 1. Where the code lives

**Repo:** `coldstartkits/vesper`. One branch, `main`. GitHub Pages serves from the
repo root. There is no build step on the server: what is committed is what is served.

| Path in repo | What it is | State |
| --- | --- | --- |
| `index.html` (root) | The live build | 33,558 bytes, 5 rooms, setting one only |
| `assets/` (root) | 9 PNGs the live build loads | current |
| `staging/index.html` | The 7-room build, single file | 172,843 bytes, noindex, unlinked |
| `staging/` | nothing else | — |

- Live: https://coldstartkits.github.io/vesper/ — setting one, five rooms, hotfixed.
- Staging: https://coldstartkits.github.io/vesper/staging/ — seven rooms. Starts in
  the recorder room. `?room=r3`, `?room=r9`, `?room=r10` opens a room directly. This
  is the thing to work in.
- The live root file carries the 13:28 hotfix (commit d1279fa, three lines) for the
  TypeError that broke every interactive object. Do not rebuild the live file from an
  older copy without that fix.

**The repo holds built files only. The sources are in the docs attached to this
handover** — `game/index.html`, `game/data.js`, `game/engine.js` and the two builders.
Nothing in the repo can be edited to change game behaviour; it has to be rebuilt.
If those five files are lost, the game can only be changed by editing a 172 KB
minified-ish single file by hand, which is exactly as bad as it sounds.

**A full-file seven-room build** (separate `index.html` 41,496 bytes + twelve PNGs in
`assets/`) was built and handed over on 15 Dec for a promotion that has not happened.
It is not in the repo. If it is lost, `build-full.py` regenerates it from the sources
in one second.

## 2. What is actually playable today

### Live build (root `index.html`) — five rooms, one chain, no choices
- **Deck 3 / Pump room** (r1): start. Gauge, hatch wheel, pump.
- **Deck 3 / Tool store** (r2): keypad, the cut hose, the pry bar.
- **Deck 3 / Crew office** (r3): four desks, Renner's tape, the crew tag.
- **Deck 3 / Generator room** (r4): power.
- **Deck 3 / Hatch** (r5): the hatch wheel, and the way down.

The chain that works end to end, verified in a browser through the tap path:
`codeKnown → storeOpen → prybar → tag → logged → power → pumpRunning → hatchOpen`.
Everything else in those five rooms is examine text and hints. There are no choices,
no inventory puzzles beyond the chain, and no way to fail.

**Measured length:** 70 lines / 870 words of text = about 4 minutes of reading at
3.4 s a line, about 8 minutes of play with walking. Not 25 minutes. That measurement
is why the schedule question went back to the user.

### Staging build — the same five rooms plus two
- **Deck 2 / Recorder room** (r9): new. Recorder console with two reels, the chair,
  the seal board, the aft hatch. Seven hotspots.
- **Deck 2 / Hale** (r10): new. Cot, table, hooks, the marks on the bulkhead. Seven
  hotspots. Hale speaks his five opening lines from the room; **he is not painted** —
  his hotspot is the chair and the table. This was left as-is deliberately, pending
  a decision from the user on whether the empty chair is the point.
- **The choice mechanic** works and is proven through the tap path: tap the seal
  board in r9, three options appear, the answer is stored verbatim in
  `state.flags.sealAnswer`, `sealAnswered` gates the hatch, and the hatch leads to r10.
- In staging the chain runs r5 → r9 → r10 directly. **R6, R7 and R8 do not exist**,
  so the hatch shortcut is currently the whole of setting two.

### What does not exist at all
- Setting three. Outline only (`setting3-outline.md`).
- The air / swimming mechanic designed in `setting2-outline.md`. Not one line of it is
  in the engine.
- Sound. Any of it.
- A title screen, an ending screen, or a way to replay without clearing storage.
- Anything that makes the game longer. The density problem in §4 is the real one.

## 3. What is half-built and would break if touched carelessly

1. **The stage geometry is now tied to the plate aspect.** `.stage` uses
   `height:min(100dvh,216.3vw)` and `aspect-ratio:773/1672` so the plate is never
   cropped at any window size. 216.3 is 100 × 1672/773. If a plate with a different
   aspect is ever painted, both builders and that CSS constant have to change together,
   or every room's floor line moves.
2. **Every hotspot rect is a hand-measured fraction of its own plate.** 7 per room,
   `[x, y, w, h]` in `data.js`. A repaint invalidates all of them. There is no tool
   that derives them.
3. **Every walk band is fitted to that plate's deck lip** (`y0`, `dy` in `data.js`).
   The rule: feet sit a constant 2.5% of frame height above the measured lip, which is
   21 px at 390×844 and 18 px at 720 tall. Copying a band from another room is how
   r9 and r10 ended up standing in the water in front of the platform. Do not do it.
4. **The staging build inlines the plates at 210 px wide, JPEG q40.** That is enough to
   test wiring and look at layout. It is blurry on a real phone. The full build uses
   the real PNGs and is the one to show anyone.
5. **The 256 KB single-file ceiling is real** for the GitHub web editor path. Seven
   rooms at 210 px/q40 is 173 KB. A fifteenth room will not fit that way; the full-file
   build is the way out, and it needs a real upload path (see §5).
6. **`state.flags` in localStorage is the save.** `entered.<room>` guards the
   on-enter lines, so a returning player never hears a room's opening again. Testing
   that needs `delete VESPER.state.flags['entered.r10']` or `VESPER.reset()`.
7. **The live root file and the staging file are separate artefacts.** Editing one does
   not touch the other, and they have already drifted (the aspect-ratio fix and the
   `at` fix are in staging only).

## 4. The next three pieces of work, in the order I would do them

**1. Decide the length question, then write to it.** The game is 8 minutes. Three
settings at setting one's density is 24 minutes, not an hour. An hour needs about
6,300 new words and fifteen rooms at 30–35 lines each. Writing is the pole: five to
six working days. Everything else can run in parallel with it. Do not commission
plates before the text exists for them — three plates were painted for rooms whose
text was still an outline, and the rooms then had to be wired to objects the writer
had not written for.

**2. Finish setting two as designed: paint and wire R6, R7 and R8, and build the air
mechanic.** The design is in `setting2-outline.md` and it is good: air as a spoken
clock, one hand free, a current going the wrong way. The mechanic is the only part of
this project that needs engine work rather than data, and it is the thing that will
make setting two feel different from setting one. Paint R6–R8 to `room-spec.md`,
including the 2.5% feet rule, and wire them between r5 and r9.

**3. Promote the seven-room build and re-walk it on the live URL.** Not before the
user has played staging. The files are ready (§1). Deploy = `index.html` at the root
plus the twelve PNGs into `assets/`, then verify the served page is the size you
committed and walk the chain again on the live URL. The one thing that must not happen
again is shipping a build whose handlers were only tested by calling them directly.

## 5. What a fresh pair of hands would waste a day rediscovering

- **Test through the real tap path.** Dispatch `pointerdown` + `pointerup` on the
  `.hot` divs, or use the browser. Calling `o.use(state)` directly passes while the
  shipped build throws, which is exactly how the live TypeError got out: the tap
  handler was passing the object where every `use` function expects the game state.
- **The cloud browser window is 1280×720, not a phone.** The stage is capped and
  aspect-locked, so it draws about 333 px wide in that window. To measure anything in
  phone pixels, read fractions of the stage height and multiply by 844, or set the
  stage's width/height inline and dispatch a `resize` event (the engine re-measures on
  resize). Screenshots of the stage need cropping: x from (1280−390)/2 to +390.
- **Measure a plate's deck lip before wiring it.** Sample the luminance drop per column
  between 32% and 46% of frame height, fit a line, then set `y0`/`dy` from it. Doing it
  by eye at three points is what the user did to catch the last mistake.
- **Committing through the GitHub web editor:** open
  `https://github.com/coldstartkits/vesper/edit/main/<path>`, read the page to get the
  editor's ref, `form-input --value-file` with the built file (a 172 KB paste takes
  about 2.6 s), click "Commit changes…", fill the message, click the dialog's
  "Commit changes". Verify by fetching `raw.githubusercontent.com/...` and comparing
  byte length with what you built. Pages serves the new file within about 30–60 s.
  The repo's upload widget returns HTTP 400 on every attempt; do not fight it.
- **The builders replace strings in `game/index.html`.** If you change the CSS or the
  boot sequence in the source, change the matching replace in `build-stage.py` and
  `build-full.py` too, or the built file silently keeps the old rule. Both builders
  assert nothing; they just replace, and a missed replace is invisible.
- **The writer reintroduces patterns unless the brief's own example changes.** The
  "stationary for N minutes" tic came back twice. Fix the example in
  `writers-brief.md`, not the draft.
- **The user judges from pictures, rejects any voice he can name an influence in, and
  diffs everything.** Never describe a rebuilt file as a small change: rebuild, diff,
  and quote byte counts.

## 6. Files attached with this handover

- `HANDOVER.md` (this file)
- `game/index.html`, `game/data.js`, `game/engine.js` — the sources
- `build-stage.py` (single-file 173 KB staging build), `build-full.py` (full-file build)
- `room-spec.md` — how a room plate is painted and wired, including the measured lips
  for every plate in the game and the 2.5% feet rule
- `writers-brief.md`, `setting2-outline.md`, `setting3-outline.md`, `r9-r10-rooms.md`,
  `object-list-setting1.md` — the design documents

Local paths, if this disk is still alive: `/downloads/vesper/` holds `game/`,
`deploy/{live,full,stage}/`, the builders, the plates and these docs.

---

## 7. What went wrong on 16 December, and the three runs

Three defects reached the live URL in one day. All three had the same shape: the test
could do something the player could not.

1. **The end card called a function that did not exist.** `VESPER.finish` was called and
   never defined, so the game threw eight minutes in and stopped. It survived because the
   test seeded a save and reloaded, so the failure happened inside a callback nothing
   checked.
2. **The chain needed a lamp nothing ever gave.** The crew office whiteboard only gives up
   the code when the helmet lamp is used on it, the inventory started empty, and the only
   items granted were the pry bar and Hale's tag. The chain stopped in the second room.
   It survived because the harness called the whiteboard with the lamp instead of earning
   it.
3. **The way down never appeared.** The engine rebuilt hotspots after `take` and after
   `open`, but not after `use`. The hatch wheel set the flag the way down was gated on, and
   the hotspot was never added. It survived because the test set the flag and reloaded,
   and a reload rebuilds everything.

A test that only passes once you stop asking the question is worse than no test, because
it produces a report that says the thing works. On 16 December a scripted run reported
`NO ITEM crew tag` and the script was changed until the item appeared. The item appeared
because the script was calling the handler directly. The game was broken and the report
said it worked.

`tools/harness.js` now fails on all three. It was proved by breaking it: remove the lamp
from the starting inventory and it stops; remove the hotspot rebuild and it stops.

### The three runs, in the order they will be made again

1. **Waiting a fixed number of seconds for the character to walk.** Correct on the machine
   it was written on, wrong on a slower one. Ask the page whether she is still moving, by
   watching the actor's transform stop changing, and wait until it has.
2. **Clearing `localStorage` after boot.** The in-memory flags from the previous session
   stay live, so the run starts dirty and reports false results. Clear it, reload, then
   read the flags back out of the page and check them before the first tap.
3. **Trusting a handler call to stand for a tap.** Dispatch `pointerdown` and `pointerup`
   on the `.hot` divs, or use a browser. Calling `o.use(state)` passes while the shipped
   build throws, which is how the first TypeError got out.

Publishing is in `tools/publish.md`. Live is an output of the repo, not a file to edit.

### The fifth, and the general form

The kit could not be tapped. The dialogue panel sat over the drawer in the same strip,
stayed in the DOM when it had nothing to say, and swallowed every tap on an item. So the
lamp could not be selected by thumb, and the lamp is the first gate of the game.

Fixed by `pointer-events:none` on an idle panel, the drawer above the panel, and the
drawer clearing the home indicator. And guarded by `tools/tap-test.js`, which walks every
hotspot, every kit item and every header button, dispatches a real tap at the centre, and
asserts that `document.elementFromPoint` returns the element itself. A handler test cannot
see this class of defect; a coordinate can.

It found two more the same afternoon: the hatch and its wheel occupied the same rect so
one shadowed the other, and the kit items answered `click` while every other control
answered `pointerup`. Both are fixed; the game has one interaction model now.

## 8. The room the game starts in

A test that jumps to a room never sees the room the game starts in. Every harness written before 16 December walked the chain and none of them pressed start, so the staging builder was free to move the opening to the recorder room for the convenience of a walk test, and on 16 December that build went to the public URL and opened on deck two. The builder no longer moves the start, and the harness now asserts `r1` in the engine and in both built files. Play the first minute from a cleared save before shipping anything.

## 9. What a plate has to pass

Draw every hotspot box on the plate and look at it, before the room is accepted and not
after a player finds the fault. A box that is not clearly on a painted thing is a bug:
the line is worth less than the tap, and a player who taps a bare wall and hears a
sentence about a bin that is not there has been lied to.

- Examine-only hotspot, not clearly on paint: cut it. Do not move it on a guess.
- Blocking hotspot (one a puzzle needs): never cut silently. Bring it to the decision
  with the plate in front of both people.
- A line whose object is missing goes onto something that is painted, if it fits, rather
  than the object being painted later. The clipboard line lives on the pegboard and the
  marker line on the whiteboard for exactly this reason.
- The crew list sits on the riveted plate in the generator room. The plate is not the
  paper the writer imagined; the line goes to the thing that is actually painted.

Two faults found this way in setting one, after the rooms had already been called done:
the tool store keypad hotspot was on bare bulkhead while the pad it describes is painted
inside the room, and three generator-room hotspots sat on empty wall. Both were invisible
to the harness and to a playtest that only taps things that look like something.
