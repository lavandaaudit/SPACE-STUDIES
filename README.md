# IBONARIUM ART GALLERY — Interactive Cosmic Art Universe

An immersive 3D art gallery for GitHub Pages. Not a conventional website — a
surreal universe where visitors freely fly through outer space and discover
original oil paintings and living video canvases floating inside their own
living nebulae, among planets, auroras, fractal holograms and the Cosmic Web.

**The gallery is the album.** It is built around **AMBIENTWORK.2025**, the
ambient album of 2025 by the project **Lavanda Space Music** — the music
plays by itself while you travel. Press **01 AUTOPILOT** in the menu and the
universe drifts slowly past the galaxies while the album plays; press
**02 RESUME FLIGHT** to fly yourself, to the music.

**Stack:** Three.js (r160, vendored) · vanilla ES Modules · WebGL · zero build
step · zero backend · zero paid APIs. All assets are local.

---

## Quick start (local)

Any static file server works. From the project folder:

```bash
# Python
python -m http.server 8000
# then open http://localhost:8000

# or Node
npx serve .
```

Opening `index.html` directly from disk will not work — ES modules and the
collection JSON need HTTP.

## Deploy to GitHub Pages

1. Create a repository (or use an existing one) and push this folder's
   contents to it:

   ```bash
   git init
   git add -A
   git commit -m "IBONARIUM ART GALLERY"
   git remote add origin https://github.com/<user>/<repo>.git
   git push -u origin main
   ```

2. Repository **Settings → Pages → Source: Deploy from a branch → main →
   / (root)** → Save.
3. In a couple of minutes the gallery is live at
   `https://<user>.github.io/<repo>/`.

All paths are relative, so it also works from a project subpath
(`/repo-name/`) without any configuration. `.nojekyll` is included.

---

## Controls

| Input | Action |
| --- | --- |
| **01 AUTOPILOT** (menu) | pure cinema — the world drifts slowly through the galaxies, approaching the paintings; the album plays. **Nothing can be controlled and no interface is shown**; ESC / G (or a short tap on a phone) returns to the menu |
| **02 RESUME FLIGHT** (menu) | free flight: you fly yourself, to the music |
| **W A S D** | move forward / left / back / right |
| **Mouse** | look (click the canvas to lock the pointer) |
| **Space** | ascend |
| **Shift** | descend |
| **Mouse wheel** | flight speed ×0.2 … ×9 |
| **E** | inspect the nearby painting / close inspection |
| **Wheel (inspecting)** | zoom into the artwork |
| **← / → (inspecting)** | previous / next artwork |
| **G** | autopilot on / off (during free flight) |
| **ESC** | exit inspection / open the menu / (in the menu) resume flight |
| **M** | album on / off |
| **F** | fullscreen on / off |
| **Menu (pause)** | ESC opens it; items 01–06: autopilot · resume flight · collection · about · music · controls; ⛶ fullscreen at the top right |
| **Touch** | left joystick — move, drag — look, MENU / UP / DOWN / INSPECT buttons on the bottom edge; in autopilot a short tap returns to the menu |

## Mobile & desktop

- **Fullscreen** — the ⛶ button in the menu or the **F** key expands the
  page to the whole screen. If the browser cannot go fullscreen (iPhone
  Safari), the button simply hides itself; add the page to the Home Screen
  for a fullscreen experience there.
- **The display stays awake** — the page holds a Screen Wake Lock while you
  are inside the universe, so the screen does not dim mid-flight.
- Responsive interface: the menu, splash screen and HUD adapt from phones
  (portrait, touch) to large desktop screens.

## The universe

- **9 cosmic worlds** along a spiral route — AMBER UNIVERSE, MAGENTA VOID,
  EMERALD SPACE, ICE GALAXY, CRIMSON WORLD, WHITE DIMENSION, SOLAR GOLD,
  AQUA DEEP, ROSE NEBULA. Palettes,
  fog, lights, nebulae and interface accent cross-fade smoothly as you fly —
  there are no walls, no floors, no conventional rooms.
- **The cosmic gallery style** — every artwork hangs inside its own living
  nebula: glowing gas all around, translucent glass fragments drifting
  nearby, star motes twinkling at the rim. No frames, no boxes, no low-poly
  geometry anywhere — just light. Seven canvases are monumental
  (up to ~3× scale); every painting breathes with one of six rhythms
  (breathe / sway / shimmer / orbit / sparkle / pulse).
- **48 artworks**: 28 oil paintings and 20 living video paintings, scattered
  across the entire galaxy — zone cores, path corridors and deep-space drifts.
- **The Cosmic Web hologram** — a giant luminous network of nodes and
  filaments between the first two worlds. Four **hologram memories** are
  woven into it: their videos play as you approach, and only pressing **E**
  reveals the description and the painting the memory keeps.
- **The flow of time** — a luminous river of moments running along the
  journey between the worlds, plus three great clock-rings with tick marks.
- **Fractal holograms** — five animated Julia-set gates morphing forever in
  different corners of the galaxy.
- **Auroras & meteors** — breathing light curtains over every world and
  streaks crossing the deep.
- **2 rifts** — torn worlds ("The Torn Galaxy", "The Carp Rift"), twice the
  original size; a video leaks through the fracture.
- **No solid clutter** — no rocks, no ruins, no columns: the universe is only
  light, nebulae and transparent video holograms.
- **The unreachable sun** — flares, solar wind, energy particles, driven by
  **real NOAA space weather** (SSN + Kp, refreshed every 30 minutes).
- **Living typography** — the story is whispered by particles that assemble
  and dissolve along the route.

## The story — The Wayfinder's Keys

You are a traveler stranded in an alien galaxy. **Six Star Keys** sleep
inside six paintings — one per world. Open them (press **E**) to claim a key.
When all six glow, **the Torn Galaxy becomes a gate**: fly into it to jump to
the next universe — and the search begins again, one galaxy further from
home. The HUD tracks your keys, the dot row fills up as you collect them, and
the galaxy counter (I, II, III…) remembers your jumps.

## Music & sound

- **AMBIENTWORK.2025 by Lavanda Space Music** — the ambient album of 2025 —
  is the only voice of the gallery. The **music wakes by itself** the moment
  you appear in the world (triggered by the menu click, so no autoplay
  problems). Chimes and quest fanfares stay silent: the SOUND toggle has been
  removed, the album is all you hear.
- Music source: the gallery's own channel — **[lavanda space music]
  (https://www.youtube.com/@lavandaspacemusic)** — played as a hidden
  YouTube radio through the channel's uploads playlist, so every new video
  published on the channel joins the gallery automatically.
  If YouTube is unavailable or blocked, a **generative synth engine** takes
  over seamlessly — pads tuned to each world, sub bass, dreamy bells.
- Volume: the menu item **05 MUSIC ON/OFF** (or key **M**) switches the
  album on or off — there are no sound buttons on the flight screen; the
  album is either playing or silent, everything else lives in the menu.
- To point the radio at a different channel or video, edit `YT_CHANNEL_ID` /
  `YT_VIDEO_ID` at the top of `src/audio/AudioManager.js` (videos must allow
  embedding — check via
  `https://www.youtube.com/oembed?url=...&format=json`, 401 = embedding off).

## Editing the collection

Everything is data-driven from `data/collection.json`:

```json
{
  "id": "img-01",
  "type": "image",                  // "image" | "video"
  "filename": "assets/paintings/painting01.jpg",
  "title": "Summer Landscape",
  "year": "2019",
  "medium": "Oil on canvas",
  "description": "A warm summer day…",
  "px": [765, 782],                 // source pixels (keep aspect correct)
  "scale": [15.98, 16.33],          // world size in units (width, height)
  "position": [301.2, 35.1, -233.6],
  "rotation": [0.037, -3.114, -0.033],
  "frame": "ornate"                 // "ornate" | "minimal" | "none"
}
```

- **Add / replace a painting** — drop the file into
  `assets/paintings/`, add (or edit) an entry in `data/collection.json`.
  Keep `scale` proportional to `px` so the art is never stretched.
- **Titles / years / descriptions** — edit `title`, `year`, `medium`,
  `description`. Entries marked `known_title: false` are placeholders waiting
  for archival data.
- **Move a painting** — edit `position` `[x, y, z]` (world coordinates;
  the six worlds' centers are listed in the `zones` array of the same file).
- **Rotate** — `rotation` is an Euler `[x, y, z]` in radians; for a plane
  facing some point, `y ≈ atan2(dx, dz)` is usually enough.
- **Video paintings** — `"type": "video"`, mp4 file, muted + looped
  automatically. If you add a new video, also drop a first-frame thumbnail
  `assets/thumbs/<id>.jpg` for the collection grid (any JPEG, ~384px wide).

## Project structure

```
index.html                  entry point + UI markup
styles.css                  interface styling
data/collection.json        zones, artworks, rifts, messages, spawn
vendor/three.module.js      Three.js r160 (vendored, no CDN needed)
assets/paintings/           all paintings & video canvases
assets/thumbs/              first-frame thumbnails of video works
assets/fonts/               Cormorant Garamond + Marcellus (local, woff2)
assets/logo-badge.png       Ibonarium badge
src/
  main.js                   boot, scene, main loop, mode orchestration
  config.js                 tuning constants
  utils/SpaceWeather.js     NOAA space weather + simulated fallback
  world/
    ColorZones.js           6-zone palette blending
    Starfield.js            far + near star layers
    Nebula.js               instanced procedural nebula clouds
    Environment.js          planets, moons, pearl sphere, gates, dust
    Sun.js                  the unreachable space-weather sun
    Rift.js                 torn worlds with video inside
    CosmicWeb.js            the cosmic web hologram + video memory cells
    TimeFlow.js             river of moments + epoch clock-rings
    Fractals.js             animated Julia-set holograms
    SkyFX.js                aurora curtains + meteors
  flight/FlightController.js  WASD/mouse/touch flight with inertia, autopilot
  gallery/
    Painting.js             nebula-canvas artwork (aura, fragments, motes)
    PaintingManager.js      lazy loading, proximity, highlighting
    PaintingInspector.js    inspection camera, zoom, navigation
  typography/LivingText.js  particle typography (dissolve/liquid/warp/scatter)
  interface/HUD.js, Menu.js, Intro.js, LoadingScreen.js
  audio/AudioManager.js     procedural drones + chimes (no audio files)
```

## Performance notes

- Paintings and videos load lazily by distance; distant videos pause.
- Starfield, nebulae and dust are single-draw GPU point/instanced systems.
- Pixel ratio is capped at 1.75; fog + frustum culling keep draw calls sane.
- WebGL fallback screen is shown when context creation fails.

---

*IBONARIUM COSMO DYNAMICS LAB LIVE — est. 2026.*
