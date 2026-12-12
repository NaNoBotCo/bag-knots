# Bag Knots · มัดถุง

Every way a Thai shop ties a bag shut, drawn step by step, and how to open each one, by hand or with scissors. English and Thai, with NaN and Beer.

https://nanobotco.github.io/bag-knots/ · https://nanobotco.github.io/bag-knots/th/

- `tools/ties.py` holds every tie: keyframes for the drawing plus each step's words in English and Thai.
- `tools/art.py` draws the pictures (NaN and Beer from the Facebook avatar scripts in `tools/cast/`); `tools/build.py` writes the pages; `tools/card.py` the share card.
- `docs/app.js` draws each tie on a canvas. Test hook: `?s=<n>` shows every tie at step n.

    python3 tools/art.py && python3 tools/build.py && python3 tools/card.py

The opening and the balloon tie can be worked with a finger. They are made in [Rive](https://rive.app), source in `rive/`:

- `rive/bag.luau` is the bag both scenes share, `rive/tie.luau` the balloon tie, `rive/hero.luau` the opening. `tools/hero_rive.py` turns the art in `tools/art.py` into `rive/hero.rml`.
- `docs/hands.js` puts them in the page. The picture and the film show first, and stay for readers who ask for less motion or save data.
- `docs/rive/` has the built file and Rive's web player (MIT, `LICENSE-rive.txt`).

    python3 tools/hero_rive.py && rive rive --verify
    rive rive --publish && cp rive/build/bagknots.riv docs/rive/     # needs `rive login`; browsers refuse an unsigned file

Text CC BY 4.0, NaNoBotCo. Code MIT.
