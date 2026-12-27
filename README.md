# Image to Rubik's

Turn a solved Rubik's cube into any picture, using only legal moves.

**[Try it in your browser](https://aquast1.github.io/image-to-rubiks/)**

![The Mona Lisa on one side of a 100x100 cube](social.png)

Upload an image, crop it to a square and choose a cube size from 2x2 to 200x200. The app works out the
moves, plays them as an animation, and lets you download the move list, the finished picture or a video.
Everything runs in your browser, so your image never leaves your device.

## Made with AI

This project was made by AI. The code, tests and documentation were written by Claude (Anthropic's
Claude Opus 5.6), running in [OpenClaw](https://github.com/openclaw/openclaw).
[@aquast1](https://github.com/aquast1) had the idea, directed the work and gave feedback, but did not
program it.

## How it works

1. **Colours.** The image is reduced to the six cube colours, with optional dithering to suggest the
   shades in between.
2. **Centres.** Most stickers are centre pieces. They are placed with commutators: short move sequences
   that shift a few chosen pieces and leave the rest of the front alone. On a big cube, one sequence can
   carry many stickers from the same row.
3. **Corners and edges.** These are placed with sequences that cycle exactly three pieces.
4. **Check.** The finished move list is replayed on a fresh solved cube and compared with the picture.

The Mona Lisa above takes 14,073 moves on a 100x100 cube.

## Limits

- **It doesn't look for the shortest solution.** Fewer moves may be possible.
- **Only the front shows the picture.** The other five sides end up scrambled.
- **A few pictures are impossible on a real cube,** because two edge spots would need the same piece. The
  solver then recolours one edge sticker in each affected set and tells you.
- **Making videos needs a browser with built-in H.264 encoding,** such as an up-to-date Safari, Chrome or
  Edge. Everything else works without it.

## Reading the moves

Hold the cube with the colours given at the top of the move list. `R L U D F B` are the right, left, top,
bottom, front and back sides. A number picks one single layer counted from that side, so `3R` turns only
the third layer from the right. `'` means anticlockwise and `2` means a half turn.

## Run it yourself

Download `index.html` and open it. It is one self-contained file that also works offline.

To change the code you need [Node.js](https://nodejs.org) 18 or newer. There is nothing to install.

```
npm test         # run the solver tests
npm run build    # rebuild index.html from src/
```

| File | What it does |
| --- | --- |
| `src/engine.js` | Cube model and solver |
| `src/player.js` | Draws the cube and plays the animation |
| `src/video.js` | Turns the animation into an MP4 |
| `src/page.html` | The page, image conversion and downloads |
| `build.js` | Packs everything into `index.html` |
| `test/test.js` | Solves thousands of pictures and checks them, including with a second, separate cube model |

`index.html` is generated, so edit the files in `src/` instead.

## Credits

- **Sample image:** *Mona Lisa* by Leonardo da Vinci. Photo by C2RMF, retouched version from
  [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Mona_Lisa,_by_Leonardo_da_Vinci,_from_C2RMF_retouched.jpg),
  public domain.
- **Solving large cubes:** [RCube](https://github.com/ShellPuppy/RCube) by ShellPuppy describes moving many
  centre pieces with one commutator, and credits
  [Jaap Scherphuis's puzzle pages](https://www.jaapsch.net/puzzles/cube7.htm) for the commutator. This
  solver uses the same general idea. No code was copied.
- **Colour matching:** the [Oklab](https://bottosson.github.io/posts/oklab/) colour space by Björn Ottosson.
- **Dithering:** the Floyd-Steinberg method, by Robert W. Floyd and Louis Steinberg.
- **Writing MP4 files:** [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) by Vanilagy, MIT licence
  ([included copy](src/vendor/mp4-muxer.LICENSE)).
- **Preview image font:** [Inter](https://rsms.me/inter/) by Rasmus Andersson.

## Licence

The code is available under the [MIT licence](LICENSE). The sample painting is in the public domain.

Rubik's and Rubik's Cube are trademarks of their owner. This is a free hobby project and is not affiliated
with or endorsed by Rubik's.
