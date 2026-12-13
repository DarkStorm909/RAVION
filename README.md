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

- **Pseudo-3D road engine** — segmented track with curves, hills, hillside
  parallax, fog and rumble strips.
- **Traffic** — AI cars with lane discipline; they are recycled ahead of you
  so the road never runs empty.
- **Nitro boost** — drains the bar for a 1.55× top speed, score multiplier,
  speed lines and exhaust flames.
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

### Mobile / touch

Touch controls appear automatically on touch devices and the keyboard hints
are hidden:

- **Steering** — two large pads, bottom-left (thumb arc)
- **Gas / brake** — two round pedals, bottom-right
- **N₂O** — a paddle that also shows the live nitro charge
- **Pause** — top-right; opens the pause card with a Resume button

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
