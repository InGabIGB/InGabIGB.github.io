import * as THREE from "three";

const GRAVITY = 19;
const MAX_SPEED = 38;
const PLAYABLE_EDGE = 34;
const WRAP = Math.PI * 2;

function makeMaterial(color, roughness = 0.72, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function addBox(parent, size, material, position, rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function wrapAngle(angle) {
  return ((angle + Math.PI) % WRAP + WRAP) % WRAP - Math.PI;
}

function createRig() {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  const jacket = makeMaterial(0xd1563d);
  const jacketDark = makeMaterial(0x7d3440);
  const pants = makeMaterial(0x253744);
  const helmet = makeMaterial(0xf0bd54, 0.42);
  const goggles = makeMaterial(0x183341, 0.28, 0.38);
  const skin = makeMaterial(0xd7a58d);
  const skis = makeMaterial(0x202d38, 0.38, 0.12);
  const bindings = makeMaterial(0xc5e0dc, 0.35, 0.18);

  const torso = addBox(rig, [0.53, 0.75, 0.34], jacket, [0, 0.08, 0], [0.12, 0, 0]);
  const leftLeg = addBox(rig, [0.28, 0.43, 0.29], pants, [-0.17, -0.46, 0.04], [0.13, 0, -0.08]);
  const rightLeg = addBox(rig, [0.28, 0.43, 0.29], pants, [0.17, -0.46, 0.04], [0.13, 0, 0.08]);

  const head = new THREE.Group();
  head.position.set(0, 0.57, 0.04);
  rig.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), skin);
  face.position.y = 0.02;
  face.castShadow = true;
  head.add(face);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), helmet);
  cap.position.y = 0.06;
  cap.scale.set(1.05, 0.73, 1.05);
  cap.castShadow = true;
  head.add(cap);
  addBox(head, [0.3, 0.075, 0.07], goggles, [0, -0.005, 0.177]);
  addBox(head, [0.37, 0.08, 0.11], jacketDark, [0, -0.23, -0.02]);

  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  leftArm.position.set(-0.31, 0.32, 0.01);
  rightArm.position.set(0.31, 0.32, 0.01);
  rig.add(leftArm, rightArm);
  addBox(leftArm, [0.19, 0.55, 0.2], jacket, [-0.08, -0.2, 0.08], [0.08, 0, -0.36]);
  addBox(rightArm, [0.19, 0.55, 0.2], jacket, [0.08, -0.2, 0.08], [0.08, 0, 0.36]);
  addBox(leftArm, [0.13, 0.2, 0.16], goggles, [-0.15, -0.43, 0.19]);
  addBox(rightArm, [0.13, 0.2, 0.16], goggles, [0.15, -0.43, 0.19]);

  const leftSki = addBox(rig, [0.19, 0.075, 2.4], skis, [-0.29, -0.79, 0.23], [0, 0, -0.015]);
  const rightSki = addBox(rig, [0.19, 0.075, 2.4], skis, [0.29, -0.79, 0.23], [0, 0, 0.015]);
  addBox(leftSki, [0.22, 0.11, 0.35], bindings, [0, 0.06, -0.05]);
  addBox(rightSki, [0.22, 0.11, 0.35], bindings, [0, 0.06, -0.05]);

  const ragdollParts = [
    { name: "torso", object: torso, mass: 3.2, halfExtents: [0.265, 0.375, 0.17], radius: 0.48 },
    { name: "head", object: head, mass: 0.7, radius: 0.22 },
    { name: "leftArm", object: leftArm, mass: 0.65, halfExtents: [0.15, 0.28, 0.14], shapeOffset: [-0.06, -0.2, 0.11], radius: 0.3 },
    { name: "rightArm", object: rightArm, mass: 0.65, halfExtents: [0.15, 0.28, 0.14], shapeOffset: [0.06, -0.2, 0.11], radius: 0.3 },
    { name: "leftLeg", object: leftLeg, mass: 1, halfExtents: [0.14, 0.215, 0.145], radius: 0.28 },
    { name: "rightLeg", object: rightLeg, mass: 1, halfExtents: [0.14, 0.215, 0.145], radius: 0.28 },
    { name: "leftSki", object: leftSki, mass: 0.45, halfExtents: [0.095, 0.038, 1.2], radius: 0.18 },
    { name: "rightSki", object: rightSki, mass: 0.45, halfExtents: [0.095, 0.038, 1.2], radius: 0.18 }
  ];

  return { root, rig, torso, head, leftArm, rightArm, leftSki, rightSki, ragdollParts };
}

function createInitialState() {
  return {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    speed: 9,
    yaw: 0,
    bank: 0,
    charging: 0,
    airborne: false,
    airPitch: 0,
    airSpin: 0,
    grab: false,
    hasGrab: false,
    grinding: false,
    grindFeature: null,
    grindTime: 0,
    grindBalance: 0,
    airTime: 0,
    distance: 0,
    crashed: false,
    crashTimer: 0,
    crashFinished: false,
    switchStance: false,
    crouch: 0,
    previousZ: 0
  };
}

export function createSkier(scene, terrain) {
  const model = createRig();
  const state = createInitialState();
  scene.add(model.root);
  const ragdoll = { bodies: [], joints: [], connected: new Set() };

  function setPose() {
    const crouch = state.crouch;
    model.root.position.set(state.x, state.y + 0.9 - (state.airborne ? 0 : crouch * 0.2), state.z);
    const pitch = state.airborne
      ? 0
      : -Math.atan((terrain.heightAt(state.x, state.z + 1) - terrain.heightAt(state.x, state.z - 1)) * 0.5);
    const crossSlope = Math.atan((terrain.heightAt(state.x + 1, state.z) - terrain.heightAt(state.x - 1, state.z)) * 0.5);
    const bank = state.airborne ? state.bank : crossSlope - state.bank * 0.32;
    model.root.rotation.set(pitch, state.yaw + (state.switchStance ? Math.PI : 0), bank);
    model.rig.rotation.set(state.airPitch, state.airSpin, state.bank * 0.45);
    model.torso.rotation.x = state.airborne ? state.airPitch * 0.18 : -0.13 - crouch * 0.28;
    model.head.rotation.x = state.grab ? 0.3 : 0;
    model.leftArm.rotation.z = state.grab ? -0.9 : -0.12 + state.bank * 0.4;
    model.rightArm.rotation.z = state.grab ? 0.9 : 0.12 + state.bank * 0.4;
    model.leftSki.rotation.y = -state.bank * 0.24;
    model.rightSki.rotation.y = -state.bank * 0.24;
  }

  function localAnchor(body, anchor) {
    return new THREE.Vector3(...anchor).applyQuaternion(body.quaternion).add(body.position);
  }

  function addJoint(bodies, partA, anchorA, partB, anchorB) {
    ragdoll.joints.push({
      a: bodies.get(partA),
      b: bodies.get(partB),
      anchorA: new THREE.Vector3(...anchorA),
      anchorB: new THREE.Vector3(...anchorB)
    });
    ragdoll.connected.add(`${partA}:${partB}`);
  }

  function startRagdoll() {
    scene.updateMatrixWorld(true);
    const bodies = new Map();
    for (const part of model.ragdollParts) {
      part.initialPosition = part.object.position.clone();
      part.initialQuaternion = part.object.quaternion.clone();
      part.initialScale = part.object.scale.clone();
      scene.attach(part.object);
      const body = {
        part,
        position: part.object.position.clone(),
        quaternion: part.object.quaternion.clone(),
        velocity: new THREE.Vector3(
          state.vx + (Math.random() - 0.5) * 2.4,
          Math.max(0, state.vy) + 1.2 + Math.random() * 1.8,
          state.speed * 0.76 + (Math.random() - 0.5) * 2
        ),
        angularVelocity: new THREE.Vector3(
          (Math.random() - 0.5) * 8 + state.bank * 2,
          (Math.random() - 0.5) * 8,
          (Math.random() - 0.5) * 10 + state.airPitch * 1.5
        )
      };
      ragdoll.bodies.push(body);
      bodies.set(part.name, body);
    }

    addJoint(bodies, "torso", [-0.01, 0.28, 0], "head", [0, -0.21, 0]);
    addJoint(bodies, "torso", [-0.28, 0.25, 0], "leftArm", [0, 0, 0]);
    addJoint(bodies, "torso", [0.28, 0.25, 0], "rightArm", [0, 0, 0]);
    addJoint(bodies, "torso", [-0.16, -0.37, 0.02], "leftLeg", [0, 0.19, 0]);
    addJoint(bodies, "torso", [0.16, -0.37, 0.02], "rightLeg", [0, 0.19, 0]);
    addJoint(bodies, "leftLeg", [-0.12, -0.19, 0.08], "leftSki", [0, 0.03, -0.05]);
    addJoint(bodies, "rightLeg", [0.12, -0.19, 0.08], "rightSki", [0, 0.03, -0.05]);
  }

  function supportHeight(body) {
    const { part } = body;
    if (!part.halfExtents) return part.radius;
    const [halfX, halfY, halfZ] = part.halfExtents;
    const axisX = new THREE.Vector3(1, 0, 0).applyQuaternion(body.quaternion);
    const axisY = new THREE.Vector3(0, 1, 0).applyQuaternion(body.quaternion);
    const axisZ = new THREE.Vector3(0, 0, 1).applyQuaternion(body.quaternion);
    const offset = part.shapeOffset ? new THREE.Vector3(...part.shapeOffset).applyQuaternion(body.quaternion) : new THREE.Vector3();
    return Math.abs(axisX.y) * halfX + Math.abs(axisY.y) * halfY + Math.abs(axisZ.y) * halfZ - offset.y;
  }

  function collideBodies() {
    for (let first = 0; first < ragdoll.bodies.length; first += 1) {
      const bodyA = ragdoll.bodies[first];
      for (let second = first + 1; second < ragdoll.bodies.length; second += 1) {
        const bodyB = ragdoll.bodies[second];
        if (ragdoll.connected.has(`${bodyA.part.name}:${bodyB.part.name}`) ||
            ragdoll.connected.has(`${bodyB.part.name}:${bodyA.part.name}`)) continue;
        const delta = bodyB.position.clone().sub(bodyA.position);
        const distance = delta.length();
        const minimum = bodyA.part.radius + bodyB.part.radius;
        if (distance >= minimum) continue;
        if (distance < 1e-5) delta.set(0, 1, 0);
        else delta.multiplyScalar(1 / distance);
        const overlap = minimum - Math.max(distance, 1e-5);
        const weightA = bodyB.part.mass / (bodyA.part.mass + bodyB.part.mass);
        const weightB = 1 - weightA;
        bodyA.position.addScaledVector(delta, -overlap * weightA * 0.55);
        bodyB.position.addScaledVector(delta, overlap * weightB * 0.55);
        const relative = bodyB.velocity.clone().sub(bodyA.velocity).dot(delta);
        if (relative < 0) {
          const impulse = -relative * 0.24;
          bodyA.velocity.addScaledVector(delta, -impulse * weightA);
          bodyB.velocity.addScaledVector(delta, impulse * weightB);
        }
      }
    }
  }

  function updateRagdoll(dt) {
    const step = Math.min(dt, 0.035);
    for (const body of ragdoll.bodies) {
      body.velocity.y -= GRAVITY * step;
      body.velocity.multiplyScalar(Math.exp(-step * 0.12));
      body.position.addScaledVector(body.velocity, step);
      const angularSpeed = body.angularVelocity.length();
      if (angularSpeed > 1e-4) {
        const rotation = new THREE.Quaternion().setFromAxisAngle(
          body.angularVelocity.clone().multiplyScalar(1 / angularSpeed),
          angularSpeed * step
        );
        body.quaternion.premultiply(rotation).normalize();
      }
    }

    for (let iteration = 0; iteration < 4; iteration += 1) {
      for (const joint of ragdoll.joints) {
        const pointA = localAnchor(joint.a, joint.anchorA);
        const pointB = localAnchor(joint.b, joint.anchorB);
        const difference = pointB.sub(pointA);
        const length = difference.length();
        if (length < 1e-5) continue;
        const totalMass = joint.a.part.mass + joint.b.part.mass;
        const correction = difference.clone().multiplyScalar(0.42);
        const weightA = joint.b.part.mass / totalMass;
        const weightB = joint.a.part.mass / totalMass;
        joint.a.position.addScaledVector(correction, weightA);
        joint.b.position.addScaledVector(correction, -weightB);
        const normal = difference.normalize();
        const relativeSpeed = joint.b.velocity.clone().sub(joint.a.velocity).dot(normal) * 0.24;
        joint.a.velocity.addScaledVector(normal, relativeSpeed * weightA);
        joint.b.velocity.addScaledVector(normal, -relativeSpeed * weightB);
      }
      collideBodies();
    }

    for (const body of ragdoll.bodies) {
      const ground = terrain.heightAt(body.position.x, body.position.z);
      const floor = ground + supportHeight(body);
      if (body.position.y < floor) {
        body.position.y = floor;
        if (body.velocity.y < 0) body.velocity.y *= -0.16;
        body.velocity.x *= 0.88;
        body.velocity.z *= 0.96;
        body.angularVelocity.multiplyScalar(0.94);
      }
      body.part.object.position.copy(body.position);
      body.part.object.quaternion.copy(body.quaternion);
    }

    const torso = ragdoll.bodies.find((body) => body.part.name === "torso");
    if (torso) {
      state.x = torso.position.x;
      state.y = torso.position.y - 0.08;
      state.z = torso.position.z;
      state.vx = torso.velocity.x;
      state.speed = Math.max(0, torso.velocity.z);
    }
  }

  function crash() {
    if (state.crashed) return null;
    state.crashed = true;
    state.crashTimer = 2.8;
    state.crashFinished = false;
    state.grinding = false;
    state.grab = false;
    setPose();
    startRagdoll();
    return { type: "crash" };
  }

  function jump(charge = state.charging, kickerBoost = 0) {
    if (state.airborne || state.grinding || state.crashed) return null;
    state.airborne = true;
    state.airTime = 0;
    state.airPitch = 0;
    state.airSpin = 0;
    state.hasGrab = false;
    state.vy = 5.3 + Math.min(charge, 1.4) * 5.1 + kickerBoost;
    state.charging = 0;
    return { type: "jump", kicker: kickerBoost > 0 };
  }

  function update(dt, input) {
    const events = [];
    if (state.crashed) {
      dt = Math.min(dt, 0.035);
      state.crashTimer -= dt;
      updateRagdoll(dt);
      if (state.crashTimer <= 0 && !state.crashFinished) {
        state.crashFinished = true;
        events.push({ type: "crash-finished" });
      }
      return events;
    }

    dt = Math.min(dt, 0.035);
    const turn = THREE.MathUtils.clamp(input.turn || 0, -1, 1);
    if (state.grinding && state.grindFeature) {
      state.grindTime += dt;
      state.grindBalance = THREE.MathUtils.damp(state.grindBalance, turn, 5, dt);
      state.speed = Math.max(7, state.speed - dt * 1.8);
      state.x = THREE.MathUtils.damp(state.x, state.grindFeature.x, 12, dt);
      state.z += state.speed * dt;
      state.y = state.grindFeature.y - 0.92;
      state.bank = state.grindBalance * 0.2;
      state.airSpin = 0;
      state.airPitch = 0;
      state.crouch = input.spaceHeld ? 0.35 : 0;
      if (input.spaceReleased) {
        state.grinding = false;
        const event = jump(0.3, 2.4);
        if (event) events.push(event, { type: "grind-pop", duration: state.grindTime });
      } else if (Math.abs(state.grindBalance) > 0.98) {
        events.push(crash());
      } else if (Math.abs(state.z - state.grindFeature.z) > state.grindFeature.length * 0.56) {
        state.grinding = false;
        events.push({ type: "grind-end", duration: state.grindTime });
        state.grindTime = 0;
        state.grindFeature = null;
      }
      setPose();
      return events.filter(Boolean);
    }

    if (!state.airborne) {
      state.crouch = input.spaceHeld ? Math.min(1, state.crouch + dt * 2.8) : Math.max(0, state.crouch - dt * 5);
      if (input.spaceHeld) state.charging = Math.min(1.4, state.charging + dt);

      const slope = Math.max(0, terrain.heightAt(state.x, state.z) - terrain.heightAt(state.x, state.z + 1));
      const tuckAcceleration = input.accelerate ? 7.6 : 0;
      const brakeAcceleration = input.brake ? 18 : 0;
      const speedDrag = 0.16 + state.speed * 0.005;
      state.speed = THREE.MathUtils.clamp(
        state.speed + (GRAVITY * slope * 0.76 + tuckAcceleration - brakeAcceleration - speedDrag) * dt,
        0,
        MAX_SPEED
      );
      const carveSpeed = turn * Math.min(8.5, state.speed * 0.48);
      state.vx = THREE.MathUtils.damp(state.vx, carveSpeed, input.brake ? 7 : 4.2, dt);
      state.x += state.vx * dt;
      const targetYaw = Math.atan2(state.vx * 0.12, Math.max(4, state.speed));
      state.yaw = THREE.MathUtils.damp(state.yaw, targetYaw, 3.8, dt);
      state.bank = THREE.MathUtils.damp(state.bank, -turn * 0.24 - state.vx * 0.018, 5, dt);
      state.z += Math.max(1.8, state.speed) * dt;
      state.distance += Math.max(1.8, state.speed) * dt;
      state.y = terrain.heightAt(state.x, state.z);

      if (Math.abs(state.x) > PLAYABLE_EDGE) events.push(crash());

      const features = terrain.nearbyFeatures(state.x, state.z, 5.5);
      const kicker = features.find(
        (feature) => feature.type === "kicker" &&
          !feature.used &&
          Math.abs(feature.x - state.x) < 3.3 &&
          state.z >= feature.z - 1.5 &&
          state.z <= feature.z + 2.3
      );
      if (kicker && !state.crashed) {
        kicker.used = true;
        const event = jump(state.charging, 3.7);
        if (event) events.push(event, { type: "kicker" });
      } else if (input.spaceReleased) {
        const event = jump(state.charging);
        if (event) events.push(event);
      }
    } else {
      state.airTime += dt;
      state.crouch = 0;
      state.grab = Boolean(input.grab);
      state.hasGrab ||= state.grab;
      state.speed = THREE.MathUtils.clamp(state.speed - dt * 0.13, 0, MAX_SPEED);
      const airCarveSpeed = turn * Math.min(10, Math.max(4, state.speed * 0.42));
      state.vx = THREE.MathUtils.damp(state.vx, airCarveSpeed, 1.6, dt);
      state.x += state.vx * dt;
      state.z += state.speed * dt;
      state.distance += state.speed * dt;
      state.vy -= GRAVITY * dt;
      state.y += state.vy * dt;
      state.airSpin += turn * 4.2 * dt;
      state.airPitch += ((input.accelerate ? -1 : 0) + (input.brake ? 1 : 0)) * 4.7 * dt;
      state.bank = THREE.MathUtils.damp(state.bank, -turn * 0.35, 4, dt);

      const rail = terrain.nearbyFeatures(state.x, state.z, 4.2).find(
        (feature) => feature.type === "rail" &&
          Math.abs(feature.x - state.x) < 1.8 &&
          Math.abs(feature.y - (state.y + 0.9)) < 3.1 &&
          state.airTime > 0.08
      );
      if (rail && (input.spaceHeld || Math.abs(rail.y - (state.y + 0.9)) < 1.8)) {
        state.grinding = true;
        state.grindFeature = rail;
        state.grindTime = 0;
        state.grindBalance = 0;
        state.y = rail.y - 0.92;
        state.vy = 0;
        state.airborne = false;
        state.grab = false;
        events.push({ type: "grind-start" });
      } else if (state.y <= terrain.heightAt(state.x, state.z)) {
        const upright = Math.abs(wrapAngle(state.airPitch)) < 1.22;
        const aligned = Math.abs(state.vx) < Math.max(7, state.speed * 1.15) &&
          Math.abs(wrapAngle(state.airSpin)) < 1.18;
        if (!upright || !aligned) {
          events.push(crash());
        } else {
          const spins = Math.floor(Math.abs(state.airSpin) / WRAP);
          const flips = Math.floor(Math.abs(state.airPitch) / WRAP);
          const parts = [];
          if (spins) parts.push(`${spins * 360} Spin`);
          if (flips) parts.push(`${flips} Flip`);
          if (state.grindTime > 0.4) parts.push("Rail Grind");
          if (!parts.length) parts.push("Clean landing");
          if (state.hasGrab && (spins || flips || state.grindTime > 0.4)) parts.push("Grab");
          const base = 100 + spins * 420 + flips * 520 + (state.grindTime > 0.4 ? Math.round(state.grindTime * 180) : 0);
          const points = Math.round(base * (state.hasGrab ? 1.65 : 1));
          state.airborne = false;
          state.y = terrain.heightAt(state.x, state.z);
          state.vy = 0;
          state.vx *= 0.58;
          state.yaw *= 0.5;
          state.bank = 0;
          state.grab = false;
          state.hasGrab = false;
          state.speed = Math.min(MAX_SPEED, state.speed + 3.3);
          events.push({ type: "landing", points, trick: parts.join(" + "), combo: 1 + spins + flips + (state.grindTime > 0.4 ? 1 : 0) });
          state.grindTime = 0;
          state.grindFeature = null;
        }
      }
    }

    if (!state.grinding && !state.airborne && input.spaceReleased) {
      state.charging = 0;
    }
    setPose();
    return events.filter(Boolean);
  }

  function reset() {
    for (const body of ragdoll.bodies) {
      model.rig.add(body.part.object);
      body.part.object.position.copy(body.part.initialPosition);
      body.part.object.quaternion.copy(body.part.initialQuaternion);
      body.part.object.scale.copy(body.part.initialScale);
    }
    ragdoll.bodies.length = 0;
    ragdoll.joints.length = 0;
    ragdoll.connected.clear();
    Object.assign(state, createInitialState());
    state.y = terrain.heightAt(0, 0);
    state.speed = 9;
    model.root.rotation.set(0, 0, 0);
    model.rig.rotation.set(0, 0, 0);
    setPose();
  }

  setPose();
  function toggleStance() {
    state.switchStance = !state.switchStance;
    setPose();
    return state.switchStance;
  }
  return { model, state, update, jump, reset, toggleStance };
}

export { PLAYABLE_EDGE };
