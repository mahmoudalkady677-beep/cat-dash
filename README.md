# Cat Dash: Street Escape

3D endless runner for mobile and desktop (HTML5 + Three.js, no build step, no external assets).

## Run
Any static server works, e.g. `python3 -m http.server 8000` then open http://localhost:8000.
Deploy: upload the folder as-is to Vercel / GitHub Pages (no build command, output dir = root).

## Controls
| Action | Touch | Keyboard |
|---|---|---|
| Lane left/right | swipe left/right | ← → / A D |
| Jump | swipe up | ↑ / W / Space |
| Slide | swipe down (also fast-falls in the air) | ↓ / S |
| Meow Shockwave (meter full) | double-tap or MEOW button | E |
| Pause | pause button | P / Esc |

## Files
- `index.html` – canvas, HUD and menu markup
- `style.css` – UI styling (safe-area aware, touch-action: none)
- `js/audio.js` – Web Audio synth sounds (no audio files)
- `js/entities.js` – procedural meshes, textures, particles, world
- `js/game.js` – state machine, input, spawner, collisions, HUD, save data
- `lib/three.min.js` – Three.js r160 (local copy; CDN fallback is in index.html)
