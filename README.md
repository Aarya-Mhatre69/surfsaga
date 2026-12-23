# SurfSaga

**Ride a 14 metre wave in your browser. Fly off the lip, get barrelled, do a backflip on a rubber duck.**

[**Play it now**](https://surfsaga.vercel.app)

[![SurfSaga gameplay](docs/surfsaga.webp)](docs/surfsaga.mp4)

[Watch the clip with sound](docs/surfsaga.mp4)

There is no game engine and there are no asset files. The wave, sky, cliffs, surfer, dolphins, whale, sound and music are all made by code when the page opens.

## Controls

| Key | On the wave | In the air |
| --- | --- | --- |
| A / D or arrows | Carve | Spin |
| W | Pump for speed | Front flip |
| S | Stall | Back flip |
| Space | Drag a hand in the barrel | Grab |

| Key | Anywhere |
| --- | --- |
| Z | Zen mode: no wipeouts, no score, just waves |
| M | Music on or off |
| P or Esc | Pause |

**On a phone:** hold to pump, drag sideways to carve and spin, drag up to grab, drag down to stall or backflip, and tap with two fingers for zen mode.

## Trick shots

- **Slow motion** starts at the top of a big spin or flip.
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
  F[Sky and cliffs, built once at load] --> E
  E --> G[Motion blur, bloom, sun rays]
  B --> H[Sound and music]
```

The wave is one drawn cross-section that changes from open face to barrel to whitewater. The graphics card and the physics read the same table, so the board always sits on the water you see.

| File | What it does |
| --- | --- |
| `src/wave.js` | The shape of the wave |
| `src/surfer.js` | The surfer's body, board and poses |
| `src/life.js` | Dolphins, whale and duck |
| `src/shaders.js` | Water, foam, sky, cliffs, spray and camera effects |
| `src/game.js` | Physics, tricks, camera, sound and drawing |

`node build.mjs` packs the game into one file, `dist/index.html`.

## Licence

[MIT](LICENSE)
