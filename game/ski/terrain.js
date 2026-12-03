import * as THREE from "three";

const CHUNK_LENGTH = 140;
const WORLD_HALF_WIDTH = 56;
const TREE_AREA = 44;
const TREE_COUNT_PER_SIDE = 26;
const terrainMaterial = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.94,
  vertexColors: true,
  side: THREE.DoubleSide
});
const trunkGeometry = new THREE.CylinderGeometry(0.13, 0.23, 1, 5);
const pineGeometries = [
  new THREE.ConeGeometry(0.95, 1.65, 5),
  new THREE.ConeGeometry(0.73, 1.48, 5),
  new THREE.ConeGeometry(0.51, 1.28, 5)
];
const rockGeometry = new THREE.IcosahedronGeometry(1, 0);
const kickerGeometry = new THREE.BoxGeometry(4.2, 0.42, 4.7);
const RAIL_LENGTH = 14.2;
const railGeometry = new THREE.CylinderGeometry(0.065, 0.065, RAIL_LENGTH, 8);
const supportGeometry = new THREE.CylinderGeometry(0.055, 0.075, 0.94, 6);

const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x564f45, roughness: 1 });
const pineMaterial = new THREE.MeshStandardMaterial({ color: 0x25483f, roughness: 1 });
const rockMaterial = new THREE.MeshStandardMaterial({ color: 0x788791, roughness: 1, flatShading: true });
const kickerMaterial = new THREE.MeshStandardMaterial({ color: 0x9b7758, roughness: 0.88 });
const railMaterial = new THREE.MeshStandardMaterial({ color: 0x647780, metalness: 0.76, roughness: 0.31 });
const trackMaterial = new THREE.LineBasicMaterial({ color: 0x7fabb6, transparent: true, opacity: 0.62 });

function randomGenerator(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function placeInstance(mesh, index, x, y, z, scale, rotationY, randomTilt = 0) {
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Euler(randomTilt, rotationY, 0);
  const position = new THREE.Vector3(x, y, z);
  const size = new THREE.Vector3(scale.x, scale.y, scale.z);
  matrix.compose(position, new THREE.Quaternion().setFromEuler(rotation), size);
  mesh.setMatrixAt(index, matrix);
}

function createSnowGeometry(startZ, getHeight) {
  const columns = 34;
  const rows = 46;
  const positions = [];
  const colors = [];
  const indices = [];
  const lightColor = new THREE.Color(0xf4f8f6);
  const shadowColor = new THREE.Color(0xc9dce2);

  for (let row = 0; row <= rows; row += 1) {
    const z = (row / rows) * CHUNK_LENGTH;
    for (let column = 0; column <= columns; column += 1) {
      const x = -WORLD_HALF_WIDTH + (column / columns) * WORLD_HALF_WIDTH * 2;
      const worldZ = startZ + z;
      positions.push(x, getHeight(x, worldZ), z);
      const shade = THREE.MathUtils.clamp(
        0.89 + 0.065 * Math.sin(worldZ * 0.025 + x * 0.048) + 0.03 * Math.cos(x * 0.11),
        0.68,
        1
      );
      const vertexColor = shadowColor.clone().lerp(lightColor, shade);
      colors.push(vertexColor.r, vertexColor.g, vertexColor.b);
    }
  }

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const a = row * (columns + 1) + column;
      const b = a + columns + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function addTrees(group, startZ, getHeight, random) {
  const treesPerSide = TREE_COUNT_PER_SIDE;
  const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, treesPerSide * 2);
  const tiers = pineGeometries.map(
    (geometry) => new THREE.InstancedMesh(geometry, pineMaterial, treesPerSide * 2)
  );
  let index = 0;

  for (const side of [-1, 1]) {
    for (let treeIndex = 0; treeIndex < treesPerSide; treeIndex += 1) {
      const z = 5 + random() * (CHUNK_LENGTH - 10);
      const x = side * (TREE_AREA + random() * 15);
      const ground = getHeight(x, startZ + z);
      const height = 0.82 + random() * 0.65;
      const width = 0.8 + random() * 0.55;
      placeInstance(trunks, index, x, ground + 0.72 * height, z, { x: 0.72 * width, y: 1.48 * height, z: 0.72 * width }, random() * Math.PI * 2, (random() - 0.5) * 0.06);

      const tierSizes = [
        { y: ground + 1.05 * height, width: 1.12 * width, height: 1.08 * height },
        { y: ground + 1.52 * height, width: 0.88 * width, height: 0.97 * height },
        { y: ground + 1.98 * height, width: 0.63 * width, height: 0.82 * height }
      ];
      for (let tier = 0; tier < tiers.length; tier += 1) {
        const shape = tierSizes[tier];
        placeInstance(
          tiers[tier],
          index,
          x,
          shape.y,
          z,
          { x: shape.width, y: shape.height, z: shape.width },
          random() * Math.PI * 2,
          (random() - 0.5) * 0.05
        );
      }
      index += 1;
    }
  }

  trunks.count = index;
  trunks.instanceMatrix.needsUpdate = true;
  group.add(trunks, ...tiers);
  for (const mesh of tiers) {
    mesh.count = index;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  trunks.castShadow = true;
  trunks.receiveShadow = true;

  const rocks = new THREE.InstancedMesh(rockGeometry, rockMaterial, 22);
  for (let rockIndex = 0; rockIndex < 22; rockIndex += 1) {
    const side = random() < 0.5 ? -1 : 1;
    const x = side * (32 + random() * 22);
    const z = random() * CHUNK_LENGTH;
    const scale = 0.35 + random() * 1.1;
    placeInstance(
      rocks,
      rockIndex,
      x,
      getHeight(x, startZ + z) + scale * 0.55,
      z,
      { x: scale * 1.2, y: scale * 0.8, z: scale },
      random() * Math.PI * 2,
      random() * 0.3
    );
  }
  rocks.instanceMatrix.needsUpdate = true;
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  group.add(rocks);
}

function addRail(group, x, localZ, startZ, getHeight, features, random) {
  const z = startZ + localZ;
  const ground = getHeight(x, z);
  const railHeight = 1.05 + random() * 0.2;
  const rail = new THREE.Mesh(railGeometry, railMaterial);
  rail.rotation.x = Math.PI / 2;
  rail.position.set(x, ground + railHeight, localZ);
  rail.castShadow = true;
  rail.receiveShadow = true;
  group.add(rail);

  for (const offset of [-5.2, 5.2]) {
    const support = new THREE.Mesh(supportGeometry, kickerMaterial);
    support.position.set(x, ground + railHeight * 0.5, localZ + offset);
    support.castShadow = true;
    group.add(support);
  }

  features.push({ type: "rail", x, z, y: ground + railHeight + 0.1, length: RAIL_LENGTH });
}

function addKicker(group, x, localZ, startZ, getHeight, features, random) {
  const z = startZ + localZ;
  const ground = getHeight(x, z);
  const kicker = new THREE.Mesh(kickerGeometry, kickerMaterial);
  kicker.rotation.x = -0.16 - random() * 0.07;
  kicker.position.set(x, ground + 0.28, localZ);
  kicker.castShadow = true;
  kicker.receiveShadow = true;
  group.add(kicker);
  features.push({ type: "kicker", x, z: z + 1.3, y: ground + 0.65, length: 5.2, used: false });
}

function createChunk(startZ, getHeight) {
  const random = randomGenerator(Math.floor(startZ * 17 + 781));
  const group = new THREE.Group();
  group.position.z = startZ;
  const snow = new THREE.Mesh(createSnowGeometry(startZ, getHeight), terrainMaterial);
  snow.receiveShadow = true;
  group.add(snow);
  addTrees(group, startZ, getHeight, random);

  const features = [];
  const parkStart = 21 + random() * 30;
  if (random() > 0.18) {
    addKicker(group, (random() - 0.5) * 32, parkStart, startZ, getHeight, features, random);
  }
  if (random() > 0.15) {
    addRail(group, (random() - 0.5) * 34, parkStart + 25 + random() * 35, startZ, getHeight, features, random);
  }
  if (random() > 0.48) {
    addRail(group, (random() - 0.5) * 32, parkStart + 70, startZ, getHeight, features, random);
  }

  return { startZ, endZ: startZ + CHUNK_LENGTH, group, snow, features };
}

export function createTerrain(scene) {
  const chunks = new Map();
  const trackPairs = [];
  const trackLines = [];
  let lastTrackZ = -Infinity;

  function heightAt(x, z) {
    const bowlCenter = 7 * Math.sin(z * 0.0045);
    const bowl = -2.3 * Math.exp(-((x - bowlCenter) ** 2) / 720) - 0.00011 * x * x;
    const rollers = 0.9 * Math.sin(z * 0.026 + x * 0.035) + 0.52 * Math.sin(z * 0.057 - x * 0.018);
    const ridge = 0.62 * Math.sin(x * 0.08 + z * 0.009);
    const fallLine = 27 - z * 0.055;
    return fallLine + bowl + rollers + ridge;
  }

  function ensureChunks(playerZ) {
    const first = Math.floor(playerZ / CHUNK_LENGTH) - 1;
    const last = first + 5;

    for (let chunkIndex = first; chunkIndex <= last; chunkIndex += 1) {
      if (!chunks.has(chunkIndex)) {
        const chunk = createChunk(chunkIndex * CHUNK_LENGTH, heightAt);
        chunks.set(chunkIndex, chunk);
        scene.add(chunk.group);
      }
    }

    for (const [chunkIndex, chunk] of chunks) {
      if (chunk.endZ < playerZ - CHUNK_LENGTH) {
        scene.remove(chunk.group);
        chunk.snow.geometry.dispose();
        for (const child of chunk.group.children) {
          if (child.isInstancedMesh || child.isMesh) child.dispose?.();
        }
        chunks.delete(chunkIndex);
      }
    }

    let tracksTrimmed = false;
    while (trackPairs.length && trackPairs[0].left.z < playerZ - 520) {
      trackPairs.shift();
      tracksTrimmed = true;
    }
    if (tracksTrimmed) {
      updateTracks();
    }
  }

  function updateTracks() {
    if (!trackPairs.length) return;
    const leftPoints = trackPairs.map(({ left }) => left);
    const rightPoints = trackPairs.map(({ right }) => right);

    for (let index = 0; index < 2; index += 1) {
      const oldLine = trackLines[index];
      if (oldLine) {
        scene.remove(oldLine);
        oldLine.geometry.dispose();
      }
      const points = index === 0 ? leftPoints : rightPoints;
      const geometry = new THREE.BufferGeometry().setFromPoints(points);
      const line = new THREE.Line(geometry, trackMaterial);
      line.frustumCulled = false;
      scene.add(line);
      trackLines[index] = line;
    }
  }

  function addTrackPair(left, right) {
    if (left.z - lastTrackZ < 1.25) return;
    trackPairs.push({ left: left.clone(), right: right.clone() });
    lastTrackZ = left.z;
    if (trackPairs.length % 3 === 0) updateTracks();
  }

  function nearbyFeatures(x, z, radius = 12) {
    const found = [];
    for (const chunk of chunks.values()) {
      if (chunk.endZ < z - radius || chunk.startZ > z + radius) continue;
      for (const feature of chunk.features) {
        if (Math.abs(feature.z - z) <= radius && Math.abs(feature.x - x) <= radius + 3) {
          found.push(feature);
        }
      }
    }
    return found;
  }

  function resetTracks() {
    trackPairs.length = 0;
    lastTrackZ = -Infinity;
    for (const line of trackLines) {
      if (!line) continue;
      scene.remove(line);
      line.geometry.dispose();
    }
    trackLines.length = 0;
  }

  function reset() {
    resetTracks();
    for (const chunk of chunks.values()) {
      for (const feature of chunk.features) {
        feature.used = false;
      }
    }
  }

  return {
    heightAt,
    update: ensureChunks,
    nearbyFeatures,
    addTrackPair,
    resetTracks,
    reset
  };
}
