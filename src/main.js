import * as THREE from 'three';
import { CONFIG } from './config.js';
import { ColorZones } from './world/ColorZones.js';
import { Starfield } from './world/Starfield.js';
import { Nebula } from './world/Nebula.js';
import { GalaxyFX } from './world/GalaxyFX.js';
import { Environment } from './world/Environment.js';
import { Sun } from './world/Sun.js';
import { CosmicWeb } from './world/CosmicWeb.js';
import { TimeFlow } from './world/TimeFlow.js';
import { SkyFX } from './world/SkyFX.js';
import { PaintingManager } from './gallery/PaintingManager.js';
import { PaintingInspector } from './gallery/PaintingInspector.js';
import { FlightController } from './flight/FlightController.js';
import { LivingText } from './typography/LivingText.js';
import { HUD } from './interface/HUD.js';
import { Menu } from './interface/Menu.js';
import { Intro } from './interface/Intro.js';
import { LoadingScreen } from './interface/LoadingScreen.js';
import { AudioManager } from './audio/AudioManager.js';
import { SpaceWeather } from './utils/SpaceWeather.js';
import { Quest } from './quest/Quest.js';

// ---------------------------------------------------------------- WebGL check
function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext &&
      (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

if (!webglAvailable()) {
  document.getElementById('nogl').classList.remove('hidden');
  document.getElementById('loading').classList.add('hidden');
  throw new Error('WebGL unavailable');
}

const loading = new LoadingScreen();
loading.set(0.05, 'READING THE COLLECTION');

// ---------------------------------------------------------------- boot
const collection = await fetch('./data/collection.json').then(r => r.json());
loading.set(0.18, 'LOADING TYPEFACES');

// fonts needed for particle typography
try {
  await Promise.race([
    document.fonts.load('600 120px "Cormorant Garamond"'),
    new Promise(r => setTimeout(r, 2500)),
  ]);
} catch (e) { /* fallback serif is fine */ }

loading.set(0.28, 'WAKING THE UNIVERSE');

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({
  canvas: document.getElementById('scene'),
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

// graceful message if the graphics context dies (driver crash, GPU reset)
renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  const t = document.getElementById('toast');
  if (t) { t.textContent = 'GRAPHICS CONTEXT LOST — PLEASE RELOAD THE PAGE'; t.classList.add('show'); }
});

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(new THREE.Color('#1a0e05'), CONFIG.fog.density);
scene.background = new THREE.Color('#0b0704');

const camera = new THREE.PerspectiveCamera(
  CONFIG.camera.fov, window.innerWidth / window.innerHeight,
  CONFIG.camera.near, CONFIG.camera.far
);
camera.position.fromArray(collection.spawn.position);
camera.lookAt(new THREE.Vector3().fromArray(collection.spawn.look_at));

// ---------------------------------------------------------------- groups
const skyGroup = new THREE.Group();   // locked to camera -> unreachable heavens
const worldGroup = new THREE.Group();
scene.add(skyGroup, worldGroup);

// ---------------------------------------------------------------- universe
// ---- THE COSMIC WEB hologram (between the first two worlds, high above the corridor)
const webCenter = midpoint(collection.zones[0].center, collection.zones[1].center, 1.15, 120);
const cosmicWeb = new CosmicWeb(worldGroup, webCenter);

const zones = new ColorZones(collection.zones);
const starfield = new Starfield(skyGroup, worldGroup);
const pathPoints = collection.zones.map(z => z.center);
// the four web memories also deserve their own fog stations
const memoryStations = cosmicWeb.getMemoryPoints().map(p => ({ position: p, zone: 1 }));
const nebula = new Nebula(worldGroup, collection.zones, pathPoints, collection.artworks.concat(memoryStations));
const environment = new Environment(worldGroup, collection);
const sun = new Sun(skyGroup);

// ---- faraway living galaxies + shell nebulae (the sky's great structures)
const galaxyFX = new GalaxyFX(worldGroup, collection.zones);

// ---- THE FLOW OF TIME (river of moments + epoch rings)
const zoneCenters = collection.zones.map(z => new THREE.Vector3().fromArray(z.center));
const timeFlow = new TimeFlow(worldGroup, zoneCenters);

// ---- auroras + meteors
const skyFX = new SkyFX(worldGroup, collection.zones);

const ambient = new THREE.AmbientLight(0xffffff, 1.9);
scene.add(ambient);
const hemi = new THREE.HemisphereLight(0x8899bb, 0x201408, 0.85);
scene.add(hemi);
const camLight = new THREE.PointLight(0xffffff, 260, 240, 2);
scene.add(camLight);

loading.set(0.52, 'HANGING THE PAINTINGS');

// ---------------------------------------------------------------- gallery
const manager = new PaintingManager(scene, collection, renderer);
manager.registerExternal(cosmicWeb.getManagerItems());
const inspector = new PaintingInspector(camera, manager);
const flight = new FlightController(camera, renderer.domElement);

// living typography — the story whispered along the path
const livingTexts = collection.messages.map((m, i) =>
  new LivingText(m.text, m.position, { mode: i % 4, width: i === 0 ? 40 : 50 }));
for (const lt of livingTexts) worldGroup.add(lt.points);

loading.set(0.68, 'LISTENING TO THE SUN');

// ---------------------------------------------------------------- interfaces
const hud = new HUD();
const audio = new AudioManager();
// the radio explains its own silence: embedding disabled, YouTube
// unreachable — one calm line instead of quiet that looks like a bug
audio.onNotice = (msg) => hud.toast(msg, 7000);
const menu = new Menu(collection, audio);
const intro = new Intro();

// the story: six Star Keys open the way between galaxies
const quest = new Quest(manager, hud);

// space weather -> sun + HUD
const weather = new SpaceWeather();
weather.onChange = (w) => {
  sun.setActivity(w.factor, w.storm);
  hud.setSolar(w);
};
weather.init(CONFIG.sun.weatherRefreshMs).catch(() => {});

// ---------------------------------------------------------------- modes
let started = false;

// touch vs desktop: the on-screen buttons live ONLY on phones/tablets.
// On a computer the mouse is a head-tracker here — every action answers
// to a key instead (see the key handler below and the menu number keys).
const IS_TOUCH = matchMedia('(pointer: coarse)').matches;
document.body.classList.add(IS_TOUCH ? 'is-touch' : 'is-desktop');

// a muted album must not look like a broken one: the traveler who entered
// with music off sees one hint — the switch (not the network) is why it's quiet.
// It waits past the quest greeting (fires at 1.6s, lives 6.5s) so the two
// toasts never step on each other — the later toast wins the line.
let mutedHintShown = false;
function hintMutedAlbum() {
  if (audio.musicOn || mutedHintShown) return;
  mutedHintShown = true;
  setTimeout(() => hud.toast('THE ALBUM IS MUTED — PRESS M (OR MENU · 05 MUSIC) TO TURN IT ON', 7000), 8500);
}

// zero volume is the "Safari plays, Chrome is silent" trap: the radio is
// healthy, the menu says MUSIC ON — and not a sound is heard, because
// localStorage (per-browser!) holds album volume 0. Same 8.5s delay.
let volHintShown = false;
function hintZeroVolume() {
  if (!audio.musicOn || audio.musicVol > 0.01 || volHintShown) return;
  volHintShown = true;
  setTimeout(() => hud.toast('THE ALBUM VOLUME IS MUTED — PRESS M TWICE (OFF, THEN ON) TO RESTORE IT', 7000), 8500);
}

function enterFlight(autopilot = false) {
  flight.setMode(autopilot ? 'tour' : 'flight');
  if (autopilot) document.body.classList.add('ap-on'); // autopilot is one-way
  hud.show();
  menu.hide();
  // the music wakes the moment the traveler appears in the world
  audio.startWorld();
  hintMutedAlbum();
  hintZeroVolume();
  quest.begin();
  // the display stays awake while the traveler is inside the universe
  requestWakeLock();
}

flight.onEnter = enterFlight;

// menu item 02 — RESUME FLIGHT: take the controls, fly to the music
menu.onEnter = () => {
  started = true;
  enterFlight();
};

// menu item 01 — AUTOPILOT: sit back, the world drifts past the galaxies,
// the album plays. Autopilot is one-way: no key, touch or joystick ever
// takes the controls back — only autopilot and music exist in this mode.
menu.onAutopilot = () => {
  started = true;
  enterFlight(true);
  flight.startTour(buildTourCurve());
  setApLabel(true);
  hud.toast('AUTOPILOT — DRIFTING THROUGH THE UNIVERSE. THE ALBUM PLAYS.', 5200);
};

menu.onFlyTo = (id) => {
  const item = manager.all.find(x => x.data.id === id);
  if (!item) return;
  started = true;
  hud.show();
  menu.hide();
  audio.startWorld();
  hintMutedAlbum();
  hintZeroVolume();
  quest.begin();
  const pose = fitPose(item);
  const dist = camera.position.distanceTo(item.obj.position);
  const dur = Math.min(5, Math.max(2.4, dist / 60));
  flight.setMode('autopilot');
  flight.syncFromCamera();
  flight.autopilotTo(pose, dur, () => {
    inspector.open(item, true);
    flight.setMode('inspect');
    quest.onInspect(item);
  });
};

function fitPose(item) {
  const fov = THREE.MathUtils.degToRad(camera.fov);
  const d = item.data;
  const w = d.scale ? d.scale[0] : 40;
  const h = d.scale ? d.scale[1] : 24;
  const dh = (h / 2) / Math.tan(fov / 2) * 1.42;
  const dw = (w / 2) / (Math.tan(fov / 2) * camera.aspect) * 1.38;
  const cap = item.kind === 'rift' ? 95 : 130;
  const dist = Math.max(3.6, Math.min(cap, Math.max(dh, dw)));
  if (item.kind === 'rift') dist *= 1.35;
  const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(item.obj.quaternion);
  const pos = item.obj.position.clone().addScaledVector(normal, dist);
  const m = new THREE.Matrix4().lookAt(pos, item.obj.position, new THREE.Vector3(0, 1, 0));
  return { pos, quat: new THREE.Quaternion().setFromRotationMatrix(m) };
}

// E key / INSPECT button: inspect / leave
flight.onInteract = () => {
  if (flight.mode === 'flight') {
    const item = manager.current;
    if (item) {
      inspector.open(item);
      flight.setMode('inspect');
      quest.onInspect(item);
    }
  } else if (flight.mode === 'inspect') {
    inspector.close();
  }
};

flight.onEscape = () => {
  if (controlsPanel && !controlsPanel.classList.contains('hidden')) {
    toggleControls(false);
  } else if (flight.mode === 'inspect') {
    inspector.close();
  } else if (flight.mode === 'autopilot') {
    flight.cancelAutopilot();
    flight.setMode('flight');
  }
  // during the ambient autopilot ('tour') Escape does nothing:
  // the user cannot switch modes there — only autopilot and music exist
  else if (flight.mode === 'flight') {
    flight.setMode('menu');
    menu.show();
    hud.hide();
  }
};

flight.onLockLost = () => {
  if (flight.mode === 'flight') {
    flight.setMode('menu');
    menu.show();
    hud.hide();
  }
};

flight.onLockError = () => {
  hud.toast('CLICK THE SKY TO CONTINUE FLYING', 3600);
};

// M — music on/off (keyboard shortcut). The album is the only voice here.
flight.onToggleSound = () => {
  const on = audio.toggleMusic();
  menu.setMusicLabel(on);
};

// ---- mini dock (bottom edge): music · controls · autopilot · fullscreen ----
// album volume — one press cycles: louder / quieter / mute
const VOL_LEVELS = [1, 0.6, 0.3, 0];
let volIdx = parseInt(localStorage.getItem('ibonarium-vol-level') ?? '0', 10);
if (!(volIdx >= 0 && volIdx < VOL_LEVELS.length)) volIdx = 0;
function applyVolumeLevel(fromUser = false) {
  const v = VOL_LEVELS[volIdx];
  audio.setMusicVolume(0.7 * v);
  // the album switch (menu 05 / key M) is the master: a stored non-zero
  // dock level must not switch the music back on at boot — but an explicit
  // speaker tap on the dock asks for sound, so it may
  if (v > 0 && !audio.musicOn && fromUser) menu.setMusicLabel(audio.toggleMusic());
  localStorage.setItem('ibonarium-vol-level', String(volIdx));
  const icon = document.getElementById('vol-icon');
  if (icon) icon.innerHTML = v === 0 ? '&#128263;' : '&#128266;';
  const musicBtn = document.getElementById('dock-music');
  if (musicBtn) musicBtn.classList.toggle('off', v === 0);
}
const musicBtn = document.getElementById('dock-music');
if (musicBtn) {
  musicBtn.addEventListener('click', () => {
    volIdx = (volIdx + 1) % VOL_LEVELS.length;
    applyVolumeLevel(true);
    hud.toast(VOL_LEVELS[volIdx] === 0 ? 'ALBUM SILENT' : `ALBUM VOLUME — ${Math.round(VOL_LEVELS[volIdx] * 100)}%`, 1500);
  });
  applyVolumeLevel();
}

// ---- controls panel (dock) ----
const controlsPanel = document.getElementById('controls-panel');
function toggleControls(show) {
  if (!controlsPanel) return;
  const open = show ?? controlsPanel.classList.contains('hidden');
  controlsPanel.classList.toggle('hidden', !open);
}
const dockControls = document.getElementById('dock-controls');
if (dockControls) dockControls.addEventListener('click', () => toggleControls());
if (controlsPanel) {
  controlsPanel.querySelector('[data-close]').addEventListener('click', () => toggleControls(false));
}

// ---- desktop keyboard adapter -------------------------------------------
// The mouse on a computer is a head-tracker here (moving it = turning the
// head), so every button also answers to a key: P starts the autopilot,
// H opens this help, the menu answers to 1-5, music M, fullscreen F.
const AP_TOAST = 'AUTOPILOT — DRIFTING THROUGH THE UNIVERSE. THE ALBUM PLAYS.';
function startAutopilot() {
  if (flight.mode !== 'flight') return;
  started = true;
  flight.startTour(buildTourCurve());
  setApLabel(true);
  hud.toast(AP_TOAST, 5200);
}
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'KeyP') startAutopilot();
  else if (e.code === 'KeyH') toggleControls();
});

// ---- ambient autopilot: slow drift along the grand route, album plays ----
// The route visits every world and glides up close to one painting of each —
// the traveler floats through the galaxies, approaching the canvases.
function buildTourCurve() {
  const pts = [new THREE.Vector3().fromArray(collection.spawn.position)];
  const seen = new Set();
  for (const item of manager.all) {
    if (item.kind !== 'painting' || item.data.zone == null) continue;
    if (seen.has(item.data.zone)) continue;
    seen.add(item.data.zone);
    const zone = collection.zones[item.data.zone];
    if (zone) pts.push(new THREE.Vector3(zone.center[0], zone.center[1] + 70, zone.center[2]));
    // approach point: hang in front of the canvas, at reading distance
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(item.obj.quaternion);
    pts.push(item.obj.position.clone().addScaledVector(normal, 62));
  }
  return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
}
const apBtn = document.getElementById('dock-autopilot');
function setApLabel(on) {
  if (apBtn) apBtn.classList.toggle('on', on);
}
// the autopilot button (phones only) STARTS the drift — it can never stop
// it: autopilot is one-way, only autopilot and music live in that mode.
if (apBtn) apBtn.addEventListener('click', () => {
  if (flight.mode === 'flight') startAutopilot();
});

// ---- fullscreen (phone & desktop) + keep the screen awake ----
const FS_ELEMENT = document.documentElement;
const fsSupported = !!(FS_ELEMENT.requestFullscreen || FS_ELEMENT.webkitRequestFullscreen);
function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}
function toggleFullscreen() {
  if (!fsSupported) return;
  try {
    if (!isFullscreen()) {
      const p = (FS_ELEMENT.requestFullscreen || FS_ELEMENT.webkitRequestFullscreen).call(FS_ELEMENT);
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } else {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    }
  } catch (e) { /* browser refused — the button simply stays quiet */ }
}
const dockFs = document.getElementById('dock-fs');
const menuFs = document.getElementById('menu-fs');
if (!fsSupported) {
  if (dockFs) dockFs.style.display = 'none';
  if (menuFs) menuFs.style.display = 'none';
} else {
  if (dockFs) dockFs.addEventListener('click', toggleFullscreen);
  if (menuFs) menuFs.addEventListener('click', toggleFullscreen);
  const fsKey = (e) => {
    if (e.code === 'KeyF' && !e.metaKey && !e.ctrlKey && !e.altKey) toggleFullscreen();
  };
  window.addEventListener('keydown', fsKey);
  document.addEventListener('fullscreenchange', () => {
    if (dockFs) dockFs.classList.toggle('on', isFullscreen());
    if (menuFs) menuFs.classList.toggle('on', isFullscreen());
  });
  document.addEventListener('webkitfullscreenchange', () => {
    if (dockFs) dockFs.classList.toggle('on', isFullscreen());
  });
}

// Wake Lock — the display does not dim while the traveler is inside the universe
let wakeLock = null;
async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch (e) { /* denied or unsupported — the page just dims normally */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && started) requestWakeLock();
});

inspector.onModeChange = (open) => {
  if (!open) {
    flight.setMode('flight');
    flight.syncFromCamera();
    hud.show();
  } else {
    hud.setPrompt(null);
  }
};

// wheel zoom while inspecting
document.addEventListener('wheel', (e) => {
  if (flight.mode === 'inspect') inspector.wheel(e.deltaY);
}, { passive: true });

// zone announcements
zones.onZoneChange = (zone) => {
  if (!started) return;
  hud.showZone(zone);
};

// ---------------------------------------------------------------- quest finale
const gateRift = manager.rifts.find(r => r.data.id === 'rift-galaxy');
quest.onEmpower = () => {
  if (gateRift) gateRift.setEmpowered(true);
};
quest.onJump = (galaxyN) => {
  const warp = document.getElementById('warp');
  warp.classList.add('show');
  if (gateRift) gateRift.setEmpowered(false);
  setTimeout(() => {
    // arrive in the next universe — the familiar spawn, a new sky
    camera.position.fromArray(collection.spawn.position);
    camera.lookAt(new THREE.Vector3().fromArray(collection.spawn.look_at));
    flight.syncFromCamera();
    flight.setMode('flight');
  }, 2400);
  setTimeout(() => warp.classList.remove('show'), 3400);
};

// ---------------------------------------------------------------- intro
loading.set(0.9, 'ALIGNING CONSTELLATIONS');
loading.finish();

intro.play(() => {
  if (started) return; // the traveler already entered — don't yank them back to the menu
  flight.setMode('menu');
  menu.show();
  hud.hide();
  setTimeout(() => hud.toast('FLY TO THE FIRST WORLD — THE MUSIC WILL FOLLOW YOU IN', 5200), 900);
});

// ---------------------------------------------------------------- resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
let elapsed = 0;
let hudTimer = 0;
let boundsTimer = 0;
const bg = new THREE.Color();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  elapsed += dt;

  // flight (camera) always steps; input enabled only in flight mode
  flight.update(dt, flight.mode === 'flight');

  // sky group follows the camera: the sun can never be reached
  skyGroup.position.copy(camera.position);
  camLight.position.copy(camera.position);
  camLight.color.copy(zones.blended.light);

  // palette
  const palette = zones.update(camera.position);
  scene.fog.color.copy(palette.fog);
  bg.copy(palette.fog).multiplyScalar(0.5);
  scene.background.copy(bg);
  ambient.color.copy(palette.ambient);
  hemi.color.copy(palette.light);
  hemi.groundColor.copy(palette.ambient);

  // world updates
  starfield.update(elapsed, dt, palette);
  nebula.update(elapsed, dt, camera.position);
  galaxyFX.update(elapsed, dt);
  environment.update(elapsed, dt, palette);
  sun.update(dt, elapsed, camera.position);
  cosmicWeb.update(elapsed, dt);
  timeFlow.update(elapsed, dt, palette);
  skyFX.update(elapsed, dt, camera);

  manager.setTime(elapsed);
  manager.inspected = inspector.active ? inspector.item : null;
  manager.update(camera, dt, palette);

  for (const lt of livingTexts) lt.update(dt, elapsed, camera);

  inspector.update(dt);
  quest.update(camera);

  // HUD throttled updates
  hudTimer -= dt;
  if (hudTimer <= 0) {
    hudTimer = 0.2;
    hud.setSpeed(flight.speedMult, CONFIG.flight.baseSpeed);
    hud.setAccent('#' + palette.accent.getHexString());
    const cur = manager.current;
    hud.setCrosshair(!!cur);
    if (flight.mode === 'flight') {
      let action = 'INSPECT';
      if (cur) {
        if (cur.kind === 'rift') action = 'ENTER THE RIFT';
        else if (cur.kind === 'holo') action = 'REVEAL THE MEMORY';
        else if (cur.data.starKey && !quest.hasKey(cur.data.id)) action = 'CLAIM THE STAR KEY';
        else if (cur.data.starKey) action = 'KEY ALREADY YOURS';
      }
      hud.setPrompt(cur ? cur.data.title : null, cur ? action : 'INSPECT');
    } else if (flight.mode !== 'menu' || !menu.visible) {
      hud.setPrompt(null);
    }
  }

  // soft boundary of the known universe
  boundsTimer -= dt;
  if (camera.position.length() > CONFIG.hints.boundsLimit && boundsTimer <= 0) {
    boundsTimer = 12;
    hud.flashHintBounds();
  }

  renderer.render(scene, camera);
}
animate();

// ---------------------------------------------------------------- helpers
function midpoint(a, b, liftK = 1, liftY = 0) {
  return [
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2 * liftK + liftY,
    (a[2] + b[2]) / 2,
  ];
}

// small debug handle for console tinkering
window.IBONARIUM = { quest, audio, manager, inspector, flight, zones };
