# RAVION — Browser Racing Game

A self-contained pseudo-3D arcade racer (OutRun style) that runs in any modern
browser. No build step, no dependencies, no server required — everything lives
in a single `index.html`.

![RAVION](screenshot.png)

## Play

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8080
# then visit http://localhost:8080
```

## Features

- **Pseudo-3D road engine** — segmented track with curves, hills, hillside
  parallax, fog and rumble strips.
- **Traffic** — 54 AI cars with lane discipline; they are recycled ahead of you
  so the road never runs empty.
- **Nitro boost** — Shift/Space drains the bar for a 1.55× top speed, score
  multiplier, speed lines and exhaust flames.
- **Scoring** — points per distance/speed, 2× while boosting, +200 per near-miss
  overtake, +50 per clean pass.
- **Crash & wreck** — barrel-roll wreck animation with momentum slide, crash
  screen with distance, top speed and a persistent best score (localStorage).
- **Audio** — synthesized engine note that rises with speed, countdown beeps,
  nitro whine and crash noise via the Web Audio API (no audio files).
- **Responsive** — 16:9 canvas that fits any window; on-screen touch controls on
  phones and tablets.

## Controls

| Action | Keys |
| --- | --- |
| Accelerate | `↑` / `W` |
| Brake / Reverse | `↓` / `S` |
| Steer | `←` `→` / `A` `D` |
| Nitro | `Shift` / `Space` |
| Pause | `P` / `Esc` |
| Mute | `M` |

On touch devices, use the on-screen buttons (◀ ▶ ▲ ▼ N₂O).

## Tech

Pure HTML/CSS/Canvas 2D + vanilla JavaScript. The road is projected with the
classic segment-based ray-casting technique: each segment stores a curve and a
height, segments are projected with a perspective divide and drawn back to
front with a painter's algorithm. Cars and scenery are vector-drawn sprites
scaled by the projected segment width.

Single file: **`index.html`**.
