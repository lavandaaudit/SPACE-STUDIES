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
import { Fractals } from './world/Fractals.js';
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
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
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

// ---- FRACTAL holograms
const fractalSpots = [
  { position: [zoneCenters[2].x - 130, zoneCenters[2].y + 60, zoneCenters[2].z - 90], size: 62 },
  { position: [zoneCenters[1].x + 120, zoneCenters[1].y + 90, zoneCenters[1].z - 60], size: 48 },
  { position: [zoneCenters[3].x + 90, zoneCenters[3].y + 40, zoneCenters[3].z + 120], size: 72 },
  { position: [zoneCenters[4].x - 100, zoneCenters[4].y + 80, zoneCenters[4].z - 110], size: 56 },
  { position: [zoneCenters[5].x + 140, zoneCenters[5].y - 30, zoneCenters[5].z + 90], size: 66 },
];
const fractals = new Fractals(worldGroup, fractalSpots);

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

sun.onFlare = () => audio.flareRumble();

// ---------------------------------------------------------------- modes
let started = false;

function enterFlight() {
  flight.setMode('flight');
  hud.show();
  menu.hide();
  // the music wakes the moment the traveler appears in the world
  audio.startWorld();
  quest.begin();
}

flight.onEnter = enterFlight;

menu.onEnter = () => {
  started = true;
  enterFlight();
};

menu.onFlyTo = (id) => {
  const item = manager.all.find(x => x.data.id === id);
  if (!item) return;
  started = true;
  hud.show();
  menu.hide();
  audio.startWorld();
  quest.begin();
  const pose = fitPose(item);
  const dist = camera.position.distanceTo(item.obj.position);
  const dur = Math.min(5, Math.max(2.4, dist / 60));
  flight.setMode('autopilot');
  flight.syncFromCamera();
  flight.autopilotTo(pose, dur, () => {
    inspector.open(item, true);
    flight.setMode('inspect');
    audio.chime('open');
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

// E key: inspect / leave
flight.onInteract = () => {
  if (flight.mode === 'flight') {
    const item = manager.current;
    if (item) {
      inspector.open(item);
      flight.setMode('inspect');
      audio.chime('open');
      quest.onInspect(item);
    }
  } else if (flight.mode === 'inspect') {
    inspector.close();
    audio.chime('close');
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
  } else if (flight.mode === 'tour') {
    flight.stopTour();
  } else if (flight.mode === 'flight') {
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

// M — music, N — sound (keyboard shortcuts)
flight.onToggleSound = () => {
  const on = audio.toggleMusic();
  menu.setMusicLabel(on);
};

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyN') {
    const on = audio.toggleSfx();
    menu.setSoundLabel(on);
  }
});

// volume button (bottom bar) — one press: album louder / quieter / mute
const VOL_LEVELS = [1, 0.6, 0.3, 0];
let volIdx = parseInt(localStorage.getItem('ibonarium-vol-level') ?? '0', 10);
if (!(volIdx >= 0 && volIdx < VOL_LEVELS.length)) volIdx = 0;
function applyVolumeLevel() {
  const v = VOL_LEVELS[volIdx];
  audio.setMusicVolume(0.7 * v);
  if (v > 0 && !audio.musicOn) menu.setMusicLabel(audio.toggleMusic());
  localStorage.setItem('ibonarium-vol-level', String(volIdx));
  const bars = document.getElementById('vol-bars');
  const icon = document.getElementById('vol-icon');
  const lit = [4, 3, 2, 0][volIdx];
  if (bars) [...bars.children].forEach((b, i) => b.classList.toggle('lit', i < lit));
  if (icon) icon.innerHTML = v === 0 ? '&#128263;' : '&#128266;';
}
const volBtn = document.getElementById('vol-btn');
if (volBtn) {
  volBtn.addEventListener('click', () => {
    volIdx = (volIdx + 1) % VOL_LEVELS.length;
    applyVolumeLevel();
    hud.toast(VOL_LEVELS[volIdx] === 0 ? 'ALBUM SILENT' : `ALBUM VOLUME — ${Math.round(VOL_LEVELS[volIdx] * 100)}%`, 1500);
  });
  applyVolumeLevel();
}

// ---- controls panel (bottom bar) ----
const controlsPanel = document.getElementById('controls-panel');
function toggleControls(show) {
  if (!controlsPanel) return;
  const open = show ?? controlsPanel.classList.contains('hidden');
  controlsPanel.classList.toggle('hidden', !open);
}
const btnControls = document.getElementById('btn-controls');
if (btnControls) btnControls.addEventListener('click', () => toggleControls());
if (controlsPanel) {
  controlsPanel.querySelector('[data-close]').addEventListener('click', () => toggleControls(false));
}

// ---- ambient autopilot: slow drift along the grand route, album plays ----
const tourPts = [
  new THREE.Vector3().fromArray(collection.spawn.position),
  ...collection.zones.map(z => new THREE.Vector3(z.center[0], z.center[1] + 70, z.center[2])),
];
const tourCurve = new THREE.CatmullRomCurve3(tourPts, true, 'catmullrom', 0.5);
const apBtn = document.getElementById('btn-autopilot');
const apLabel = document.getElementById('ap-label');
function setApLabel(on) {
  if (apLabel) apLabel.textContent = on ? 'AUTOPILOT ON' : 'AUTOPILOT';
  if (apBtn) apBtn.classList.toggle('on', on);
}
flight.onTourEnd = () => { setApLabel(false); hud.toast('MANUAL CONTROL', 1600); };
if (apBtn) apBtn.addEventListener('click', () => {
  if (flight.mode === 'tour') {
    flight.stopTour();
  } else if (flight.mode === 'flight') {
    flight.startTour(tourCurve);
    setApLabel(true);
    hud.toast('AUTOPILOT — DRIFTING THROUGH THE UNIVERSE. ANY MOVE RETURNS CONTROL.', 5200);
  }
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
  audio.setZone(zone.id);
  audio.chime('ui');
};

// ---------------------------------------------------------------- quest finale
const gateRift = manager.rifts.find(r => r.data.id === 'rift-galaxy');
quest.onEmpower = () => {
  if (gateRift) gateRift.setEmpowered(true);
};
quest.onJump = (galaxyN) => {
  audio.warpWhoosh();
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
  fractals.update(elapsed, dt);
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
