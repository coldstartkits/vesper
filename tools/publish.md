# Publishing live

Live is an output of this repo, not a file to edit.

From the Friday build onwards, nothing reaches https://coldstartkits.github.io/vesper/
except through this gate. A hotfix means fixing the source and republishing, which is
slower by minutes and cannot leave the public copy in a state no test has seen.

    node tools/harness.js && python3 build-full.py

1. Change `game/`, never `index.html` at the root.
2. Run the harness. It must exit 0. If it fails, the build does not happen.
3. Build with `build-full.py` from `game/`, which writes `deploy/full/index.html`.
4. Copy `deploy/full/index.html` to the root `index.html`, and any new plates to
   `assets/`.
5. Commit. Then fetch the served page and compare byte length with what you built.
6. Play it in a browser from a cleared save, all the way to an end card, tapping
   rather than calling handlers. Record the room you finished in.

## Why each of those steps exists

Every one of them was learned by getting it wrong on 16 December, when three defects
reached the public URL in a day:

- The end card called `VESPER.finish`, which did not exist. It passed because the test
  seeded a save and reloaded, so the failure happened inside a callback nothing checked.
- The chain needed the helmet lamp, which nothing ever gave. It passed because the
  harness called the whiteboard with the lamp instead of earning it.
- The way down never appeared, because the engine rebuilt hotspots after `take` and
  `open` but not after `use`. It passed because the test set the flag and reloaded,
  and a reload rebuilds everything.

All three had the same shape: the test could do something the player could not.

## The three runs, in the order they will be made again

1. Waiting a fixed number of seconds for the character to walk. Correct on this
   machine, wrong on a slower one. Ask the page whether she is still moving.
2. Clearing `localStorage` after boot, which leaves the in-memory flags from the
   previous session in place. Clear it and reload, then read the flags back out of the
   page and check they are what you expect before the first tap.
3. Trusting a handler call to stand for a tap. Dispatch `pointerdown` and `pointerup`
   on the `.hot` divs, or use a browser.
