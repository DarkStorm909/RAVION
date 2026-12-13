# RAVION — Browser Racing Game

A self-contained pseudo-3D arcade racer (OutRun style) that runs in any modern
browser — desktop **or** phone. No build step, no dependencies, no server
required: everything lives in a single `index.html`.

![RAVION](screenshot.png)

## Play

**Live (hosted on Vercel):**
https://ravion-git-arena-d3fd5137-ravion-darkstorm909.vercel.app

Works on desktop and mobile browsers — open it on your phone and the touch
controls appear automatically.

**Locally:** open `index.html` directly in a browser, or serve the folder:

```bash
python3 -m http.server 8080
# then visit http://localhost:8080
```

## Features

- **Five time-of-day / weather themes** — *day*, *sunset*, *night*, *rain*
  and *snow*. Each one repaints the entire world: sky gradient, sun or moon,
  mountain ridges, grass, asphalt, rumble strips, trees and clouds. Rain adds
  falling streaks and a wet sheen on the road; snow adds drifting flakes and a
  white winter landscape; night adds twinkling stars and a cratered moon.
- **Settings menu** — open it from the title screen or mid-race (it pauses the
  game and drops you straight back into the action). Everything is saved to
  `localStorage` and restored on the next visit:
  - **Theme picker** with live preview swatches
  - **Graphics quality** — *High* / *Low* (low disables backdrop blur)
  - **Difficulty** — *Easy* / *Normal* / *Hard*, changing traffic density
    (16 / 22 / 30 cars), traffic speed, top speed and score multiplier
  - **Sound effects**, **haptic feedback**, **camera shake**, **FPS counter**
  - **Best score** with a reset button
- **Pseudo-3D road engine** — segmented track with curves, hills, hillside
  parallax, fog and rumble strips.
- **Layered scenery** — dense pine forests with two-tone foliage and trunks,
  bushes, roadside boulders, blue distance signs and red-and-white marker
  posts, all randomised along the road and rebuilt on every theme change.
- **Traffic** — AI cars with lane discipline and four body shapes (coupe,
  hatch, van, truck) in random colours; they are recycled ahead of you so the
  road never runs empty. They stay visible right up to the moment of impact.
- **Nitro boost** — drains the bar for a 1.55× top speed, score multiplier,
  speed lines and blue exhaust flames. It is **its own throttle**: holding the
  N₂O paddle on a phone accelerates the car without also needing the gas
  button.
- **Scoring** — points per distance/speed, 2× while boosting, +200 per near-miss
  overtake, +50 per clean pass.
- **Crash & wreck** — barrel-roll wreck animation with momentum slide, crash
  screen with distance, top speed and a persistent best score (localStorage).
- **Audio** — synthesized engine note that rises with speed, countdown beeps,
  nitro whine and crash noise via the Web Audio API (no audio files).
- **Fully responsive** — 16:9 on desktop; on phones and tablets the canvas
  fills the whole screen with a portrait-aware projection, and the touch
  controls switch in automatically.

## Controls

### Desktop

| Action | Keys |
| --- | --- |
| Accelerate | `↑` / `W` |
| Brake / Reverse | `↓` / `S` |
| Steer | `←` `→` / `A` `D` |
| Nitro | `Shift` / `Space` |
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

Pure HTML/CSS/Canvas 2D + vanilla JavaScript. The road is projected with the
classic segment-based technique: each segment stores a curve and a height,
segments are projected with a perspective divide and drawn back to front with a
painter's algorithm. Cars and scenery are vector-drawn sprites scaled by the
projected segment width.

Single file: **`index.html`**.
