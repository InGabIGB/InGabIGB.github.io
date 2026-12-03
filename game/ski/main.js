import * as THREE from "three";
import { createTerrain } from "./terrain.js";
import { createSkier } from "./skier.js";
import { createAudio } from "./audio.js";

const viewport = document.querySelector("#game-viewport");
const loadingMessage = document.querySelector("#loading-message");
const startScreen = document.querySelector("#start-screen");
const crashScreen = document.querySelector("#crash-screen");
const startButton = document.querySelector("#start-button");
const restartButton = document.querySelector("#restart-button");
const scoreElement = document.querySelector("#score");
const speedElement = document.querySelector("#speed");
const trickElement = document.querySelector("#trick-name");
const feedElement = document.querySelector("#trick-feed");
const runSummary = document.querySelector("#run-summary");
const audioButton = document.querySelector("#audio-toggle");
const keys = new Set();
const clock = new THREE.Clock();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xc9dce2);
scene.fog = new THREE.Fog(0xc9dce2, 135, 480);

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 650);
camera.position.set(0, 35, -13);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
viewport.prepend(renderer.domElement);

const hemisphere = new THREE.HemisphereLight(0xe4f3f5, 0x87989c, 2.0);
scene.add(hemisphere);

const sun = new THREE.DirectionalLight(0xfff5df, 3.1);
sun.position.set(-65, 110, 30);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -72;
sun.shadow.camera.right = 72;
sun.shadow.camera.top = 98;
sun.shadow.camera.bottom = -58;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 260;
sun.shadow.bias = -0.00022;
sun.shadow.normalBias = 0.035;
scene.add(sun);
scene.add(sun.target);

const terrain = createTerrain(scene);
terrain.update(0);
const skier = createSkier(scene, terrain);
const audio = createAudio();

const particleCount = 190;
const particlePositions = new Float32Array(particleCount * 3);
const particles = Array.from({ length: particleCount }, () => ({
  velocity: new THREE.Vector3(),
  life: 0,
  maxLife: 1
}));
const particleGeometry = new THREE.BufferGeometry();
particleGeometry.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3).setUsage(THREE.DynamicDrawUsage));
const particleCloud = new THREE.Points(
  particleGeometry,
  new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.18,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
    sizeAttenuation: true
  })
);
particleCloud.frustumCulled = false;
scene.add(particleCloud);

const game = {
  state: "ready",
  score: 0,
  bestCombo: 0,
  tricksLanded: 0,
  runStarted: false,
  runReported: false,
  messageTime: 0,
  trackTime: 0,
  hudTime: 0,
  crashReturnTimer: 0,
  particleCursor: 0,
  crashShown: false
};
let spaceReleaseQueued = false;
let previousCameraFov = camera.fov;

function resize() {
  const width = Math.max(1, viewport.clientWidth);
  const height = Math.max(1, viewport.clientHeight);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

const resizeObserver = new ResizeObserver(resize);
resizeObserver.observe(viewport);
resize();
loadingMessage.hidden = true;

function showFeed(message, duration = 2.2, kicker = "FLOW") {
  trickElement.textContent = message;
  feedElement.querySelector(".feed-kicker").textContent = kicker;
  feedElement.classList.remove("feed-muted");
  feedElement.classList.remove("feed-pop");
  void feedElement.offsetWidth;
  feedElement.classList.add("feed-pop");
  game.messageTime = duration;
}

function runStats() {
  return {
    score: game.score,
    bestCombo: game.bestCombo,
    tricksLanded: game.tricksLanded,
    distance: Math.round(skier.state.distance)
  };
}

if (typeof window.onSkiRunComplete !== "function") {
  window.onSkiRunComplete = (stats) => {
    window.dispatchEvent(new CustomEvent("skiruncomplete", { detail: stats }));
  };
}

function completeRun() {
  if (!game.runStarted || game.runReported) return;
  game.runReported = true;
  window.onSkiRunComplete(runStats());
}

function updateHud() {
  scoreElement.textContent = String(game.score).padStart(6, "0");
  speedElement.textContent = String(Math.round(skier.state.speed * 3.6));
}

function setCrashMessage(finished) {
  crashScreen.querySelector(".crash-kicker").textContent = finished ? "DESCENTE TERMINÉE" : "RUN TERMINÉ";
  crashScreen.querySelector("h2").textContent = finished ? "Belle descente." : "Dans la poudreuse.";
  const stats = runStats();
  runSummary.textContent = `${stats.score.toLocaleString("fr-FR")} pts · ${stats.tricksLanded} tricks · ${stats.distance} m`;
  crashScreen.hidden = false;
  game.crashShown = true;
  game.crashReturnTimer = finished ? 0 : 1.8;
}

function processEvents(events) {
  for (const event of events) {
    if (event.type === "jump") {
      showFeed(event.kicker ? "Kicker pop!" : "Ollie", 1.5, "AIR");
      spawnSpray(10, -1);
    } else if (event.type === "kicker") {
      showFeed("Kicker boost", 1.4, "PARK");
    } else if (event.type === "grind-start") {
      showFeed("Rail grind", 1.5, "JIB");
    } else if (event.type === "grind-pop") {
      showFeed(`Grind + pop · ${event.duration.toFixed(1)} s`, 1.8, "JIB");
      spawnSpray(14, -1);
    } else if (event.type === "grind-end") {
      if (event.duration > 0.5) showFeed("Rail grind", 1.2, "JIB");
    } else if (event.type === "landing") {
      game.score += event.points;
      game.tricksLanded += 1;
      game.bestCombo = Math.max(game.bestCombo, event.combo);
      showFeed(`${event.trick}  +${event.points}`, 2.7, `COMBO ×${event.combo}`);
      spawnSpray(27, -1);
    } else if (event.type === "crash") {
      game.state = "crashed";
      completeRun();
      showFeed("Wipeout!", 1.2, "OUPS");
      spawnSpray(22, -1);
    } else if (event.type === "crash-finished") {
      if (!game.crashShown) setCrashMessage(false);
    }
  }
}

function spawnSpray(count, direction = -1) {
  const state = skier.state;
  for (let index = 0; index < count; index += 1) {
    const slot = game.particleCursor;
    game.particleCursor = (game.particleCursor + 1) % particleCount;
    const particle = particles[slot];
    const x = state.x + (Math.random() - 0.5) * 0.9;
    const y = state.y + (state.airborne ? 0 : 0.45);
    const z = state.z + direction * (0.25 + Math.random() * 0.9);
    const position = particlePositions;
    position[slot * 3] = x;
    position[slot * 3 + 1] = y;
    position[slot * 3 + 2] = z;
    particle.velocity.set(
      (Math.random() - 0.5) * 3.2 - state.vx * 0.18,
      1.2 + Math.random() * 4.1,
      direction * (1.4 + Math.random() * 4.2)
    );
    particle.life = 0.28 + Math.random() * 0.48;
    particle.maxLife = particle.life;
  }
  particleGeometry.attributes.position.needsUpdate = true;
}

function updateParticles(dt) {
  const positions = particleGeometry.attributes.position.array;
  for (let index = 0; index < particleCount; index += 1) {
    const particle = particles[index];
    if (particle.life <= 0) continue;
    particle.life -= dt;
    const offset = index * 3;
    positions[offset] += particle.velocity.x * dt;
    positions[offset + 1] += particle.velocity.y * dt;
    positions[offset + 2] += particle.velocity.z * dt;
    particle.velocity.y -= 9 * dt;
    if (particle.life <= 0) {
      positions[offset + 1] = -1000;
    }
  }
  particleGeometry.attributes.position.needsUpdate = true;
}

function readInput() {
  const pressed = (...names) => names.some((name) => keys.has(name));
  const left = pressed("q", "a", "arrowleft", "keya", "keyq");
  const right = pressed("d", "arrowright", "keyd");
  const spaceHeld = pressed("space", " ");
  const input = {
    turn: Number(left) - Number(right),
    accelerate: pressed("z", "w", "arrowup", "keyw"),
    brake: pressed("s", "arrowdown", "keys"),
    grab: pressed("shift", "shiftleft", "shiftright"),
    spaceHeld,
    spaceReleased: spaceReleaseQueued
  };
  spaceReleaseQueued = false;
  return input;
}

function startRun() {
  if (game.runStarted && !game.runReported) completeRun();
  game.score = 0;
  game.bestCombo = 0;
  game.tricksLanded = 0;
  game.runReported = false;
  game.runStarted = true;
  game.crashShown = false;
  game.crashReturnTimer = 0;
  game.messageTime = 0;
  game.trackTime = 0;
  game.state = "playing";
  terrain.reset();
  skier.reset();
  terrain.update(0);
  const initialState = skier.state;
  initialState.y = terrain.heightAt(0, 0);
  initialState.speed = 9;
  initialState.distance = 0;
  startScreen.hidden = true;
  crashScreen.hidden = true;
  keys.clear();
  spaceReleaseQueued = false;
  audio.initialize();
  showFeed("Trouve ta ligne", 2, "FLOW");
  updateHud();
}

function restartFromKey() {
  if (game.state === "crashed" || game.state === "finished" || game.state === "playing") {
    completeRun();
    startRun();
  }
}

function tickCamera(dt) {
  const state = skier.state;
  const airBonus = state.airborne ? Math.min(3.2, state.airTime * 1.4) : 0;
  const speedFov = 58 + Math.min(state.speed / 38, 1) * 12 + airBonus;
  camera.fov = THREE.MathUtils.damp(camera.fov, speedFov, 2.4, dt);
  if (Math.abs(camera.fov - previousCameraFov) > 0.08) {
    camera.updateProjectionMatrix();
    previousCameraFov = camera.fov;
  }

  const desired = new THREE.Vector3(
    state.x - state.vx * 0.16,
    state.y + 7.6 + airBonus * 0.4,
    state.z - 13.5 - Math.min(state.speed * 0.07, 2.1)
  );
  camera.position.lerp(desired, 1 - Math.exp(-dt * 3.2));
  camera.lookAt(state.x + state.vx * 0.26, state.y + 0.65, state.z + 10);
  sun.position.set(state.x - 65, state.y + 110, state.z + 30);
  sun.target.position.set(state.x, state.y, state.z + 20);
}

function updateTracks(dt, input) {
  const state = skier.state;
  if (state.airborne || state.grinding || state.crashed) return;
  game.trackTime += dt;
  if (game.trackTime < 0.055) return;
  game.trackTime = 0;
  const ground = terrain.heightAt(state.x, state.z) + 0.045;
  terrain.addTrackPair(
    new THREE.Vector3(state.x - 0.28, ground, state.z),
    new THREE.Vector3(state.x + 0.28, ground, state.z)
  );

  if (Math.abs(input.turn) > 0.3 && state.speed > 11 && Math.random() < 0.8) {
    spawnSpray(Math.ceil(Math.abs(input.turn) * 2), -1);
  }
}

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.04);
  const input = readInput();

  if (game.state === "playing" || game.state === "crashed") {
    const events = skier.update(dt, input);
    processEvents(events);
    terrain.update(skier.state.z);
    updateTracks(dt, input);

    if (game.state === "crashed" && game.crashShown) {
      game.crashReturnTimer -= dt;
      if (game.crashReturnTimer <= 0) startRun();
    }

    if (game.state === "playing" && skier.state.distance >= 2200) {
      game.state = "finished";
      completeRun();
      setCrashMessage(true);
    }

    audio.update({
      speed: skier.state.speed,
      carve: Math.abs(input.turn) * Math.min(1, Math.abs(skier.state.vx) / 12),
      grinding: skier.state.grinding
    });
  } else {
    terrain.update(skier.state.z);
    audio.update({ speed: 0, carve: 0, grinding: false });
  }

  updateParticles(dt);
  tickCamera(dt);

  game.messageTime -= dt;
  if (game.messageTime <= 0) feedElement.classList.add("feed-muted");
  game.hudTime += dt;
  if (game.hudTime > 0.09) {
    updateHud();
    game.hudTime = 0;
  }
  renderer.render(scene, camera);
}

function isGameKey(key, code) {
  return [
    "arrowup", "arrowdown", "arrowleft", "arrowright", " ", "space",
    "z", "q", "s", "d", "w", "a", "x", "keyw", "keya", "keys", "keyd", "keyx"
  ].includes(key) || ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "KeyW", "KeyA", "KeyS", "KeyD", "KeyX"].includes(code);
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  const code = event.code;
  if (isGameKey(key, code)) event.preventDefault();
  keys.add(key);
  keys.add(code.toLowerCase());

  if (key === "m" && !event.repeat) {
    const muted = audio.toggle();
    if (!muted) audio.initialize();
    audioButton.textContent = muted ? "♫̸" : "♫";
    audioButton.setAttribute("aria-label", muted ? "Activer le son" : "Couper le son");
    audioButton.title = muted ? "Son coupé" : "Son activé";
  }

  if (key === "r" && !event.repeat) {
    restartFromKey();
  }

  if (key === "x" && !event.repeat && game.state === "playing") {
    const switched = skier.toggleStance();
    showFeed(switched ? "Ski en switch" : "Position normale", 1.4, "STANCE");
  }

  if (game.state === "ready" && isGameKey(key, code) && key !== "arrowleft" && key !== "arrowright") {
    startRun();
  }
}, { passive: false });

window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key);
  keys.delete(event.code.toLowerCase());
  if ((key === " " || event.code === "Space") && game.state === "playing") {
    spaceReleaseQueued = true;
  }
});

window.addEventListener("blur", () => {
  if (keys.has("space") || keys.has(" ")) spaceReleaseQueued = true;
  keys.clear();
});

startButton.addEventListener("click", startRun);
restartButton.addEventListener("click", startRun);
audioButton.addEventListener("click", () => {
  const muted = audio.toggle();
  if (!muted) audio.initialize();
  audioButton.textContent = muted ? "♫̸" : "♫";
  audioButton.setAttribute("aria-label", muted ? "Activer le son" : "Couper le son");
  audioButton.title = muted ? "Son coupé" : "Son activé";
});

renderer.domElement.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  loadingMessage.hidden = false;
  loadingMessage.textContent = "Le contexte graphique a été perdu. Recharge la page pour reprendre.";
});

frame();
