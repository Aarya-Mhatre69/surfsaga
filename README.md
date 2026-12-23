# SurfSaga

**Ride a 14 metre wave in your browser. Fly off the lip, get barrelled, do a backflip on a rubber duck.**

[**Play it now**](https://surfsaga.vercel.app)

[![SurfSaga gameplay](docs/surfsaga.webp)](docs/surfsaga.mp4)

[Watch the clip with sound](docs/surfsaga.mp4)

There is no game engine and there are no asset files. The wave, sky, cliffs, surfer, dolphins, whale, sound and music are all made by code when the page opens.

## Four spots

| Key | Spot | What you get |
| --- | --- | --- |
| 1 | Emerald Bay | Teal water, green cliffs, midday sun |
| 2 | Last Light | A low sun and a purple sky |
| 3 | Aurora Night | Northern lights on the water, and a wake that glows |
| 4 | Iceberg Bay | Snow, ice and a wetsuit |

Pick one on the start screen, or pause to switch (there is a pause button on phones). Links work too, like `#aurora`.

## Controls

| Key | On the wave | In the air |
| --- | --- | --- |
| A / D or arrows | Carve | Spin |
| W | Pump for speed, best on the way down | Front flip |
| S | Slow down, or slide the tail in a turn | Back flip |
| Space | Hold to load up, let go to jump | Kickflip |
| E or Shift | | Grab, which also spins you faster |

Let go of everything and the board settles back down the line. Hold a jump into the lip for the biggest airs. Under the lip there is no room to jump, so the same move shoots you forward instead.

| Key | Anywhere |
| --- | --- |
| Z | Zen mode: no wipeouts, no score, just waves |
| M | Music on or off |
| 1 to 4 | Change spot, which also pauses |
| P or Esc | Pause |

**On a phone:** hold to pump and drag sideways to carve and spin. Drag up to jump, keep holding up to grab, and tap in the air for a kickflip. Drag down to slow or backflip. Tap with two fingers for zen mode.

## Trick shots

- **Slow motion** starts at the top of a big spin, flip or kickflip, and for a moment as you enter the barrel. The camera zooms in with it.
- **Kickflips** stack: fit in two or three before you land. Land mid flip and you fall.
- **Rodeo and Misty** are a spin and a flip in the same air.
- **Over the barrel**: fly over a part of the wave that is already breaking.
- **Barrel to air**: ride out of the barrel and launch straight away.
- **With dolphins**: sometimes the pod jumps with you. Land it.
- **Combos** build up to x5 if you land the next trick within nine seconds.

<details>
<summary>Secrets (spoilers)</summary>

Type these words while you ride, or add them to the end of the link, like `#duck`.

- `duck` swaps your board for a giant rubber duck
- `float` turns on moon gravity
- `echo` calls the dolphins

Keep an eye on the open water too. Something big lives out there.

</details>

## Run it yourself

```
git clone https://github.com/Aarya-Mhatre69/surfsaga.git
cd surfsaga
```

Open `index.html` in Chrome, Edge or Firefox. Nothing to install. It needs WebGL 2 and runs best with a real graphics card.

## How it works

```mermaid
flowchart LR
  A[Wave shape table] --> B[Physics: board and tricks]
  A --> C[Water mesh on the GPU]
  B --> D[Surfer, spray and foam trail]
  C --> E[Scene]
  D --> E
  F[Sky and cliffs, built once for each spot] --> E
  E --> G[Motion blur, bloom, sun rays]
  B --> H[Sound and music]
```

The wave is one drawn cross-section that changes from open face to barrel to whitewater. The graphics card and the physics read the same table, so the board always sits on the water you see.

| File | What it does |
| --- | --- |
| `src/wave.js` | The shape of the wave |
| `src/surfer.js` | The surfer's body, board and poses |
| `src/life.js` | Dolphins, whale, duck and icebergs |
| `src/spots.js` | The light and colours of the four spots |
| `src/shaders.js` | Water, foam, sky, cliffs, spray and camera effects |
| `src/game.js` | Physics, tricks, camera, sound and drawing |

`node build.mjs` packs the game into one file, `dist/index.html`.

## Licence

[MIT](LICENSE)
