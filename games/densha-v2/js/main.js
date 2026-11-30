import * as THREE from 'three';
import { createTextures } from './textures.js';
import { TrackSystem } from './track.js';
import { createLocomotive, createTender, createTrainCar } from './cars.js';
import { DioramaWorld } from './diorama.js';
import { CrowdSystem } from './crowd.js';
import { ParticleSystem } from './particles.js';
import { TiltShiftPostProcess } from './postprocess.js';
import { SoundEngine } from './audio.js';

const BASE_CAR_SPACING = 1.6;
const MAX_DPR = 1.75; // Smooth 60fps on iPad Pro 2020 Retina

// ------------------------------------------------------------
// Renderer, Scene, Camera, Lighting
// ------------------------------------------------------------
const container = document.getElementById('app');

const renderer = new THREE.WebGLRenderer({
  antialias: false, // Post-process handles final pass smoothly
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2d2118);

// Telephoto-style FOV (30 deg) gives the authentic miniature tilt-shift macro photography look!
const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.5, 160);

// Warm sunlit miniature diorama lighting (interpolates smoothly Day -> Sunset -> Night!)
const hemiLight = new THREE.HemisphereLight(0xfff5e0, 0x4b5e36, 0.95);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff1d4, 2.35);
sunLight.position.set(16, 22, 13);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 1536;
sunLight.shadow.mapSize.height = 1536;
sunLight.shadow.camera.near = 4;
sunLight.shadow.camera.far = 60;
const d = 17.5;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0006;
sunLight.shadow.normalBias = 0.025;
scene.add(sunLight);

// Soft warm moving PointLight riding with the locomotive headlight (illuminates rails & bridge at night!)
const locoPointLight = new THREE.PointLight(0xffd47a, 0, 9.5, 1.6);
scene.add(locoPointLight);

// Cozy warm village ambiance light (glows over Station & Bakery at dusk/night)
const villagePointLight = new THREE.PointLight(0xffbe66, 0, 16, 1.5);
villagePointLight.position.set(-0.5, 3.2, -1.8);
scene.add(villagePointLight);

// Secondary warm glow over pond & crossing during Night / Festival
const pondPointLight = new THREE.PointLight(0xffa955, 0, 15, 1.5);
pondPointLight.position.set(-1.5, 2.6, 5.2);
scene.add(pondPointLight);

// ------------------------------------------------------------
// Build World Systems
// ------------------------------------------------------------
const textures = createTextures();
const trackSystem = new TrackSystem(scene, textures);
const diorama = new DioramaWorld(scene, textures);
const crowd = new CrowdSystem(scene, textures);
const particles = new ParticleSystem(scene, textures);
const postProcess = new TiltShiftPostProcess(renderer);
const audio = new SoundEngine();

function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  postProcess.setSize(w * dpr, h * dpr);
}
window.addEventListener('resize', onResize);
onResize();

// ------------------------------------------------------------
// Train Assembly (Starts with 3 cars: Locomotive + Tender + Blue Coach!)
// ------------------------------------------------------------
const trainGroup = new THREE.Group();
scene.add(trainGroup);

const cars = [];
const carPositions = [];

function addInitialTrain() {
  const loco = createLocomotive(textures.glow, textures.beam);
  trainGroup.add(loco.root);
  cars.push(loco);
  carPositions.push(new THREE.Vector3());

  const tender = createTender();
  trainGroup.add(tender.root);
  cars.push(tender);
  carPositions.push(new THREE.Vector3());

  const coach = createTrainCar(0, textures.glow);
  coach.spawnAnim = 1;
  trainGroup.add(coach.root);
  cars.push(coach);
  carPositions.push(new THREE.Vector3());
}
addInitialTrain();

// ------------------------------------------------------------
// 4-Axis Branching State & Milestones
// ------------------------------------------------------------
const STATION_LONG_PRESS_SEC = 1.5;

const state = {
  headDist: Math.max(1.0, trackSystem.stationDistA - 2.2),
  speed: 3.1,
  targetSpeed: 3.1,
  carSpacing: BASE_CAR_SPACING,
  wheelAngle: 0,
  chugAccum: 0,
  steamTimer: 0,
  chimneyTimer: 0,
  petalTimer: 0,
  expandTipTimer: 0,
  expandBoostTimer: 0,

  // Axis 2: Tap tempo (decays smoothly over time)
  tapTempo: 0, // 0 = slow/relaxed, 1 = rapid energetic tapping
  lastTapTime: -10,

  // Station stop behavior when cruising slowly
  atStation: false,
  stationPauseTimer: 0,
  stationStopCooldown: 0,

  // Celebration Lap (triggered by Station Long-Press >= 1.5s then release!)
  celebrating: false,
  celebrateDistLeft: 0,
  celebrateTotalDist: 0,
  celebrateSparkTimer: 0,
  celebrateConfettiTimer: 0,
  celebrateMidWhistleDone: false,

  // Smooth atmosphere factors (Axis 4: Day -> Sunset -> Night Express -> Festival)
  duskFactor: 0,
  nightFactor: 0,
  targetDusk: 0,
  targetNight: 0,

  // Tracked reached milestones
  milestonesReached: new Set(),

  // Subtle camera bump on coupling
  coupleShake: 0,
};

function computeTargetCarSpacing() {
  const count = cars.length;
  const effectiveLen = trackSystem.getEffectiveLength(state.headDist);
  // Up to 50 cars on expanded loop (~78 units): smoothly expands from starter oval spacing to grand loop spacing!
  const maxTrainSpan = effectiveLen * 0.935;
  return Math.min(BASE_CAR_SPACING, maxTrainSpan / Math.max(1, count));
}

function checkMilestones() {
  const n = cars.length;
  diorama.applyMilestones(n);
  crowd.applyMilestones(n);

  // Axis 4: Time-of-day targets
  if (n >= 36) {
    state.targetDusk = 0.0;
    state.targetNight = 1.0;
  } else if (n >= 24) {
    state.targetDusk = 1.0;
    state.targetNight = 0.0;
  } else {
    state.targetDusk = 0.0;
    state.targetNight = 0.0;
  }

  // Trigger celebratory milestone reactions (strictly once per milestone)
  const triggers = [
    { at: 8, pos: new THREE.Vector3(-1.35, 1.6, -3.5), color: 0xffe46b },
    { at: 16, pos: new THREE.Vector3(2.3, 1.4, 0.5), color: 0xffa654 },
    { at: 24, pos: new THREE.Vector3(-3.6, 1.1, -1.62), color: 0x6ce5ff },
    { at: 28, pos: new THREE.Vector3(7.25, 1.6, -4.35), color: 0xd8a8ff },
    { at: 36, pos: new THREE.Vector3(5.85, 3.2, 4.95), color: 0xffcf66 },
    { at: 50, pos: new THREE.Vector3(-1.35, 2.2, -2.5), color: 0xff6b8b },
  ];

  for (const tr of triggers) {
    if (n >= tr.at && !state.milestonesReached.has(tr.at)) {
      state.milestonesReached.add(tr.at);
      audio.playMilestoneFanfare(tr.at);
      particles.spawnSparkleBurst(tr.pos, 22, tr.color);

      if (tr.at === 24) {
        // Begin progressive 3.6s river-crossing track extension & seamless turnout onto Loop B!
        state.atStation = false;
        state.expandBoostTimer = 5.5;
        trackSystem.triggerExpansion(state.headDist);
        audio.playWhistle('celebrate');
      } else if (tr.at === 28) {
        particles.spawnSparkleBurst(new THREE.Vector3(1.1, 1.6, 5.45), 16, 0x8ce8c4);
      } else if (tr.at === 36) {
        // Celebrate the newly built Grand Clock Tower & Village Schoolhouse!
        particles.spawnSparkleBurst(new THREE.Vector3(1.2, 2.2, -5.5), 22, 0xffe46b);
        particles.spawnConfettiBurst(new THREE.Vector3(5.85, 3.4, 4.95), 36, 2.6, 4.2);
        particles.spawnConfettiBurst(new THREE.Vector3(1.2, 2.3, -5.5), 28, 2.4, 4.0);
        audio.playWhistle('peppy');
      } else if (tr.at === 50) {
        // Grand 50-car Festival celebration: lanterns, bunting flags & town-wide confetti!
        particles.spawnSparkleBurst(new THREE.Vector3(2.3, 1.8, 0.6), 18, 0xffe46b);
        particles.spawnSparkleBurst(new THREE.Vector3(-3.0, 1.8, 3.0), 18, 0xff758f);
        particles.spawnSparkleBurst(new THREE.Vector3(5.85, 3.2, 4.95), 20, 0xffbe3b);
        particles.spawnTownConfettiCelebration();
        audio.playWhistle('celebrate');
      }
    }
  }
}

function coupleNewCar() {
  audio.unlock();
  const newCarIdx = cars.length - 2; // 0-based index for recipes after loco & tender
  const car = createTrainCar(newCarIdx, textures.glow);
  trainGroup.add(car.root);
  cars.push(car);
  carPositions.push(new THREE.Vector3());

  // Update Axis 2: Tap Tempo!
  const nowSec = performance.now() * 0.001;
  const gap = nowSec - state.lastTapTime;
  state.lastTapTime = nowSec;
  if (gap < 0.75) {
    state.tapTempo = Math.min(1, state.tapTempo + 0.34);
  } else if (gap < 1.6) {
    state.tapTempo = Math.min(1, state.tapTempo + 0.16);
  } else {
    state.tapTempo = Math.max(0.08, state.tapTempo * 0.65);
  }

  // Wake train immediately if paused at station
  if (state.atStation) {
    state.atStation = false;
    state.stationStopCooldown = 5.0;
    crowd.triggerDepartureSignal();
  }

  // Position new car immediately at tail so coupling sparks appear at the exact coupler!
  const spacing = Math.min(state.carSpacing, computeTargetCarSpacing());
  state.carSpacing = spacing;
  const tailDist = state.headDist - (cars.length - 1) * spacing;
  const p = new THREE.Vector3();
  const t = new THREE.Vector3();
  trackSystem.sampleAtDistance(tailDist, p, t);
  car.root.position.copy(p);
  car.root.lookAt(p.x + t.x, p.y + t.y, p.z + t.z);
  carPositions[cars.length - 1].copy(p);

  // Satisfying feedback: sparks + white puff + subtle jolt + ascending chime + "ガシャン!"
  const sparkPos = p.clone().add(new THREE.Vector3(0, 0.45, 0));
  particles.spawnSparkleBurst(sparkPos, 11, 0xffe570);
  particles.spawnSteam(sparkPos, 0.75, 0xfff8ec, 0.9);
  state.coupleShake = 0.16;

  audio.playCouple(cars.length, car.type);
  if (state.tapTempo > 0.65 && cars.length % 3 === 0) {
    audio.playWhistle('peppy');
  }

  checkMilestones();
}

function startCelebrationLap() {
  audio.unlock();
  state.atStation = false;
  state.stationStopCooldown = 8.0;
  state.celebrating = true;
  state.speed = Math.max(state.speed, 6.2); // Crisp immediate surge out of the station!
  const lapLen = trackSystem.getActiveLength();
  state.celebrateTotalDist = lapLen;
  state.celebrateDistLeft = lapLen;
  state.celebrateSparkTimer = 0;
  state.celebrateConfettiTimer = 0;
  state.celebrateMidWhistleDone = false;

  crowd.triggerDepartureSignal();
  diorama.triggerStationPulse();
  audio.playWhistle('celebrate');
  audio.playDepartureBell();

  // Unmistakable celebratory confetti burst over the station & entire town + big steam puff!
  particles.spawnTownConfettiCelebration();
  particles.spawnSparkleBurst(new THREE.Vector3(-1.35, 1.8, -2.9), 30, 0xffe46b);
  particles.spawnSteam(carPositions[0].clone().add(new THREE.Vector3(0, 0.9, 0)), 1.35, 0xfff2c2, 1.25);
}

// ------------------------------------------------------------
// Camera Controller (Isometric Tilt-Shift Orbit, Pan, Zoom + Auto Pull-Back)
// ------------------------------------------------------------
const camState = {
  azimuth: 0.36,       // Iconic diagonal 3/4 tabletop angle matching concept-densha-v2.webp!
  targetAzimuth: 0.36,
  polar: 0.93,         // ~53 deg from vertical -> cozy isometric tabletop view
  targetPolar: 0.93,
  radius: 30.5,
  targetRadius: 30.5,
  panX: 0.0,
  panZ: 0.25,
  targetPanX: 0.0,
  targetPanZ: 0.25,
  userZoomOffset: 0,
};

function updateCamera(dt) {
  // Smoothly pull back camera as train grows and layout expands so the whole diorama breathes!
  const growthPull = Math.min(1, (cars.length - 3) / 26) * 5.8 + (trackSystem.expanded ? 3.2 : 0);
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const portraitBoost = aspect < 1.15 ? (1.15 - aspect) * 14 : 0;
  const autoRadius = 29.0 + growthPull + portraitBoost;
  camState.targetRadius = THREE.MathUtils.clamp(autoRadius + camState.userZoomOffset, 18, 48);

  const damp = 1 - Math.exp(-dt * 6.5);
  camState.azimuth += (camState.targetAzimuth - camState.azimuth) * damp;
  camState.polar += (camState.targetPolar - camState.polar) * damp;
  camState.radius += (camState.targetRadius - camState.radius) * damp;
  camState.panX += (camState.targetPanX - camState.panX) * damp;
  camState.panZ += (camState.targetPanZ - camState.panZ) * damp;

  // Subtle coupling impact vibration
  state.coupleShake = Math.max(0, state.coupleShake - dt * 1.4);
  const shakeY = Math.sin(performance.now() * 0.07) * state.coupleShake * 0.12;

  const sinP = Math.sin(camState.polar);
  const cosP = Math.cos(camState.polar);
  const x = camState.panX + camState.radius * sinP * Math.sin(camState.azimuth);
  const y = camState.radius * cosP + shakeY;
  const z = camState.panZ + camState.radius * sinP * Math.cos(camState.azimuth);

  camera.position.set(x, Math.max(6.5, y), z);
  camera.lookAt(camState.panX, 0.35, camState.panZ);
}

// ------------------------------------------------------------
// Pointer / Touch Input Grammar
// 1. Tap -> Couple 1 new car
// 2. Drag -> Orbit & Pan diorama smoothly
// 3. Long-press on Station -> Departure Bell + Celebration Lap!
// 4. Two-finger pinch / mouse wheel -> Zoom
// ------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const ndcPointer = new THREE.Vector2();
const activePointers = new Map();

let primaryId = null;
let downX = 0;
let downY = 0;
let lastX = 0;
let lastY = 0;
let isDragging = false;
let holdingStation = false;
let stationHoldStart = 0;
let stationHoldElapsed = 0;
let stationChargeReady = false;
let pinchStartDist = 0;
let pinchStartZoom = 0;

function hitTestStation(clientX, clientY) {
  ndcPointer.x = (clientX / window.innerWidth) * 2 - 1;
  ndcPointer.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(ndcPointer, camera);
  const hits = raycaster.intersectObjects(diorama.stationHitObjects, true);
  return hits.length > 0;
}

const dom = renderer.domElement;

dom.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  dom.setPointerCapture(e.pointerId);
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (activePointers.size === 1) {
    primaryId = e.pointerId;
    downX = lastX = e.clientX;
    downY = lastY = e.clientY;
    isDragging = false;
    holdingStation = hitTestStation(e.clientX, e.clientY);
    stationHoldStart = performance.now() * 0.001;
    stationHoldElapsed = 0;
    stationChargeReady = false;
  } else if (activePointers.size === 2) {
    // Begin two-finger pinch zoom
    holdingStation = false;
    stationChargeReady = false;
    isDragging = true;
    const pts = Array.from(activePointers.values());
    pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    pinchStartZoom = camState.userZoomOffset;
  }
});

dom.addEventListener('pointermove', (e) => {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (activePointers.size === 2) {
    const pts = Array.from(activePointers.values());
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    if (pinchStartDist > 10) {
      const delta = (pinchStartDist - dist) * 0.04;
      camState.userZoomOffset = THREE.MathUtils.clamp(pinchStartZoom + delta, -10, 12);
    }
    return;
  }

  if (e.pointerId !== primaryId) return;
  const totalMove = Math.hypot(e.clientX - downX, e.clientY - downY);
  const dragThreshold = holdingStation ? 22 : 11;
  if (totalMove > dragThreshold) {
    isDragging = true;
    holdingStation = false;
    stationChargeReady = false;
  }

  if (isDragging) {
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    camState.targetAzimuth -= dx * 0.0065;
    camState.targetPolar = THREE.MathUtils.clamp(camState.targetPolar - dy * 0.0038, 0.58, 1.12);

    // Subtle intuitive pan along camera plane when dragging vertically/horizontally
    const panScale = 0.014;
    const cosA = Math.cos(camState.azimuth);
    const sinA = Math.sin(camState.azimuth);
    camState.targetPanX = THREE.MathUtils.clamp(
      camState.targetPanX - (dx * cosA + dy * sinA) * panScale * 0.45,
      -5.5,
      5.5
    );
    camState.targetPanZ = THREE.MathUtils.clamp(
      camState.targetPanZ - (-dx * sinA + dy * cosA) * panScale * 0.45,
      -4.5,
      4.5
    );
  }
  lastX = e.clientX;
  lastY = e.clientY;
});

function handlePointerEnd(e, isCancel = false) {
  activePointers.delete(e.pointerId);
  if (e.pointerId === primaryId) {
    const heldSec = performance.now() * 0.001 - stationHoldStart;
    if (!isCancel && !isDragging) {
      if (holdingStation && (stationChargeReady || heldSec >= STATION_LONG_PRESS_SEC)) {
        // Released after holding Station for >= 1.5s -> unmistakable Departure Celebration!
        startCelebrationLap();
      } else if (heldSec < 0.65) {
        // Crisp tap anywhere (even a short tap on the station!) couples 1 new car!
        coupleNewCar();
      }
    }
    primaryId = null;
    holdingStation = false;
    stationHoldElapsed = 0;
    stationChargeReady = false;
    isDragging = false;
  }
}

dom.addEventListener('pointerup', (e) => handlePointerEnd(e, false));
dom.addEventListener('pointercancel', (e) => handlePointerEnd(e, true));

dom.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    camState.userZoomOffset = THREE.MathUtils.clamp(
      camState.userZoomOffset + e.deltaY * 0.012,
      -10,
      12
    );
  },
  { passive: false }
);

// ------------------------------------------------------------
// Atmosphere Interpolation (Distinct Day -> Golden Sunset -> Starry Night)
// ------------------------------------------------------------
const DAY_BG = new THREE.Color(0x564331);
const DUSK_BG = new THREE.Color(0x47282c);
const NIGHT_BG = new THREE.Color(0x0d1528);

const DAY_SUN = new THREE.Color(0xfff7e6);
const DUSK_SUN = new THREE.Color(0xff9a56);
const NIGHT_SUN = new THREE.Color(0x88b0f0);

const DAY_HEMI_SKY = new THREE.Color(0xf4f8ff);
const DUSK_HEMI_SKY = new THREE.Color(0xffbd90);
const NIGHT_HEMI_SKY = new THREE.Color(0x2a4478);

const DAY_HEMI_GND = new THREE.Color(0x5d7244);
const DUSK_HEMI_GND = new THREE.Color(0x523a2e);
const NIGHT_HEMI_GND = new THREE.Color(0x182136);

const tmpColor = new THREE.Color();

function updateAtmosphere(dt) {
  const blendSpeed = dt * 0.85;
  state.duskFactor += (state.targetDusk - state.duskFactor) * Math.min(1, blendSpeed);
  state.nightFactor += (state.targetNight - state.nightFactor) * Math.min(1, blendSpeed);

  const dF = state.duskFactor;
  const nF = state.nightFactor;

  // Scene background
  tmpColor.copy(DAY_BG).lerp(DUSK_BG, dF).lerp(NIGHT_BG, nF);
  scene.background.copy(tmpColor);

  // Key sunlight -> low amber sunset -> silvery blue moonlight
  sunLight.color.copy(DAY_SUN).lerp(DUSK_SUN, dF).lerp(NIGHT_SUN, nF);
  sunLight.intensity = 2.35 * (1 - dF * 0.15 - nF * 0.68);
  sunLight.position.set(
    16 - dF * 6 - nF * 8,
    22 - dF * 9 - nF * 4,
    13 + dF * 5 - nF * 6
  );

  hemiLight.color.copy(DAY_HEMI_SKY).lerp(DUSK_HEMI_SKY, dF).lerp(NIGHT_HEMI_SKY, nF);
  hemiLight.groundColor.copy(DAY_HEMI_GND).lerp(DUSK_HEMI_GND, dF).lerp(NIGHT_HEMI_GND, nF);
  hemiLight.intensity = 0.95 * (1 - dF * 0.15 - nF * 0.52);

  // Warm village & headlight point lights awaken strongly at dusk & night!
  const glow = Math.min(1, dF * 0.45 + nF * 1.0);
  villagePointLight.intensity = glow * 4.8 + (cars.length >= 50 ? 2.2 : 0);
  pondPointLight.intensity = glow * 3.2 + (cars.length >= 50 ? 2.0 : 0);
  locoPointLight.intensity = glow * 4.4;

  // Update diorama windows, streetlamps, water, and car headlights
  diorama.setLightingAtmosphere(dF, nF);
  crowd.setNightLevel(nF, dF);

  // Update ALL train car windows & locomotive headlight beam!
  const winEmissive = 0.08 + glow * 2.35;
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i];
    for (let w = 0; w < c.windows.length; w++) {
      c.windows[w].emissiveIntensity = winEmissive;
    }
    if (c.headlight) {
      c.headlight.lampLensMat.emissiveIntensity = 0.7 + glow * 2.8;
      c.headlight.beamMat.opacity = glow * 0.24;
      c.headlight.lampSpriteMat.opacity = 0.2 + glow * 0.78;
    }
  }
}

// ------------------------------------------------------------
// Main Animation Loop (60fps target)
// ------------------------------------------------------------
const samplePos = new THREE.Vector3();
const sampleTan = new THREE.Vector3();
const chimneyWorld = new THREE.Vector3();
const expandTipPos = new THREE.Vector3();
let prevTime = performance.now() * 0.001;

function animate() {
  requestAnimationFrame(animate);

  const now = performance.now() * 0.001;
  const dt = Math.min(0.05, Math.max(0.001, now - prevTime));
  prevTime = now;

  // 1. Station long-press charge logic (real wall-clock >= 1.5s hold, launch celebration on release!)
  if (holdingStation && !isDragging) {
    stationHoldElapsed = now - stationHoldStart;
    const charge = Math.min(1, stationHoldElapsed / STATION_LONG_PRESS_SEC);
    if (stationHoldElapsed >= STATION_LONG_PRESS_SEC && !stationChargeReady) {
      stationChargeReady = true;
      particles.spawnSparkleBurst(new THREE.Vector3(-1.35, 1.6, -2.9), 18, 0xffbe3b);
      audio.playDepartureBell();
    }
    diorama.setStationChargeRing(charge, now, stationChargeReady);
  } else {
    diorama.setStationChargeRing(0, now, false);
  }

  // 2. Axis 2: Tap Tempo decay & Train Speed Physics
  state.tapTempo = Math.max(0, state.tapTempo - dt * 0.14);
  if (state.stationStopCooldown > 0) state.stationStopCooldown -= dt;
  if (state.expandBoostTimer > 0) state.expandBoostTimer -= dt;

  // Check if locomotive is passing right in front of the Station (for polite slow-tempo stop)
  const locoDistToStation = carPositions[0].distanceTo(trackSystem.stationPos);
  const isSlowCruise = state.tapTempo < 0.28 && !state.celebrating && state.expandBoostTimer <= 0;

  if (state.atStation) {
    state.stationPauseTimer -= dt;
    state.targetSpeed = 0;
    if (state.stationPauseTimer <= 0) {
      state.atStation = false;
      state.stationStopCooldown = 11.0;
      crowd.triggerDepartureSignal();
      audio.playWhistle('mellow');
    }
  } else if (isSlowCruise && state.stationStopCooldown <= 0 && locoDistToStation < 0.65) {
    // Gently pull into the station and pause so everyone can wave!
    state.atStation = true;
    state.stationPauseTimer = 2.6;
    crowd.triggerDepartureSignal();
  } else if (state.celebrating) {
    // Unmistakably fast joyful celebration lap (~2.5x - 3.5x normal cruise speed!)
    state.targetSpeed = Math.max(9.8, (2.65 + state.tapTempo * 2.75) * 2.4);
  } else if (state.expandBoostTimer > 0) {
    // Brisk eager cruise while entering the newly built river-crossing expansion
    state.targetSpeed = Math.max(4.9, 2.65 + state.tapTempo * 2.75);
  } else {
    // Smooth speed curve from gentle miniature cruise (2.65) to brisk fast-tap express (5.4)
    state.targetSpeed = 2.65 + state.tapTempo * 2.75;
  }

  const speedLerp = state.celebrating ? 7.2 : 3.5;
  state.speed += (state.targetSpeed - state.speed) * Math.min(1, dt * speedLerp);

  const stepDist = state.speed * dt;
  state.headDist += stepDist;
  state.wheelAngle += stepDist * 4.2;

  if (state.celebrating) {
    state.celebrateDistLeft -= stepDist;
    state.celebrateSparkTimer += dt;
    state.celebrateConfettiTimer += dt;

    if (state.celebrateSparkTimer > 0.08) {
      state.celebrateSparkTimer = 0;
      particles.spawnSparkleBurst(carPositions[0].clone().add(new THREE.Vector3(0, 0.85, 0)), 4, 0xffe46b);
    }
    if (state.celebrateConfettiTimer > 0.2) {
      state.celebrateConfettiTimer = 0;
      // Shower fresh colorful confetti above the speeding locomotive & station + random town spots!
      particles.spawnConfettiBurst(carPositions[0].clone().add(new THREE.Vector3(0, 1.0, 0)), 9, 2.0, 3.6);
      const rx = -6.5 + Math.random() * 14.0;
      const rz = -5.5 + Math.random() * 12.0;
      particles.spawnConfettiBurst(new THREE.Vector3(rx, 2.2, rz), 10, 2.4, 3.4);
    }
    if (!state.celebrateMidWhistleDone && state.celebrateDistLeft < state.celebrateTotalDist * 0.5) {
      state.celebrateMidWhistleDone = true;
      audio.playWhistle('celebrate');
    }
    if (state.celebrateDistLeft <= 0) {
      state.celebrating = false;
    }
  }

  // Maintain continuous lap queue & smooth spacing for seamless turnout expansion at 24 cars
  const targetSpacing = computeTargetCarSpacing();
  state.carSpacing += (targetSpacing - state.carSpacing) * Math.min(1, dt * 3.2);
  const spacing = state.carSpacing;
  const tailDist = state.headDist - (cars.length - 1) * spacing;
  trackSystem.ensureLapsForHead(state.headDist);
  trackSystem.pruneOldLaps(tailDist);

  // 3. Place & Animate Every Car on the Track!
  const carLengthScale = Math.min(1, spacing / BASE_CAR_SPACING);
  for (let i = 0; i < cars.length; i++) {
    const car = cars[i];
    const dist = state.headDist - i * spacing;
    trackSystem.sampleAtDistance(dist, samplePos, sampleTan);
    carPositions[i].copy(samplePos);

    // Elastic coupling pop-in spring
    if (car.spawnAnim < 1) {
      car.spawnAnim = Math.min(1, car.spawnAnim + dt * 3.4);
    }
    const t = car.spawnAnim;
    const popScale = t >= 1 ? 1 : 1 - Math.pow(2, -10 * t) * Math.cos(t * Math.PI * 2.5);
    const bounceY = t >= 1 ? 0 : Math.sin(t * Math.PI) * 0.25;

    car.root.position.set(samplePos.x, samplePos.y + bounceY, samplePos.z);
    car.root.lookAt(
      samplePos.x + sampleTan.x,
      samplePos.y + sampleTan.y + bounceY,
      samplePos.z + sampleTan.z
    );
    car.root.scale.set(
      popScale * 1.06,
      popScale * 1.06,
      popScale * (0.96 + 0.24 * carLengthScale)
    );

    // Spin wheels
    for (let w = 0; w < car.wheels.length; w++) {
      car.wheels[w].rotation.x = state.wheelAngle;
    }
    // Locomotive side rods orbit cleanly
    if (car.sideRods) {
      const rx = Math.cos(state.wheelAngle) * 0.03;
      const ry = Math.sin(state.wheelAngle) * 0.03;
      for (let r = 0; r < car.sideRods.length; r++) {
        car.sideRods[r].position.y = 0.14 + ry;
        car.sideRods[r].position.z = 0.05 + rx;
      }
    }
    // Carousel & Bell cars live motion
    if (car.spinPart) {
      car.spinPart.rotation.y += dt * (1.2 + state.speed * 0.45);
    }
    if (car.bellPart) {
      car.bellPart.rotation.z = Math.sin(now * 6.5 + i) * Math.min(0.45, state.speed * 0.08);
    }
    // Animal passengers bob & wave cheerfully when passing the station or village!
    if (car.animals && car.animals.length > 0) {
      const nearStation = samplePos.distanceTo(trackSystem.stationPos) < 4.5 || state.celebrating;
      for (let a = 0; a < car.animals.length; a++) {
        const ani = car.animals[a];
        const part = ani.userData.animPart || ani;
        const bob = Math.sin(now * (nearStation ? 10.5 : 4.2) + i + a) * (nearStation ? 0.16 : 0.05);
        part.rotation.z = bob;
      }
    }
  }

  // Position locomotive moving headlight point light slightly ahead of the headlamp
  trackSystem.sampleAtDistance(state.headDist + 1.8, samplePos, sampleTan);
  locoPointLight.position.set(samplePos.x, samplePos.y + 0.9, samplePos.z);

  // 4. Synced Chug-Chug Sound & Fluffy Steam Plumes from Locomotive + Cottage Chimneys
  if (state.speed > 0.3) {
    state.chugAccum += stepDist;
    if (state.chugAccum >= 0.72) {
      state.chugAccum -= 0.72;
      audio.playChug(Math.min(1, state.speed / 6.5));
    }
  }

  state.steamTimer += dt * (0.8 + state.speed * 0.65);
  if (state.steamTimer > 0.22) {
    state.steamTimer = 0;
    const loco = cars[0];
    chimneyWorld.copy(loco.chimneyLocal).applyMatrix4(loco.root.matrixWorld);
    const tint = state.celebrating ? 0xfff0b8 : 0xffffff;
    particles.spawnSteam(chimneyWorld, state.celebrating ? 1.05 : 0.78, tint, 0.72);
  }

  // Cottage chimney curling smoke (continuous temporal trace!)
  state.chimneyTimer += dt;
  if (state.chimneyTimer > 0.55) {
    state.chimneyTimer = 0;
    for (let i = 0; i < diorama.chimneySpots.length; i++) {
      const ch = diorama.chimneySpots[i];
      if (!ch.active) continue;
      if (Math.random() < 0.65) {
        particles.spawnSteam(ch.pos, 0.55, 0xf2eee8, 0.45);
      }
    }
  }

  // Drifting colorful petals from Flower Cars & blossoming trees (land on pond -> ripples -> dissolve!)
  state.petalTimer += dt;
  if (state.petalTimer > 0.28) {
    state.petalTimer = 0;
    // Emit from any flower cars on the train
    for (let i = 0; i < cars.length; i++) {
      if (cars[i].type === 'flower' && Math.random() < 0.55) {
        particles.spawnPetal(carPositions[i].clone().add(new THREE.Vector3(0, 0.72, 0)));
      }
    }
    // Emit ambient falling blossoms above the pond & village trees so world stays alive even idle!
    const bx = -4.5 + Math.random() * 8.0;
    const bz = -3.0 + Math.random() * 9.5;
    particles.spawnPetal(new THREE.Vector3(bx, 2.2 + Math.random() * 0.8, bz));
  }

  // 5. Update World, Track (with progressive extension events!), Crowd, Particles, Lighting, Camera
  const trackEvents = trackSystem.update(dt);
  if (trackSystem.getExpansionTip(expandTipPos)) {
    state.expandTipTimer += dt;
    if (state.expandTipTimer > 0.055) {
      state.expandTipTimer = 0;
      particles.spawnSparkleBurst(expandTipPos.clone().add(new THREE.Vector3(0, 0.3, 0)), 4, 0xffe46b);
      particles.spawnSteam(expandTipPos.clone().add(new THREE.Vector3(0, 0.2, 0)), 0.65, 0xfff8e2, 0.55);
    }
  }
  if (trackEvents.upperBridgeJustBuilt) {
    diorama.activateUpperBridge();
    particles.spawnSparkleBurst(new THREE.Vector3(-8.2, 0.9, -1.78), 18, 0x6ce5ff);
  }
  if (trackEvents.outerCrossingJustBuilt) {
    crowd.activateOuterCrossing();
    audio.playCrossingDing();
    particles.spawnSparkleBurst(new THREE.Vector3(3.55, 1.0, 7.9), 18, 0xffe46b);
  }
  if (trackEvents.stoneBridgeJustBuilt) {
    diorama.activateStoneBridge();
    particles.spawnSparkleBurst(new THREE.Vector3(-3.0, 1.4, 3.05), 26, 0x6ce5ff);
    particles.spawnWaterRipple(-3.0, 4.6, 1.6);
    particles.spawnWaterRipple(-2.2, 5.4, 1.3);
    particles.spawnWaterRipple(-3.8, 5.1, 1.4);
  }
  if (trackEvents.justFinished) {
    particles.spawnSparkleBurst(new THREE.Vector3(2.8, 0.9, 2.95), 20, 0xffe46b);
  }

  diorama.update(dt, now);
  const crowdEvents = crowd.update(
    dt,
    now,
    {
      locoPos: carPositions[0],
      carPositions,
      celebrating: state.celebrating,
      atStation: state.atStation,
    },
    trackSystem
  );
  if (crowdEvents.anyCrossingJustClosed) {
    audio.playCrossingDing();
  }

  particles.update(dt, now, state.nightFactor);
  updateAtmosphere(dt);
  updateCamera(dt);

  // 6. Render through Tilt-Shift + Soft Glow Post-Process Pipeline
  postProcess.render(scene, camera, state.nightFactor);
}

// Expose minimal read/inspection handle (zero visual UI) for verification
window.__DENSHA__ = {
  getCarCount: () => cars.length,
  addCars: (n = 1) => {
    for (let i = 0; i < n; i++) coupleNewCar();
  },
  celebrate: () => startCelebrationLap(),
  setView: (azimuth, polar, radius) => {
    camState.targetAzimuth = camState.azimuth = azimuth;
    camState.targetPolar = camState.polar = polar;
    if (radius !== undefined) {
      camState.userZoomOffset = radius - 30;
    }
  },
  getState: () => ({
    cars: cars.length,
    expanded: trackSystem.expanded,
    expandProgress: trackSystem.expandVisualT,
    dusk: state.duskFactor,
    night: state.nightFactor,
    celebrating: state.celebrating,
    speed: state.speed,
    stationChargeReady,
    upperBridgeActive: diorama.upperBridgePop.active,
    stoneBridgeActive: diorama.stoneBridgePop.active,
    stage36Active: diorama.townMilestones.stage36.every((p) => p.active),
    festivalActive: diorama.festivalPop.active,
  }),
  getStationScreenPos: () => {
    const v = new THREE.Vector3(-1.35, 1.0, -3.2);
    v.project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
    };
  },
};

animate();
