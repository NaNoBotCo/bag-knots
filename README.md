# Bag Knots · มัดถุง

How to get a Thai takeaway bag open by hand, drawn step by step, and how the shop tied it. English and Thai, with NaN and Beer.

https://nanobotco.github.io/bag-knots/ · https://nanobotco.github.io/bag-knots/th/

- `tools/ties.py` holds every tie: keyframes for the drawing plus each step's words in English and Thai.
- `tools/art.py` draws the pictures (NaN and Beer from the Facebook avatar scripts in `tools/cast/`); `tools/build.py` writes the pages; `tools/card.py` the share card.
- `docs/stuff.js` moves what is in the bags: sauce that sloshes, herbs and ice carried along in it, mangoes, rice and crackling that fall, tumble and settle. The films and both scenes use it.
- `docs/app.js` draws each tie on a canvas. Test hook: `?s=<n>` shows every tie at step n.

    python3 tools/art.py && python3 tools/build.py && python3 tools/card.py

The opening and the balloon tie can be worked with a finger:

- `docs/motion.js` draws and moves both scenes on a canvas. `docs/hands.js` puts them in the page. The picture and the film show first, and stay for readers who ask for less motion.
- `tools/parts.py` splits the art in `tools/art.py` into the parts that move, in `docs/img/scene.json`.
- `tools/test/touch.mjs` works both scenes with real touches at phone size and steps every tie in both languages.

    python3 tools/parts.py
    node tools/pick.mjs http://localhost:8952/     # the find-your-bag pictures, after a tie changes
    node tools/test/touch.mjs http://localhost:8952/ build/test

Text CC BY 4.0, NaNoBotCo. Code MIT.
