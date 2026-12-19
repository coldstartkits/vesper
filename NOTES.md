# Vesper — project notes

Read this before changing anything. It records what is live, what the sources are, and
how the game is built.

## What is live, and what is in this repo

The repo holds **built files and the sources**. They are not the same thing, and they
have diverged.

| Path | What it is |
| --- | --- |
| `index.html` (root) | The live build. Served by GitHub Pages. |
| `assets/` (root) | The ten PNGs the live build loads: five room plates, one idle, four walk frames. |
| `staging/index.html` | A single-file seven-room build. `noindex`, unlinked, not for promotion. |
| `game/index.html` | The source shell: markup and CSS only. |
| `game/data.js` | The source rooms, objects and text. |
| `game/engine.js` | The source engine. |
| `build-stage.py` | Builds the single-file staging build, plates inlined as JPEG. |
| `build-full.py` | Builds a full-file build that loads `assets/*.png`. |

**The live root file is older than `game/`.** The live build predates the dialogue
choice mechanic and carries an older walk band for the crew office. Do not rebuild the
live file from `game/` without expecting those to arrive with it, and do not patch the
live file by hand to fix something in `game/`. Make the change in `game/`, build, and
deploy the build.

## Building

```
python3 build-full.py    # -> deploy/full/index.html, loads assets/*.png
python3 build-stage.py   # -> deploy/stage/index.html, single file, plates inlined
```

Both builders work by string replacement on `game/index.html`. They replace the script
tags with the inlined data and engine, rewrite plate paths, swap the stage CSS and add
meta tags. **A replace that does not match does nothing and says nothing.** If you
change the CSS, the boot sequence or the initial state in `game/`, change the matching
replace in both builders too. `build-stage.py` asserts on its start-room replace; the
others are still silent.

The stage is aspect-locked: `.stage` uses `height:min(100dvh,216.3vw)` and
`aspect-ratio:773/1672`. 216.3 is 100 x 1672/773. Every plate is 773x1672. If a plate
is ever painted at a different aspect, both builders and that CSS constant change
together, or every room's floor line moves.

## Room plates

Full-resolution plates are 773x1672, aspect 0.4623, cropped from 9:16 by trimming width.
In this repo: `assets/room-pump.png`, `room-toolstore`, `room-r3`, `room-r4`, `room-r5`.

The plates for the recorder room and Hale's room exist only as 210px JPEGs inside
`staging/index.html`. There is no full-resolution copy. They have to be repainted
before those rooms can appear in a full build.

Each plate's walk band and every hotspot rect is hand-measured against that plate. A
repaint invalidates both. The feet sit a constant 2.5 per cent of frame height above
the measured deck lip, and the lip is measured by sampling the luminance drop per column
between 32 and 46 per cent of frame height and fitting a line. Copying a band from
another room is how two rooms ended up standing in the water.

## Testing

Test through the real tap path. Dispatch `pointerdown` and `pointerup` on the `.hot`
divs, or use a browser. Calling the object's `use(state)` directly passes while the
shipped build throws, which is exactly how a TypeError once reached every interactive
object in the live build.

The save is `localStorage['vesper.save.v1']`. `entered.<room>` guards a room's opening
lines, so a returning player does not hear them again. To re-test, clear that key or
reload with the save removed.

The game opens any room directly with `?room=r3`, `?room=r9` and so on.

## Length

Text is the thing that sets play length. Measured on setting one: 138 available lines,
about 70 of them read in a playthrough, at roughly 3.4 seconds a line, which is about
eight minutes with walking. An hour of play needs about 6,300 words of new text across
fifteen rooms, at roughly 550 words per room.

## Where the design lives

The room spec, the writer's brief, the setting outlines, the object list and the two
room briefs for the recorder room and Hale's room are **not in this repository by
design**. They are in the private repo `coldstartkits/fablevane-reels`, under
`vesper-docs/` at its root.

This repo is public because Pages serves from it, and those documents are the project's
internal working notes: the voice rules, the density targets, and the shape of settings
that have not shipped yet. They do not belong where a visitor can read them.

That repo is private, so you cannot open it without access. Ask for the documents before
writing text or painting a plate, because they are behind a door. They are not needed to
rebuild the game. They are needed to extend it.

## Publishing, and the harness

Live is an output of this repo, not a file to edit. From the Friday build onwards nothing
reaches the URL except through `tools/publish.md`: change `game/`, run
`node tools/harness.js`, build from `game/`, copy the output to the root, commit, compare
the served byte length, then play it from a cleared save to an end card.

The harness fails the build on three things that reached the public URL on 16 December:
an item an object requires that nothing grants, an engine that does not rebuild hotspots
after a use, and a chain that does not reach an ending. Its first line says why: a test
that can do something a player cannot is testing a game nobody plays, and a test that only
passes once you stop asking the question is worse, because it reports that the thing works.

`tools/tap-test.js` is the other half and needs a browser: paste it into a built page and it
walks every hotspot, every kit item and every header button, taps the centre, and checks
that what is under the pointer is the thing itself.

The three runs that produced false results that day are written up in HANDOVER.md,
section 7, in the order they will be made again.

## Decisions waiting to be done

**One plate: the pump room.** It needs a keypad painted beside the locker and a doorway
for the tool store. It has one round hatch, one locker and a crate, and the game asks the
player to open a tool store and use a keypad, neither of which is in the picture. Decided
16 December: do not repaint now, because a repaint is not worth holding the game for. The
keypad's line was changed instead to describe what the plate does show, the locker handle
and four worn patches where a hand has gone, so the puzzle stands without a drawn pad.
The repaint goes on the January list as one plate rather than three. Scope it with this:
the pump room has nine overlapping hotspot pairs today (hatch/coat, hatch/crate,
pump/valve, pump/tidemark, pump/kit, case/coat and three more), none of which cover
another's centre, so the tap test passes and the game is playable. A repaint should
re-measure all thirteen rects against the new painted edges rather than carry these
forward.

**Exit markers.** Exits are marked with a warm spill at the screen edge nearest the door,
because a spill drawn over the exit rect lands on machinery on these plates. It is honest
about being UI, and it is barely visible. Left as is: the player who could not find the
doors found them by sweeping in under a minute, so this is polish rather than a wall.
Revisit if a playtest says otherwise.

## 16 Dec, after the tap verification
Exit markers were being drawn on the left edge of every room, whatever edge the exit
was on: the marker div got `top`, `height` and `width` but no `left`, so it fell back to
its static position at the start of the hotspot layer. In r3 the chevron sat at the left
while the way out was at the right. Fixed in `game/engine.js` (left edge for `left`, 90%
for `right`). Stage rebuilt at 202,295 bytes, harness green.
Not published: this session has no GitHub credentials, so `git push` asks for a username.
The fix is committed locally only; `deploy/stage/index.html` holds the build.

## 16 Dec, the opening room
The staging builder rewrote the start room to the recorder room so a walk test was one tap
away, and that build was committed to the repo root, so the public page opened on deck two.
The builder no longer touches the start room and asserts `r1`; the harness asserts `r1` in
the engine and in both built files. HANDOVER section 8 records why: a test that jumps to a
room never sees the room the game starts in.

## 17 Dec, the rule about playtests
Every playtest brief names the build it is playing, by hash or by publish time, and every report
opens with the build it saw. A playtest against a build nobody named is a report about the past
that reads like a report about the present. On 17 December an hour went on acting on a report
written seventy minutes before the fixes it asked for were published. The live page is at
https://coldstartkits.github.io/vesper/ and `curl -s URL | wc -c` plus `sha256sum` names it in
two seconds.

## 17 Dec, the plates as WebP
The plates were PNG: 9.59 MB for ten files, and a room took about five seconds to appear, so
rooms opened black. Re-encoded as WebP at the same pixel dimensions, quality 82, method 6:

  room-pump   1,757,003 -> 139,846   12.6x      walk1  308,230 -> 50,586   6.1x
  room-r3     1,317,787 ->  98,252   13.4x      walk2  288,248 -> 46,928   6.1x
  room-r4     1,498,523 -> 107,318   14.0x      walk3  329,556 -> 53,914   6.1x
  room-r5     1,614,241 -> 127,124   12.7x      walk4  329,104 -> 53,318   6.2x
  toolstore   1,794,329 -> 154,584   11.6x      idle   354,338 -> 65,122   5.4x
  total       9,591,359 -> 896,992   10.7x

Checked at 1:1 against the PNG in the busiest plate: no visible difference in the gradients,
the grain or the edges. The root page preloads the pump-room plate and the idle sprite and
lets the rest arrive on entry, at about a tenth of the weight. The PNGs were deleted in the
same commit rather than kept: nothing references them, and git still has them if one is
ever needed back.

## 17 Dec, index.html is generated
index.html at the root is generated by build-full.py from game/. Editing it by hand will be
silently reverted by the next build. To change the live page, change the sources and rebuild.

Two things made that sentence necessary. The builder used to write its output to
deploy/full/index.html and leave a person to copy it into place, and it used to read its
sources from two absolute paths on one box, so a clone could not build at all - which is how
the repo came to hold an older builder than the one that made the live page. Both are fixed as
of 9e1f2eb: it reads game/ and writes root index.html, wherever the clone happens to be.

The test is a stranger's: clone, run `python3 build-full.py`, and git status is clean
afterwards. A builder that reproduces the shipped file byte for byte is one you can trust
without reading it.

## 18 Dec, staging builds from a clone again

`build-stage.py` now reads `game/` beside itself and writes `staging/index.html`, the same shape as
`build-full.py`. The two differ in exactly three ways: the output path, the asset URLs one level up,
and the noindex meta. No base64. A clone can build both pages, and `git status` is clean afterwards
for each - that is the test for both, run on a fresh clone on 18 December.

Before this, staging embedded its plates and sprites as base64 read from PNG files that no longer
exist in the tree, from two absolute paths on one box. It could not be built from a clone at all,
and it had not been rebuilt since the plates became WebP.

## The five missing plates are a gap, not a regression

The staging page references all ten rooms, and five of those plates are not in this repo:
`assets/room-r6.webp` to `room-r10.webp` return 404. Those rooms render as the engine's placeholder.

This was true before the conversion. The old committed staging page concealed it, because its r6 to
r10 plates were base64 thumbnails baked into the page - 210 pixels wide at quality 40. Converting to
WebP references did not lose the plates; it stopped hiding that the repo never had them.

Setting two needs those five plates committed as WebP. Until then, staging showing a placeholder is
the honest state, and nobody should restore the thumbnails to make the page look complete.

## 18 Dec, 19:22 - live rolled back to the last playable build

The build pushed at 18:50 (commit 76b2884, root page 63,671 bytes) could not be played: the crew
office's exits did not respond, so a player could not leave the first room. Live was restored to the
page from commit 6cf74b0 (61,264 bytes, sha256 53c78655...), the last build a player finished end to
end. Staging was left on the newest build.

Consequence worth knowing before anyone rebuilds: game/ still holds the newer engine, data and
template, so `python3 build-full.py` now produces the 65,625-byte page, not the 61,264-byte page that
is committed as index.html. The committed live page is therefore not reproducible from the tree at
this commit. That is deliberate for one night - a page someone can finish beats a page that rebuilds
cleanly - but it must not be left to rot: either the crew office exit fault is fixed and the newer
sources go back out, or game/ is rolled back with the page so the two agree again.

Rule from here: staging takes every new build, live only takes a build a player has finished.

## 18 Dec, 19:29 - that divergence is now the intended state, not a wart

Correcting the paragraph above: the split is deliberate from here on, not something to tidy away.

- game/ holds the newest sources, whether or not they have been played.
- root index.html holds the last build a player finished. That is what a stranger gets.
- staging/index.html holds the build under test.

So a clone that runs build-full.py will produce the staging build, not the live one. That is correct
until a promotion, and a promotion happens only when a player has finished the build. Do not "fix" the
mismatch by rebuilding root from game/: that is how an unplayed build reaches the public page.

Rule: staging takes every new build; live only takes a build a player has finished. When a handoff
says live, promote. When it says staging, staging only.

## 19 Dec, 10:08 - staging now points five rooms at plates the repo does not have

RESOLVED, same day, commit e0bde81. The deck two build (staging page 89,945 bytes, sha256
5c6c7cfd...) wires rooms r6 to r10 to assets/room-r6.webp ... room-r10.webp. None of those five files
was in this repo when the page went up, and none ever had been: the assets directory held room-r3,
room-r4, room-r5, room-pump and room-toolstore only. The five plates arrived from the builder and were
committed in e0bde81. Verified from the deployed site, each 200 with the committed size and hash, and
each decoded in a browser on the live staging page at 773x1672. The gap below is kept because it is
what the build was like for twenty minutes, not because it is still true.

That is the same five-plate gap recorded above, but it has stopped being harmless. Before this build
the missing plates only affected setting two, which nobody could reach. This build makes deck two the
thing under test, so the gap is now visible to anyone who walks it, and the blank rooms are a missing
file rather than a fault in the route.

Rule, which still holds: a staging page that references an asset must be committed with that asset in
the same commit. If the asset is not available, say so and hold the page, because a page whose art
404s reads as a broken build and sends people looking for a bug that is not there.

A note about checking plates, added after a near-miss the same morning. A status code is not the test.
The first probe here asked for "assets/room-r6.webp" instead of "../assets/room-r6.webp", got 404 from
the staging subdirectory, and nearly reported five good files as unreachable - a check that answered a
slightly different question from the one asked, the same shape as reading a stale page or the first
line of a field. What settled it was loading the live page in a browser and watching the five images
decode. Do that.
