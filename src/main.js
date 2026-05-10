import * as THREE from "https://unpkg.com/three@0.164.1/build/three.module.js";

const CHAPTER_DURATION = 45;
const CHAPTER_ONE_SPEED_RAMP = 0.54;
const MID_DIFFICULTY_START = 20;
const LATE_DIFFICULTY_START = 38;
const EXTREME_DIFFICULTY_START = 60;
const CHAOS_DIFFICULTY_START = 70;
const LANES = [-4.2, 0, 4.2];
const ROAD_WIDTH = 15;
const WORLD_LENGTH = 220;
const SAFE_SPAWN_GAP = 16;

const chapters = [
  {
    id: 0,
    driver: "은지원",
    title: "1. 은지원",
    face: "./assets/faces/chapter1.png",
    sticker: "./assets/stickers/chapter1.png",
    rule: "브레이크 고장: 멈추지 않는 8톤 트럭",
    tab: "브레이크가 듣지 않는 질주",
    type: "noBrake",
  },
  {
    id: 1,
    driver: "다이나믹 듀오",
    title: "2. 다이나믹 듀오",
    face: "./assets/faces/chapter2.png",
    sticker: "./assets/stickers/chapter2.png",
    rule: "핸들 고장: 과민 반응, 자동 쏠림, 좌우 반전",
    tab: "핸들이 날뛰는 코인런",
    type: "badSteer",
  },
];

const canvas = document.querySelector("#game");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91c3dd);
scene.fog = new THREE.Fog(0x91c3dd, 45, 165);

const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 500);
const textureLoader = new THREE.TextureLoader();

const hemi = new THREE.HemisphereLight(0xddeeff, 0x556044, 1.9);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xffffff, 2.5);
sun.position.set(-18, 32, 14);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);

const state = {
  chapter: 0,
  unlocked: 0,
  running: false,
  crashed: false,
  totalCoins: 0,
  runCoins: 0,
  survived: 0,
  distance: 0,
  speed: 22,
  steer: 0,
  steerVelocity: 0,
  truckX: 0,
  traffic: [],
  coins: [],
  scenery: [],
  roadDashes: [],
  nextTrafficZ: -42,
  nextCoinZ: -25,
  interruptTimer: 0,
  interruptMode: null,
  interruptLeft: 0,
  chaosBias: 0,
  chaosBiasTimer: 0,
  invertSteeringLeft: 0,
  nextInvertTimer: 0,
};

const keys = new Set();
const touchControls = {
  left: false,
  right: false,
  gas: false,
  brake: false,
};
const clock = new THREE.Clock();

const el = {
  chapterName: document.querySelector("#chapter-name"),
  score: document.querySelector("#score"),
  timer: document.querySelector("#timer"),
  speed: document.querySelector("#speed"),
  rule: document.querySelector("#chapter-rule"),
  face: document.querySelector("#driver-face"),
  faceFallback: document.querySelector("#face-fallback"),
  menu: document.querySelector("#menu"),
  tabs: document.querySelector("#chapter-tabs"),
  start: document.querySelector("#start-button"),
  gameOver: document.querySelector("#game-over"),
  resultTitle: document.querySelector("#result-title"),
  resultScoreLabel: document.querySelector("#result-score-label"),
  resultScore: document.querySelector("#result-score"),
  resultTime: document.querySelector("#result-time"),
  resultTotal: document.querySelector("#result-total"),
  resultCopy: document.querySelector("#result-copy"),
  retry: document.querySelector("#retry-button"),
  touchButtons: document.querySelectorAll("[data-control]"),
};

const materials = {
  road: new THREE.MeshStandardMaterial({ color: 0x343943, roughness: 0.95 }),
  shoulder: new THREE.MeshStandardMaterial({ color: 0x526b43, roughness: 1 }),
  lane: new THREE.MeshStandardMaterial({ color: 0xf2f0dd, roughness: 0.8 }),
  truckBlue: new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.86 }),
  truckDark: new THREE.MeshStandardMaterial({ color: 0x222733, roughness: 0.9 }),
  truckSilver: new THREE.MeshStandardMaterial({ color: 0xc7ccd4, roughness: 0.68 }),
  coin: new THREE.MeshStandardMaterial({ color: 0xf5c84b, metalness: 0.45, roughness: 0.38 }),
  redCoin: new THREE.MeshStandardMaterial({ color: 0xff3b30, metalness: 0.48, roughness: 0.34 }),
  red: new THREE.MeshStandardMaterial({ color: 0xd94b44, roughness: 0.75 }),
  teal: new THREE.MeshStandardMaterial({ color: 0x2da7a3, roughness: 0.75 }),
  cream: new THREE.MeshStandardMaterial({ color: 0xf0d6a3, roughness: 0.85 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x76543a, roughness: 1 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x3f8f58, roughness: 1 }),
};

const road = new THREE.Group();
scene.add(road);
buildRoad();

const truck = buildTruck();
scene.add(truck);
const truckSticker = truck.getObjectByName("truck-sticker");

function buildRoad() {
  const roadGeo = new THREE.BoxGeometry(ROAD_WIDTH, 0.18, WORLD_LENGTH);
  const roadMesh = new THREE.Mesh(roadGeo, materials.road);
  roadMesh.receiveShadow = true;
  roadMesh.position.y = -0.1;
  road.add(roadMesh);

  const shoulderGeo = new THREE.BoxGeometry(34, 0.12, WORLD_LENGTH);
  const shoulder = new THREE.Mesh(shoulderGeo, materials.shoulder);
  shoulder.position.y = -0.18;
  shoulder.receiveShadow = true;
  road.add(shoulder);

  for (const x of [-2.1, 2.1]) {
    for (let z = -WORLD_LENGTH / 2; z < WORLD_LENGTH / 2; z += 10) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 4), materials.lane);
      dash.position.set(x, 0.03, z);
      road.add(dash);
      state.roadDashes.push(dash);
    }
  }
}

function buildTruck() {
  const group = new THREE.Group();
  group.position.set(0, 0.42, 10);

  const trailer = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.25, 5.8), materials.truckBlue);
  trailer.position.set(0, 1.35, 0.7);
  trailer.castShadow = true;
  group.add(trailer);

  const sticker = new THREE.Mesh(
    new THREE.PlaneGeometry(2.45, 3.9),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
    }),
  );
  sticker.name = "truck-sticker";
  sticker.position.set(0, 2.49, 0.85);
  sticker.rotation.x = -Math.PI / 2;
  group.add(sticker);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.05, 2.1, 2.3), materials.truckSilver);
  cabin.position.set(0, 1.25, -3.4);
  cabin.castShadow = true;
  group.add(cabin);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.75, 0.12), materials.truckDark);
  windshield.position.set(0, 1.68, -4.58);
  group.add(windshield);

  for (const x of [-1.55, 1.55]) {
    for (const z of [-3.75, -1.4, 2.8]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.42, 8), materials.truckDark);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.36, z);
      wheel.castShadow = true;
      group.add(wheel);
    }
  }

  return group;
}

function makeCar(z, lane) {
  const group = new THREE.Group();
  const color = Math.random() > 0.5 ? materials.red : materials.teal;
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.15, 3.8), color);
  body.position.y = 0.72;
  body.castShadow = true;
  group.add(body);

  const top = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.8, 1.7), materials.cream);
  top.position.set(0, 1.5, -0.25);
  top.castShadow = true;
  group.add(top);

  for (const x of [-1.15, 1.15]) {
    for (const wz of [-1.25, 1.25]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.28, 8), materials.truckDark);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.32, wz);
      group.add(wheel);
    }
  }

  group.position.set(lane, 0.1, z);
  group.userData = { width: 2.5, depth: 3.9, speed: 5 + Math.random() * 7 };
  scene.add(group);
  state.traffic.push(group);
}

function makeCoin(z, lane) {
  const value = state.chapter === 1 ? 4 : 1;
  const material = value === 4 ? materials.redCoin : materials.coin;
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.18, 12), material);
  coin.rotation.x = Math.PI / 2;
  coin.position.set(lane, 1.0, z);
  coin.castShadow = true;
  coin.userData = { width: 1.1, depth: 1.1, value };
  scene.add(coin);
  state.coins.push(coin);
}

function makeTree(z, side) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.6, 5), materials.trunk);
  trunk.position.y = 0.72;
  const leaves = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.2, 6), materials.leaf);
  leaves.position.y = 2.28;
  trunk.castShadow = true;
  leaves.castShadow = true;
  tree.add(trunk, leaves);
  tree.position.set(side * (10 + Math.random() * 5), 0, z);
  tree.rotation.y = Math.random() * Math.PI;
  scene.add(tree);
  state.scenery.push(tree);
}

function resetRun(chapterId = state.chapter) {
  state.chapter = chapterId;
  state.running = true;
  state.crashed = false;
  state.runCoins = 0;
  state.survived = 0;
  state.distance = 0;
  state.speed = 22;
  state.steer = 0;
  state.steerVelocity = 0;
  state.truckX = 0;
  state.nextTrafficZ = -112;
  state.nextCoinZ = -30;
  state.interruptTimer = 5;
  state.interruptMode = null;
  state.interruptLeft = 0;
  state.chaosBias = 0;
  state.chaosBiasTimer = 0;
  state.invertSteeringLeft = 0;
  state.nextInvertTimer = 2.4;
  truck.position.x = 0;
  truck.rotation.z = 0;
  updateTruckSticker();

  clearObjects(state.traffic);
  clearObjects(state.coins);
  clearObjects(state.scenery);

  for (let i = 0; i < 16; i += 1) makeTree(-10 - i * 12, i % 2 === 0 ? -1 : 1);
  for (let i = 0; i < 8; i += 1) makeCoin(-24 - i * 18, LANES[i % LANES.length]);
  for (let i = 0; i < 5; i += 1) makeCar(-112 - i * 44, pickSafeTrafficLane(-112 - i * 44));

  updateHud();
  document.body.classList.add("game-active");
  el.menu.classList.add("hidden");
  el.gameOver.classList.add("hidden");
}

function clearObjects(list) {
  while (list.length) {
    const obj = list.pop();
    scene.remove(obj);
    obj.traverse?.((child) => {
      if (child.geometry) child.geometry.dispose();
    });
  }
}

function randomLane() {
  return LANES[Math.floor(Math.random() * LANES.length)];
}

function pickSafeTrafficLane(z) {
  const nearby = state.traffic.filter((car) => Math.abs(car.position.z - z) < SAFE_SPAWN_GAP);
  const blocked = new Set(nearby.map((car) => car.position.x));
  const openLanes = LANES.filter((lane) => !blocked.has(lane));

  if (openLanes.length <= 1) return null;

  return openLanes[Math.floor(Math.random() * openLanes.length)];
}

function trafficPressure() {
  return cycloidEase(state.survived / 45);
}

function midPressure() {
  if (state.survived < MID_DIFFICULTY_START) return 0;
  return 0.18 + cycloidEase((state.survived - MID_DIFFICULTY_START) / 32) * 0.82;
}

function latePressure() {
  return cycloidEase((state.survived - LATE_DIFFICULTY_START) / 22);
}

function extremePressure() {
  return cycloidEase((state.survived - EXTREME_DIFFICULTY_START) / 28);
}

function chaosPressure() {
  if (state.survived < CHAOS_DIFFICULTY_START) return 0;
  return 0.25 + cycloidEase((state.survived - CHAOS_DIFFICULTY_START) / 18) * 0.75;
}

function totalTrafficPressure() {
  return trafficPressure() + midPressure() * 1.2 + latePressure() * 0.9 + extremePressure() * 1.25 + chaosPressure() * 2.25;
}

function cycloidEase(value) {
  const t = THREE.MathUtils.clamp(value, 0, 1);
  return t - Math.sin(t * Math.PI * 2) / (Math.PI * 2);
}

function targetTrafficCount() {
  const pressure = totalTrafficPressure();
  const mid = midPressure();
  const late = latePressure();
  const extreme = extremePressure();
  const chaos = chaosPressure();
  const count = 16 + pressure * 15 + mid * 16 + late * 8 + extreme * 12 + chaos * 26;
  return Math.round(state.chapter === 1 ? count * 0.76 : count);
}

function nextTrafficGap() {
  const pressure = totalTrafficPressure();
  const mid = midPressure();
  const late = latePressure();
  const extreme = extremePressure();
  const chaos = chaosPressure();
  const baseGap = 30 - pressure * 13 - mid * 8 - late * 6 - extreme * 8 - chaos * 11;
  const jitter = Math.max(1.4, 10 - pressure * 3.5 - mid * 4 - late * 4 - extreme * 4 - chaos * 5);
  const chapterGapBonus = state.chapter === 1 ? 4.5 : 0;
  return Math.max(4.2, baseGap + chapterGapBonus) + Math.random() * (jitter + chapterGapBonus * 0.35);
}

function shuffledLanes() {
  return [...LANES].sort(() => Math.random() - 0.5);
}

function spawnTrafficWave(z) {
  const pressure = totalTrafficPressure();
  const mid = midPressure();
  const late = latePressure();
  const extreme = extremePressure();
  const chaos = chaosPressure();
  const shouldDoubleBlock = pressure > 0.18 && Math.random() < 0.34 + pressure * 0.24 + mid * 0.32 + late * 0.3 + extreme * 0.42 + chaos * 0.55;
  const laneCount = shouldDoubleBlock ? 2 : 1;
  const lanes = shuffledLanes().slice(0, laneCount);

  for (let i = 0; i < lanes.length; i += 1) {
    makeCar(z - i * (5 + pressure * 3 + chaos * 4), lanes[i]);
  }
}

function inputDirection() {
  let dir = 0;
  if (keys.has("ArrowLeft") || keys.has("KeyA") || touchControls.left) dir -= 1;
  if (keys.has("ArrowRight") || keys.has("KeyD") || touchControls.right) dir += 1;
  return dir;
}

function updateChaosSteering(dt) {
  if (state.invertSteeringLeft > 0) {
    state.invertSteeringLeft -= dt;
    state.chaosBias = 0;
    state.chaosBiasTimer = 0.35;
  } else {
    state.chaosBiasTimer -= dt;
    if (state.chaosBiasTimer <= 0) {
      state.chaosBias = (Math.random() > 0.5 ? 1 : -1) * (0.42 + Math.random() * 0.46);
      state.chaosBiasTimer = 0.65 + Math.random() * 1.15;
    }

    state.nextInvertTimer -= dt;
    if (state.nextInvertTimer <= 0) {
      state.invertSteeringLeft = 1.15 + Math.random() * 1.2;
      state.chaosBias = 0;
      state.nextInvertTimer = 3.2 + Math.random() * 3.4;
    }
  }
}

function updateDriving(dt) {
  const chapter = chapters[state.chapter];
  let steerInput = inputDirection();
  let canBrake = chapter.type !== "noBrake";
  const chaosSteering = chapter.type === "badSteer" || state.interruptMode === "badSteer";
  let steerResponsiveness = chaosSteering ? 9.2 : 6.5;
  let maxSteer = chaosSteering ? 5.7 : 4.2;

  const gas = keys.has("ArrowUp") || keys.has("KeyW") || touchControls.gas;
  const brake = keys.has("ArrowDown") || keys.has("KeyS") || touchControls.brake;
  const noBrakePressure = chapter.type === "noBrake" || state.interruptMode === "noBrake";
  const rampSpeed = noBrakePressure ? state.survived * CHAPTER_ONE_SPEED_RAMP + extremePressure() * 10 + chaosPressure() * 16 : 0;
  const targetSpeed = noBrakePressure ? 28 + rampSpeed + (gas ? 5 : 0) : gas ? 34 : 25;
  const minSpeed = noBrakePressure ? 24 + rampSpeed * 0.5 : canBrake && brake ? 12 : 20;
  const maxSpeed = noBrakePressure ? 58 + extremePressure() * 12 + chaosPressure() * 18 : 42;
  state.speed += (targetSpeed - state.speed) * dt * (noBrakePressure ? 1.05 : 0.85);
  if (brake && canBrake) state.speed -= 26 * dt;
  if (brake && noBrakePressure) state.speed += 9 * dt;
  state.speed = THREE.MathUtils.clamp(state.speed, minSpeed, maxSpeed);

  if (noBrakePressure) {
    const speedAssist = THREE.MathUtils.clamp((state.speed - 28) / 24, 0, 1);
    steerResponsiveness += speedAssist * 2.2;
    maxSteer += speedAssist * 1.85;
  }

  if (chaosSteering) {
    updateChaosSteering(dt);
    if (state.invertSteeringLeft > 0) steerInput *= -1;
    if (state.invertSteeringLeft <= 0) steerInput += state.chaosBias;
    steerInput = THREE.MathUtils.clamp(steerInput, -1.25, 1.25);
  }

  const targetSteer = steerInput * maxSteer;
  state.steer += (targetSteer - state.steer) * dt * steerResponsiveness;
  state.truckX += state.steer * dt;
  state.truckX = THREE.MathUtils.clamp(state.truckX, -ROAD_WIDTH / 2 + 1.55, ROAD_WIDTH / 2 - 1.55);
  truck.position.x = state.truckX;
  truck.rotation.z = -state.steer * 0.035;
  truck.rotation.y = -state.steer * 0.025;
}

function updateWorld(dt) {
  const dz = state.speed * dt;
  state.distance += dz;
  state.survived += dt;

  for (const dash of state.roadDashes) {
    dash.position.z += dz;
    if (dash.position.z > 24) dash.position.z -= WORLD_LENGTH;
  }

  for (const object of [...state.traffic, ...state.coins, ...state.scenery]) {
    const objectSpeed = object.userData.speed ? -object.userData.speed * dt : 0;
    object.position.z += dz + objectSpeed;
  }

  recycleObjects();
  spawnAhead();
  protectEscapeLane();
  checkCollisions();
}

function recycleObjects() {
  removePast(state.traffic);
  removePast(state.coins);
  removePast(state.scenery);
}

function removePast(list) {
  for (let i = list.length - 1; i >= 0; i -= 1) {
    if (list[i].position.z > 24) {
      scene.remove(list[i]);
      list.splice(i, 1);
    }
  }
}

function protectEscapeLane() {
  const dangerZone = state.traffic.filter((car) => car.position.z > -42 && car.position.z < truck.position.z + 3);
  for (const car of dangerZone) {
    const sameDepthCars = dangerZone.filter((other) => Math.abs(other.position.z - car.position.z) < 13);
    const blocked = new Set(sameDepthCars.map((other) => other.position.x));
    if (blocked.size < LANES.length) continue;

    const shifted = sameDepthCars[Math.floor(Math.random() * sameDepthCars.length)];
    const openLane = LANES.find((lane) => !sameDepthCars.some((other) => other !== shifted && other.position.x === lane));
    if (openLane !== undefined) {
      shifted.position.x = openLane;
      shifted.position.z -= 18;
    }
  }
}

function spawnAhead() {
  const farSpawnZ = -185 - totalTrafficPressure() * 38 - midPressure() * 60 - latePressure() * 40 - extremePressure() * 80 - chaosPressure() * 100;
  while (state.nextTrafficZ > farSpawnZ) state.nextTrafficZ -= nextTrafficGap();
  let attempts = 0;
  while (state.traffic.length < targetTrafficCount() && attempts < 60) {
    const pressure = totalTrafficPressure();
    const mid = midPressure();
    const late = latePressure();
    const extreme = extremePressure();
    const chaos = chaosPressure();
    if (pressure > 0.16 && Math.random() < 0.42 + pressure * 0.2 + mid * 0.34 + late * 0.32 + extreme * 0.42 + chaos * 0.48) {
      spawnTrafficWave(state.nextTrafficZ);
    } else {
      const lane = pickSafeTrafficLane(state.nextTrafficZ);
      if (lane !== null) makeCar(state.nextTrafficZ, lane);
    }
    state.nextTrafficZ -= nextTrafficGap();
    attempts += 1;
  }

  if (state.coins.length < 14) {
    makeCoin(-155 - Math.random() * 34, randomLane());
  }

  if (state.scenery.length < 24) {
    makeTree(-150 - Math.random() * 35, Math.random() > 0.5 ? -1 : 1);
  }
}

function overlaps(obj, width, depth) {
  return Math.abs(obj.position.x - state.truckX) < width && Math.abs(obj.position.z - truck.position.z) < depth;
}

function checkCollisions() {
  for (let i = state.coins.length - 1; i >= 0; i -= 1) {
    const coin = state.coins[i];
    if (overlaps(coin, 2.05, 3.6)) {
      const value = coin.userData.value ?? 1;
      state.totalCoins += value;
      state.runCoins += value;
      scene.remove(coin);
      state.coins.splice(i, 1);
    }
  }

  for (const car of state.traffic) {
    if (overlaps(car, 2.72, 4.75)) {
      endRun();
      break;
    }
  }
}

function endRun() {
  if (!state.running) return;
  state.running = false;
  state.crashed = true;
  const endingChapter = state.chapter;
  const cleared = state.survived >= CHAPTER_DURATION;
  const next = Math.min(endingChapter + 1, chapters.length - 1);
  const runScore = state.runCoins;
  const finalScore = state.totalCoins;
  if (cleared && state.unlocked < next) state.unlocked = next;
  if (!cleared) {
    state.totalCoins = 0;
    state.chapter = 0;
  }

  el.resultTitle.textContent = cleared
    ? endingChapter === chapters.length - 1
      ? "완주 기록 저장"
      : "다음 챕터 해금"
    : "충돌!";
  el.resultScoreLabel.textContent = "최종 점수";
  el.resultScore.textContent = finalScore.toString();
  el.resultTime.textContent = `${state.survived.toFixed(1)}s`;
  el.resultTotal.textContent = finalScore.toString();
  el.resultCopy.textContent = cleared
    ? `${state.survived.toFixed(1)}초 버텼고 이번 챕터에서 ${runScore}점을 먹었어.`
    : `이번 기록은 ${state.survived.toFixed(1)}초, 이번 챕터 ${runScore}점이야. 다음 시작은 1단계 0점부터야.`;
  el.retry.textContent = cleared && endingChapter < chapters.length - 1 ? "다음 챕터" : "1단계부터";
  updateHud();
  document.body.classList.remove("game-active");
  el.gameOver.classList.remove("hidden");
  renderTabs();
}

function updateCamera(dt) {
  const target = new THREE.Vector3(state.truckX * 0.42, 7.5, 20.5);
  camera.position.lerp(target, 1 - Math.pow(0.001, dt));
  camera.lookAt(state.truckX * 0.35, 1.6, -12);
}

function updateHud() {
  const chapter = chapters[state.chapter];
  el.chapterName.textContent = chapter.title;
  el.score.textContent = state.totalCoins.toString();
  el.timer.textContent = `${state.survived.toFixed(1)}s`;
  el.speed.textContent = Math.round(state.speed).toString();
  el.rule.textContent = currentRuleText();
  el.face.src = chapter.face;
  el.faceFallback.textContent = chapter.driver;
  updateTruckSticker();
}

function updateTruckSticker() {
  const chapter = chapters[state.chapter];
  const currentSticker = truckSticker.userData.src;
  if (currentSticker === chapter.sticker) return;

  truckSticker.userData.src = chapter.sticker;
  truckSticker.userData.failedSrc = null;
  textureLoader.load(
    chapter.sticker,
    (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      truckSticker.material.map = texture;
      truckSticker.material.opacity = 1;
      truckSticker.material.needsUpdate = true;
    },
    undefined,
    () => {
      truckSticker.userData.failedSrc = chapter.sticker;
      truckSticker.material.map = null;
      truckSticker.material.opacity = 0;
      truckSticker.material.needsUpdate = true;
    },
  );
}

function currentRuleText() {
  const chapter = chapters[state.chapter];
  if (chapter.type === "badSteer" && state.invertSteeringLeft > 0) return "핸들 고장: 좌우 반전!";
  return chapter.rule;
}

function renderTabs() {
  el.tabs.innerHTML = "";
  for (const chapter of chapters) {
    const button = document.createElement("button");
    button.className = "chapter-tab";
    if (chapter.id === state.chapter) button.classList.add("active");
    if (chapter.id > state.unlocked) button.classList.add("locked");
    button.disabled = chapter.id > state.unlocked;
    button.innerHTML = `<span>${chapter.title}<small>${chapter.tab}</small></span><span>${chapter.id > state.unlocked ? "잠김" : "선택"}</span>`;
    button.addEventListener("click", () => {
      state.chapter = chapter.id;
      renderTabs();
      updateHud();
    });
    el.tabs.append(button);
  }
}

function animate() {
  const dt = Math.min(clock.getDelta(), 0.04);
  if (state.running) {
    updateDriving(dt);
    updateWorld(dt);
    updateHud();
  }
  for (const coin of state.coins) {
    coin.rotation.z += dt * 5.5;
    coin.position.y = 1 + Math.sin(performance.now() * 0.004 + coin.position.x) * 0.12;
  }
  updateCamera(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

window.addEventListener("resize", resize);
window.addEventListener("keydown", (event) => {
  keys.add(event.code);
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
    event.preventDefault();
  }
});
window.addEventListener("keyup", (event) => keys.delete(event.code));

for (const button of el.touchButtons) {
  const control = button.dataset.control;
  const setPressed = (pressed) => {
    touchControls[control] = pressed;
    button.classList.toggle("active", pressed);
  };

  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    setPressed(true);
  });

  button.addEventListener("pointerup", (event) => {
    event.preventDefault();
    setPressed(false);
  });

  button.addEventListener("pointercancel", () => setPressed(false));
  button.addEventListener("lostpointercapture", () => setPressed(false));
}

el.start.addEventListener("click", () => resetRun(state.chapter));
el.retry.addEventListener("click", () => {
  const canAdvance = state.survived >= CHAPTER_DURATION && state.chapter < chapters.length - 1;
  resetRun(canAdvance ? state.chapter + 1 : 0);
});

el.face.addEventListener("load", () => {
  el.face.style.display = "block";
  el.faceFallback.style.display = "none";
});

el.face.addEventListener("error", () => {
  el.face.style.display = "none";
  el.faceFallback.style.display = "flex";
});

resize();
renderTabs();
updateHud();
animate();
