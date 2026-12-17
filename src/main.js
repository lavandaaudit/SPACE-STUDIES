import * as THREE from 'three';
import { CONFIG } from './config.js';
import { ColorZones } from './world/ColorZones.js';
import { Starfield } from './world/Starfield.js';
import { Nebula } from './world/Nebula.js';
import { Environment } from './world/Environment.js';
import { Sun } from './world/Sun.js';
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
const zones = new ColorZones(collection.zones);
const starfield = new Starfield(skyGroup, worldGroup);
const pathPoints = collection.zones.map(z => z.center);
const nebula = new Nebula(worldGroup, collection.zones, pathPoints);
const environment = new Environment(worldGroup, collection);
const sun = new Sun(skyGroup);

const ambient = new THREE.AmbientLight(0xffffff, 1.9);
scene.add(ambient);
const hemi = new THREE.HemisphereLight(0x8899bb, 0x201408, 0.85);
scene.add(hemi);
const camLight = new THREE.PointLight(0xffffff, 260, 240, 2);
scene.add(camLight);

loading.set(0.52, 'HANGING THE PAINTINGS');

// ---------------------------------------------------------------- gallery
const manager = new PaintingManager(scene, collection, renderer);
const inspector = new PaintingInspector(camera, manager);
const flight = new FlightController(camera, renderer.domElement);

// living typography
const livingTexts = collection.messages.map((m, i) =>
  new LivingText(m.text, m.position, { mode: i % 4, width: i === 0 ? 40 : 50 }));
for (const lt of livingTexts) worldGroup.add(lt.points);

loading.set(0.68, 'LISTENING TO THE SUN');

// ---------------------------------------------------------------- interfaces
const hud = new HUD();
const audio = new AudioManager();
const menu = new Menu(collection);
const intro = new Intro();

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
  audio.chime('ui');
}

flight.onEnter = enterFlight;

menu.onEnter = () => {
  started = true;
  enterFlight();
};

menu.onSound = () => {
  const on = audio.toggle();
  menu.setSoundLabel(on);
};

menu.onFlyTo = (id) => {
  const item = manager.all.find(x => x.data.id === id);
  if (!item) return;
  started = true;
  hud.show();
  menu.hide();
  const pose = fitPose(item);
  const dist = camera.position.distanceTo(item.obj.position);
  const dur = Math.min(5, Math.max(2.4, dist / 60));
  flight.setMode('autopilot');
  flight.syncFromCamera();
  flight.autopilotTo(pose, dur, () => {
    inspector.open(item, true);
    flight.setMode('inspect');
  });
};

function fitPose(item) {
  const fov = THREE.MathUtils.degToRad(camera.fov);
  const d = item.data;
  const w = d.scale ? d.scale[0] : 40;
  const h = d.scale ? d.scale[1] : 24;
  const dh = (h / 2) / Math.tan(fov / 2) * 1.42;
  const dw = (w / 2) / (Math.tan(fov / 2) * camera.aspect) * 1.38;
  const dist = Math.max(3.6, Math.min(70, Math.max(dh, dw)));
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
    }
  } else if (flight.mode === 'inspect') {
    inspector.close();
    audio.chime('close');
  }
};

flight.onEscape = () => {
  if (flight.mode === 'inspect') {
    inspector.close();
  } else if (flight.mode === 'autopilot') {
    flight.cancelAutopilot();
    flight.setMode('flight');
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

flight.onToggleSound = () => {
  const on = audio.toggle();
  menu.setSoundLabel(on);
};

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

// ---------------------------------------------------------------- intro
loading.set(0.9, 'ALIGNING CONSTELLATIONS');
loading.finish();

intro.play(() => {
  flight.setMode('menu');
  menu.show();
  hud.hide();
  setTimeout(() => hud.toast('FLY TO THE FIRST WORLD — THE SUN WILL FOLLOW YOU FROM AFAR', 5200), 900);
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
  environment.update(elapsed, dt, palette);
  sun.update(dt, elapsed, camera.position);

  manager.setTime(elapsed);
  manager.inspected = inspector.active ? inspector.item : null;
  manager.update(camera, dt, palette);

  for (const lt of livingTexts) lt.update(dt, elapsed, camera);

  inspector.update(dt);

  // HUD throttled updates
  hudTimer -= dt;
  if (hudTimer <= 0) {
    hudTimer = 0.2;
    hud.setSpeed(flight.speedMult, CONFIG.flight.baseSpeed);
    hud.setAccent('#' + palette.accent.getHexString());
    const cur = manager.current;
    hud.setCrosshair(!!cur);
    if (flight.mode === 'flight') {
      hud.setPrompt(cur ? cur.data.title : null, cur && cur.kind === 'rift' ? 'ENTER THE RIFT' : 'INSPECT');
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
