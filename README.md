# IBONARIUM ART GALLERY — Interactive Cosmic Art Universe

An immersive 3D art gallery for GitHub Pages. Not a conventional website — a
surreal universe where visitors freely fly through outer space and discover
original oil paintings and living video canvases floating inside their own
living nebulae, among planets with real planetary surfaces, auroras and
the Cosmic Web.

**The gallery is the album.** It is built around **AMBIENTWORK.2025**, the
ambient album of 2025 by the project **Lavanda Space Music** — the music
plays by itself while you travel. Press **01 AUTOPILOT** in the menu (or key
**1**) and the universe drifts slowly past the galaxies while the album
plays — one-way, nothing interrupts it; press **02 RESUME FLIGHT** to fly
yourself, to the music.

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
| **01 AUTOPILOT** (menu, key **1**) | sit back — ONE WAY: the world drifts slowly through the galaxies, approaching the paintings; the album plays. No input can interrupt it — only autopilot and music exist in that mode |
| **02 RESUME FLIGHT** (menu, key **2**) | free flight: you fly yourself, to the music |
| **W A S D** | move forward / left / back / right |
| **Mouse** | look (the head follows the mouse; click the canvas to lock the pointer) |
| **Mouse wheel** | flight speed ×0.2 … ×9 |
| **E** | inspect the nearby painting / close inspection |
| **P** | start the autopilot (same one-way drift) |
| **H** | open / close the controls panel |
| **Wheel (inspecting)** | zoom into the artwork |
| **← / → (inspecting)** | previous / next artwork |
| **ESC** | exit inspection / pause menu (in autopilot it does nothing — the drift continues) |
| **M** | album on / off |
| **F** | fullscreen on / off |
| **1 – 5 (menu open)** | menu items: autopilot · flight · collection · about · music |
| **On-screen buttons** | phones/tablets only: album volume (tap = louder / quieter / mute) · controls · autopilot · fullscreen, in a slim column on the right edge. A computer answers to keys — the on-screen dock stays out of the way of the head-tracker mouse. In autopilot mode the buttons step back — only music (and fullscreen) remain |
| **Touch** | left joystick — move, drag — look, UP / DOWN / INSPECT buttons |

## Mobile & desktop

- **Fullscreen** — the ⛶ button (in the menu and on the dock) or the **F**
  key expands the page to the whole screen. If the browser cannot go
  fullscreen (iPhone Safari), the button simply hides itself; add the page
  to the Home Screen for a fullscreen experience there.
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
- **Planets & moons with real surfaces** — every giant wears a real free
  texture of our Solar System: Jupiter, Saturn, Mars, Mercury, Neptune,
  Earth, Venus and the Moon (Solar System Scope, CC BY 4.0), tinted toward
  each world's palette; cratered moons orbit three of the giants, and the
  moon opposite the sun is a real lunar disc. If a texture file cannot
  load, a procedural surface takes its place.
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
  is the only voice of the gallery, and the gallery has **no other sound at
  all**: no engine hum, no effects, no chimes. The **music wakes by itself**
  the moment you appear in the world (triggered by the menu click, so no
  autoplay problems).
- Music source: the gallery's own channel — **[lavanda space music]
  (https://www.youtube.com/@lavandaspacemusic)** — played as a hidden
  YouTube radio through the channel's uploads playlist, so every new video
  published on the channel joins the gallery automatically. If YouTube is
  unavailable or blocked, the gallery simply stays silent — there is no
  substitute voice and never will be. But the silence now names itself:
  when the radio cannot play, a one-line HUD notice says why (embedding
  disabled / YouTube unreachable), and the player tries to recover on its
  own first — it skips restricted tracks, restarts the playlist after a
  transient failure (up to three attempts), and comes back to life by
  itself once YouTube answers again.
- **If the gallery is silent** — open **`music-check.html`** (in the repo
  root; after deploy it lives at `https://<user>.github.io/<repo>/music-check.html`)
  — it runs the whole diagnosis in your browser and names the exact cause.
  Or check these manually, in order:
  1. **Embedding.** The radio is an *embedded* player, so every video of
     the channel must allow embedding. In **YouTube Studio → Content**,
     select the videos → **Edit → Allow embedding** → check → **Apply**
     (and keep it ticked in the per-video settings for future uploads).
     If it is off, YouTube refuses with error 150/101 and no code can
     work around it. Quick check: on the watch page press **Share →
     Embed** — if it says "Playback on other websites has been disabled
     by the video owner", this is the cause.
  2. **The music switch.** Menu item **05** shows the current state
     (**MUSIC ON / MUSIC OFF**), key **M** toggles it; on phones the
     dock speaker cycles **louder → quieter → mute**. Both are remembered
     between visits.
  3. **YouTube reachability** — a network, VPN, school/work filter or an
     ad-blocker extension can keep `youtube.com/iframe_api` from loading.
     A private window with extensions off is a quick test.
  4. **The gesture.** The album starts from the menu click (**01
     AUTOPILOT** or **02 RESUME FLIGHT**) — an open-but-untouched page
     stays silent by browser rules.
  5. **Volume stuck at zero.** A saved album volume of **0%** makes the
     radio play silently — no errors, no notices, and the menu still says
     MUSIC ON. This also explains "silent in Chrome, plays in Safari":
     localStorage is per-browser. Press **M twice** (off, then on) — the
     volume restores to 70% — or reset the switch on `music-check.html`.
     Also check Chrome's per-site sound: 🔒 icon in the address bar →
     **Site settings → Sound** — a muted site plays videos silently.
- Volume: the menu item **05 MUSIC ON/OFF** (or key **M**) switches the
  album, and the small speaker button on the dock (phones) cycles
  **louder → quieter → mute**. The level is remembered in localStorage.
- To point the radio at a different channel or video, edit `YT_CHANNEL_ID` /
  `YT_VIDEO_ID` at the top of `src/audio/AudioManager.js`. The channel's
  videos must allow embedding — the oEmbed endpoint is *not* a reliable
  check for that (it answers 200 even when embedding is off); use the
  **Share → Embed** test above instead.
- Planet & moon textures: [Solar System Scope](https://www.solarsystemscope.com/textures/)
  — free (CC BY 4.0), stored locally in `assets/textures/`.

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
music-check.html            standalone music diagnostics page (why is it silent?)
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
    SkyFX.js                aurora curtains + meteors
  flight/FlightController.js  WASD/mouse/touch flight with inertia, autopilot
  gallery/
    Painting.js             nebula-canvas artwork (aura, fragments, motes)
    PaintingManager.js      lazy loading, proximity, highlighting
    PaintingInspector.js    inspection camera, zoom, navigation
  typography/LivingText.js  particle typography (dissolve/liquid/warp/scatter)
  interface/HUD.js, Menu.js, Intro.js, LoadingScreen.js
  audio/AudioManager.js     the YouTube album radio (the only voice; no audio files)
```

## Performance notes

- Paintings and videos load lazily by distance; distant videos pause.
- Starfield, nebulae and dust are single-draw GPU point/instanced systems.
- Pixel ratio is capped at 1.75; fog + frustum culling keep draw calls sane.
- WebGL fallback screen is shown when context creation fails.

---

*IBONARIUM COSMO DYNAMICS LAB LIVE — est. 2026.*
