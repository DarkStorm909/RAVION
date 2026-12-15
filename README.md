# RAVION — Browser Racing Game

A self-contained **3D** arcade racer that runs in any modern browser — desktop
**or** phone. No build step, no dependencies, no server required: everything
lives in a single `index.html`.

The renderer is hand-written **WebGL 2** with no libraries: real perspective
projection, real 3D meshes, per-vertex lighting with clearcoat and rim light,
distance fog, headlights, dynamic sky, and a post-processing pipeline (MSAA,
bloom, filmic tonemap and vignette). Pick from three camera angles — chase,
far or bonnet mount — with a single key.

![RAVION](screenshot.png)

## Play

**Live (hosted on Vercel):**
https://ravion-game.vercel.app

Deployed from `main`, so that URL always serves the latest merged version.

Works on desktop and mobile browsers — open it on your phone and the touch
controls appear automatically.

**Locally:** open `index.html` directly in a browser, or serve the folder:

```bash
python3 -m http.server 8080
# then visit http://localhost:8080
```

## Features

- **True 3D rendering** — a real perspective camera chases the car through a
  genuinely three-dimensional world. Cars, pines, boulders, signs and marker
  posts are all built from geometry, not sprites, and the road is a real ribbon
  that bends and climbs. Lighting is per-vertex with hemispheric ambient, a
  wrapped key light, a tight clearcoat highlight for paint and glass, a
  back-light rim that catches silhouettes, and sky reflection on the car
  paint. Every car and tree casts a soft contact shadow on the ground.
  Headlamps and tail lamps are self-illuminating HDR lenses that glow
  through the bloom pass, and after dark the headlights throw a real pool
  of light on the road ahead — starting in front of the bumper, so the
  beam never washes over the car itself.
- **Post-processing pipeline** — on the *High* preset the scene renders into a
  4x multisampled framebuffer, resolves into a texture, and runs a bright-pass
  bloom (quarter-resolution, 9-tap cross blur) before a composite pass applies
  filmic tone mapping, exposure, bloom and a soft vignette. All shaders are
  hand-written GLSL; there is no dependency and no build step.
- **Three graphics presets** — *Low* (direct-to-canvas, no post, reduced
  detail and resolution scale), *Medium* (post + wet-road sheen + vignette,
  no bloom/MSAA) and *High* (MSAA, bloom, vignette, full detail). Presets
  change live — the render targets are rebuilt on the fly.
- **Graphics controls on the pause screen** — hitting pause opens a compact
  card with the quality preset, a shadow toggle, world swatches and the
  camera angle, so you can tune the look mid-race without digging through the
  settings menu.
- **Three camera angles** — *Chase* (the classic follow cam), *Far* (pulled
  up and wide to show the car in the landscape) and *Hood* (bonnet mount for
  a raw sense of speed). Cycle them with `C` or from the pause/settings card;
  the choice persists. All three react to speed — the lens widens as you
  accelerate, the view leads further into corners and the camera banks into
  steering and curvature. A terrain-clearance clamp keeps the camera
  hovering above the road, so steep descents no longer drop it inside the
  hillside.
- **Procedural surface texture** — a tileable noise atlas is generated on the
  CPU at startup and sampled triplanar in world space by the fragment shader,
  so grass, tarmac and snow have grain, wear streaks and patchy variation with
  zero UVs and no image files. Detail fades with distance so far terrain stays
  calm.
- **Cars follow the road** — every car (player and traffic) sits on the road
  surface, pitches with the hill and yaws with the bend, so the tarmac never
  clips through the model; the body also rolls into corners.
- **Detailed car models** — bodies are lofted from chamfered cross-sections
  (so the flanks and shoulders catch light) and finished with panel seams,
  beltlines, chrome door handles, rocker skirts, side mirrors with chrome
  faces, hood vents, a front splitter, a rear diffuser with fins and a wing
  with endplates on the coupe. Every car gets bezelled head- and tail-lights
  with amber indicators, twin grille intakes, number plates front and rear,
  exhaust tips and an underbody plate. Wheels are proper assemblies: rounded
  tyre, dark barrel, polished lip, ten spokes, hub cap and five lug nuts.
  The greenhouse is a separate glass loft with a painted roof cap; traffic
  reuses the same builder in four body shapes (coupe, hatch, van, truck).
  Trees come in three silhouettes (tall pine, squat pine, clustered
  broadleaf) with frosted caps on the snow theme; bushes and boulders are
  faceted blobs with per-instance size variation.
- **Headlights** — a real light cone that paints the road ahead, fading up
  automatically as the world gets dark.
- **Five time-of-day / weather themes** — *day*, *sunset*, *night*, *rain*
  and *snow*. Each one repaints the entire world: sky, sun or moon, drifting
  clouds, grass, asphalt, rumble strips and trees. The sky is a real
  world-space dome: the sun or moon sits in its true direction (so it slides
  as you corner), with a layered cloud deck projected overhead, horizon haze
  and world-stable twinkling stars. Rain adds falling streaks and a wet sheen
  on the road; snow adds drifting flakes, frost on the trees and a white
  winter landscape; night adds stars and a cratered moon.
- **Settings menu** — open it from the title screen or mid-race (it pauses the
  game and drops you straight back into the action). Everything is saved to
  `localStorage` and restored on the next visit:
  - **Theme picker** with live preview swatches (the whole world is rebuilt in
    the new palette — vertex colours, lighting, fog and sky)
  - **Graphics quality** — *Low* / *Medium* / *High* presets plus a shadow
    toggle (see above)
  - **Camera** — *Chase* / *Far* / *Hood* angle, same as the pause card
  - **Difficulty** — *Easy* / *Normal* / *Hard*, changing traffic density
    (16 / 22 / 30 cars), traffic speed, top speed and score multiplier
  - **Sound effects**, **haptic feedback**, **camera shake**, **FPS counter**
  - **Best score** with a reset button
- **Curved, undulating track** — a closed circuit of sweeping bends and rises,
  built from the segment model and baked into real geometry.
- **Layered 3D scenery** — forests of faceted pines and broadleaf trees
  spilling away from the road, leafy bushes, faceted boulders, distance signs
  and red-and-white marker posts, all randomised along the road and rebuilt on
  every theme change.
- **Traffic** — AI cars with lane discipline and four body shapes (coupe,
  hatch, van, truck) in random colours, each lofted with glass, glowing lights,
  own wheels and (on the coupe) a rear wing; they are recycled ahead of you so
  the road never runs empty and never spawn behind the camera. They stay
  visible right up to the moment of impact.
- **Nitro boost** — drains the bar for a 1.55× top speed, score multiplier,
  edge speed lines, a speed vignette, wider field of view and blue exhaust
  flames. It is **its own throttle**: holding the N₂O paddle on a phone
  accelerates the car without also needing the gas button.
- **Scoring** — points per distance/speed, 2× while boosting, +200 per near-miss
  overtake, +50 per clean pass.
- **Crash & wreck** — barrel-roll wreck animation with momentum slide, crash
  screen with distance, top speed and a persistent best score (localStorage).
- **Rain and snow** — 3D precipitation drawn as camera-facing streaks and
  flakes, with thicker fog in the rain theme.
- **Audio** — synthesized engine note that rises with speed, countdown beeps,
  nitro whine and crash noise via the Web Audio API (no audio files).
- **Fully responsive** — 16:9 on desktop; on phones and tablets the canvas
  fills the whole screen with a portrait-aware projection, and the touch
  controls switch in automatically.
- **Adaptive resolution** — the render scale drops automatically (down to
  55%) if the device falls below ~44 fps and recovers when there is headroom,
  so slow phones stay smooth instead of overheating; the camera also widens
  its lens and rolls the car body with steering and speed.

## Controls

### Desktop

| Action | Keys |
| --- | --- |
| Accelerate | `↑` / `W` |
| Brake / Reverse | `↓` / `S` |
| Steer | `←` `→` / `A` `D` |
| Nitro | `Shift` / `Space` |
| Cycle camera | `C` |
| Pause | `P` / `Esc` |
| Mute | `M` |

Settings are available from the title screen (⚙ **SETTINGS**) and from the
pause card, on both desktop and mobile.

### Mobile / touch

Touch controls appear automatically on touch devices and the keyboard hints
are hidden:

- **Steering** — two large pads, bottom-left (thumb arc)
- **Gas / brake** — two round pedals, bottom-right
- **N₂O** — a paddle that also shows the live nitro charge
- **Pause** — top-right; opens the pause card with a Resume button
- **Settings** — from the title screen or from the pause card

All controls use **multi-touch**: you can hold the gas with one thumb and steer
with the other at the same time. Buttons use Pointer Events with pointer capture
and a per-finger map, so pressing a second button never cancels the first and
sliding a thumb slightly doesn't drop your input.

Layouts are tuned per device class: portrait phones get a full-height road with
the car lifted clear of the controls; landscape phones get compact controls with
the nitro paddle tucked above the steering pad; tablets scale up. Controls
respect `env(safe-area-inset-*)` so nothing hides behind notches or home bars.

## Tech

Pure HTML/CSS/WebGL 2 + vanilla JavaScript — no libraries, no build step.

The world comes from the same segment model the earlier 2D version used: each
segment stores a curve and a height. At build time that is baked into real
geometry — a road ribbon sampled along a smoothed centreline (so corners bend
instead of kinking), verges, rumble strips, lane markings and terrain that
follows every hill. Road chunks are uploaded as separate buffers and only the
ones near the camera are submitted each frame.

Everything is drawn with two hand-written GLSL programs: a lit shader (hemispheric
ambient, key light with a wrap term, specular, fake sky reflection, distance fog,
a headlight cone and a soft-shadow mode) and a sky shader (world-space dome,
horizon haze, sun or moon disc with core and glow, procedural cloud deck,
twinkling stars, moon craters). Rain and snow use a third small program that
stamps camera-facing quads.

**Requirements:** WebGL 2 — any current Chrome, Edge, Firefox or Safari. If it
is unavailable the game shows a clear message instead of a black screen.

The game also runs in browsers that block site storage (private mode, Brave
shields, Safari with cookies disabled). Settings and the best score simply
aren't remembered there — nothing else changes. A lost GPU context (an iOS
background/resume, a driver reset) rebuilds the scene instead of leaving the
canvas black.

Single file: **`index.html`**.
