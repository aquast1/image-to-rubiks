# Image to Rubik's

Turns a solved NxNxN Rubik's cube (2x2 to 200x200) into any picture, using only legal turns.

**Try it: https://aquast1.github.io/image-to-rubiks/**

![The Mona Lisa on a 100x100 cube](example.png)

Upload an image, crop it, pick a size, then watch the cube solve itself into your picture or download the moves.

It also works offline: `index.html` is one self-contained file. Images stay on your device.

- `src/engine.js`: cube model and solver
- `src/player.js`: draws the cube and plays the animation
- `src/page.html`: the page and image conversion
- `node build.js`: rebuild `index.html`
- `node test/test.js`: run the tests

How it works: centre stickers are placed with commutators that carry many stickers of a row at once.
Corners and edges use pure 3-cycles. The finished move list is replayed on a fresh cube to check it.

A few pictures are impossible on a real cube because two edge spots would need the same piece.
In that case the solver recolours one edge sticker and says so.

Sample image: Mona Lisa by Leonardo da Vinci, public domain, via Wikimedia Commons (C2RMF).

Hobby project, not affiliated with or endorsed by Rubik's.
