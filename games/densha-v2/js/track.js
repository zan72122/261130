import * as THREE from 'three';

/**
 * Dual-stage miniature railway track:
 * - Loop A (Starter Oval, ~37.5 units): cozy loop passing right in front of the Station
 *   and across the village road crossing.
 * - Loop B (Expanded Grand Scenic Loop, ~76.5 units): matches concept-densha-v2.webp!
 *   Shares the exact junction J = (-5.5, -1.6) & tangent (-1, 0), plus the inner Station front,
 *   inner hairpin around the bakery, and lower-middle Arched Stone Bridge segment!
 *   Expands outward to wrap behind the Station & cottages, down the spruce-lined right edge,
 *   through the foreground Railroad Crossing, and over the Arched Stone Bridge!
 */

const RAIL_Y = 0.22;
const BRIDGE_PEAK_Y = 0.92;

// Build a dense arc-length lookup table for fast O(1) track sampling
class BakedLoop {
  constructor(controlPoints, samples = 720) {
    this.curve = new THREE.CatmullRomCurve3(controlPoints, true, 'centripetal', 0.5);
    this.samples = samples;
    this.points = [];
    this.tangents = [];
    this.lengths = [];

    const rawPts = this.curve.getPoints(samples);
    let total = 0;
    this.points.push(rawPts[0].clone());
    this.lengths.push(0);

    for (let i = 1; i <= samples; i++) {
      const p = rawPts[i % samples];
      total += p.distanceTo(rawPts[i - 1]);
      this.points.push(p.clone());
      this.lengths.push(total);
    }
    this.totalLength = total;

    // Precompute smooth tangents
    for (let i = 0; i <= samples; i++) {
      const prev = this.points[(i - 1 + samples) % samples];
      const next = this.points[(i + 1) % samples];
      const t = new THREE.Vector3().subVectors(next, prev).normalize();
      this.tangents.push(t);
    }

    // Build uniform-arc-length table for true O(1) lookup
    this.tableSize = 1024;
    this.uPoints = new Array(this.tableSize);
    this.uTangents = new Array(this.tableSize);
    let rawIdx = 0;
    for (let i = 0; i < this.tableSize; i++) {
      const target = (i / this.tableSize) * this.totalLength;
      while (rawIdx < samples - 1 && this.lengths[rawIdx + 1] < target) {
        rawIdx++;
      }
      const l0 = this.lengths[rawIdx];
      const l1 = this.lengths[rawIdx + 1];
      const alpha = l1 > l0 ? (target - l0) / (l1 - l0) : 0;
      this.uPoints[i] = new THREE.Vector3().lerpVectors(this.points[rawIdx], this.points[rawIdx + 1], alpha);
      this.uTangents[i] = new THREE.Vector3().lerpVectors(this.tangents[rawIdx], this.tangents[rawIdx + 1], alpha).normalize();
    }
  }

  sample(dist, outPos, outTan) {
    const len = this.totalLength;
    let d = dist % len;
    if (d < 0) d += len;
    const f = (d / len) * this.tableSize;
    const i0 = Math.floor(f) % this.tableSize;
    const i1 = (i0 + 1) % this.tableSize;
    const a = f - Math.floor(f);
    outPos.lerpVectors(this.uPoints[i0], this.uPoints[i1], a);
    outTan.lerpVectors(this.uTangents[i0], this.uTangents[i1], a).normalize();
  }

  findClosestDist(targetVec) {
    let bestIdx = 0;
    let bestD2 = Infinity;
    for (let i = 0; i < this.tableSize; i++) {
      const d2 = this.uPoints[i].distanceToSquared(targetVec);
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = i;
      }
    }
    return (bestIdx / this.tableSize) * this.totalLength;
  }
}

// Shared inner track control points (starting at junction J heading LEFT -> loops back to J)
// Shared path runs from (-5.4, +3.0) across bridge -> right hairpin -> Station front -> J (-5.4, -1.6)
function buildSharedInnerPoints(withBridgeLift) {
  const bY = withBridgeLift ? BRIDGE_PEAK_Y : RAIL_Y;
  const bMid = withBridgeLift ? (RAIL_Y + BRIDGE_PEAK_Y) * 0.55 : RAIL_Y;
  return [
    new THREE.Vector3(-5.5, bMid, 3.0),
    new THREE.Vector3(-3.0, bY, 3.05),   // Over the pond / Arched Stone Bridge!
    new THREE.Vector3(-0.3, bMid, 3.0),
    new THREE.Vector3(2.8, RAIL_Y, 2.95), // Village crossing / shop front
    new THREE.Vector3(5.6, RAIL_Y, 2.7),
    new THREE.Vector3(7.6, RAIL_Y, 1.55), // Inner hairpin around Bakery
    new THREE.Vector3(7.85, RAIL_Y, -0.1),
    new THREE.Vector3(6.2, RAIL_Y, -1.45),
    new THREE.Vector3(3.0, RAIL_Y, -1.62),
    new THREE.Vector3(-0.6, RAIL_Y, -1.62), // Right in front of Station platform!
    new THREE.Vector3(-3.6, RAIL_Y, -1.62),
  ];
}

function createLoopAPoints() {
  // Starts at Junction J = (-5.5, -1.62) heading LEFT into short starter left curve
  return [
    new THREE.Vector3(-5.5, RAIL_Y, -1.62), // Junction J (s = 0)
    new THREE.Vector3(-7.7, RAIL_Y, -0.95),
    new THREE.Vector3(-8.4, RAIL_Y, 0.72),
    new THREE.Vector3(-7.5, RAIL_Y, 2.38),
    ...buildSharedInnerPoints(false),
  ];
}

function createLoopBPoints() {
  // Starts at Junction J = (-5.5, -1.62) heading LEFT into grand outer scenic loop!
  return [
    new THREE.Vector3(-5.5, RAIL_Y, -1.62),  // Junction J (s = 0)
    new THREE.Vector3(-8.2, RAIL_Y + 0.14, -1.78), // Over upper-left stream bridge!
    new THREE.Vector3(-10.4, RAIL_Y, -3.15),
    new THREE.Vector3(-10.7, RAIL_Y, -5.55), // Far-left iconic steam-loco bend
    new THREE.Vector3(-8.6, RAIL_Y, -7.45),
    new THREE.Vector3(-4.5, RAIL_Y, -7.85),  // Behind cottages & station
    new THREE.Vector3(0.5, RAIL_Y, -7.85),
    new THREE.Vector3(5.2, RAIL_Y, -7.65),
    new THREE.Vector3(9.1, RAIL_Y, -6.2),    // Upper-right spruce bend
    new THREE.Vector3(10.9, RAIL_Y, -3.0),
    new THREE.Vector3(11.1, RAIL_Y, 1.4),    // Right outer straight
    new THREE.Vector3(10.3, RAIL_Y, 5.4),
    new THREE.Vector3(7.6, RAIL_Y, 7.65),    // Bottom-right corner
    new THREE.Vector3(3.6, RAIL_Y, 7.9),     // Foreground Railroad Crossing!
    new THREE.Vector3(-1.2, RAIL_Y, 7.9),    // Bottom foreground edge
    new THREE.Vector3(-6.0, RAIL_Y, 7.65),
    new THREE.Vector3(-9.3, RAIL_Y, 6.2),    // Bottom-left bend
    new THREE.Vector3(-9.9, RAIL_Y + 0.08, 4.15),
    new THREE.Vector3(-8.0, RAIL_Y + 0.25, 3.12),
    ...buildSharedInnerPoints(true),
  ];
}

// Build extruded 3D railway track meshes (gravel ballast + twin rails + instanced wooden sleepers)
function buildTrackVisuals(bakedLoop, textures, startDist = 0, endDist = null, skipBridgeBallast = false) {
  const group = new THREE.Group();
  const totalLen = bakedLoop.totalLength;
  const s0 = startDist;
  const s1 = endDist === null ? totalLen : endDist;
  const span = s1 - s0;
  const closed = endDist === null && startDist === 0;

  const segs = Math.max(24, Math.round(span * 4.5));
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const right = new THREE.Vector3();

  // Helper to build ribbon mesh from cross-section profile
  function buildRibbon(profile, material, uvScaleV = 0.5, skipPredicate = null) {
    const pCount = profile.length;
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    let ringIndex = 0;
    let prevValid = false;

    for (let i = 0; i <= segs; i++) {
      const dist = s0 + (i / segs) * span;
      bakedLoop.sample(dist, pos, tan);

      if (skipPredicate && skipPredicate(pos)) {
        prevValid = false;
        continue;
      }

      right.crossVectors(tan, up).normalize();
      const ringUp = new THREE.Vector3().crossVectors(right, tan).normalize();

      for (let j = 0; j < pCount; j++) {
        const [px, py, nx, ny, u] = profile[j];
        const vx = pos.x + right.x * px + ringUp.x * py;
        const vy = pos.y + right.y * px + ringUp.y * py;
        const vz = pos.z + right.z * px + ringUp.z * py;
        positions.push(vx, vy, vz);

        const nvec = new THREE.Vector3()
          .addScaledVector(right, nx)
          .addScaledVector(ringUp, ny)
          .normalize();
        normals.push(nvec.x, nvec.y, nvec.z);
        uvs.push(u, dist * uvScaleV);
      }

      if (prevValid) {
        const baseA = (ringIndex - 1) * pCount;
        const baseB = ringIndex * pCount;
        for (let j = 0; j < pCount - 1; j++) {
          indices.push(baseA + j, baseB + j, baseB + j + 1);
          indices.push(baseA + j, baseB + j + 1, baseA + j + 1);
        }
      }
      ringIndex++;
      prevValid = true;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    return mesh;
  }

  // 1. Crushed gravel ballast trapezoid bed
  const ballastMat = new THREE.MeshStandardMaterial({
    map: textures.ballast,
    roughness: 0.94,
    metalness: 0.02,
    color: 0xbcb5ab,
  });
  const ballastProfile = [
    [-0.64, -0.22, -0.7, 0.7, 0.0],
    [-0.44, -0.05, -0.2, 0.98, 0.25],
    [0.44, -0.05, 0.2, 0.98, 0.75],
    [0.64, -0.22, 0.7, 0.7, 1.0],
  ];
  const isOverWaterBridge = skipBridgeBallast
    ? (p) => p.y > RAIL_Y + 0.16 && p.x > -5.3 && p.x < -0.5 && p.z > 2.2
    : null;
  group.add(buildRibbon(ballastProfile, ballastMat, 0.22, isOverWaterBridge));

  // 2. Twin gleaming metallic rails
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xd0d6de,
    roughness: 0.24,
    metalness: 0.86,
  });
  const railHalfGauge = 0.27;
  for (const side of [-1, 1]) {
    const cx = side * railHalfGauge;
    const railProfile = [
      [cx - 0.036, 0.0, -1, 0, 0],
      [cx - 0.036, 0.068, -0.4, 0.9, 0.3],
      [cx + 0.036, 0.068, 0.4, 0.9, 0.7],
      [cx + 0.036, 0.0, 1, 0, 1],
    ];
    const railMesh = buildRibbon(railProfile, railMat, 0.5, null);
    railMesh.castShadow = true;
    group.add(railMesh);
  }

  // 3. Instanced dark wooden sleepers (ties)
  const sleeperSpacing = 0.28;
  const count = Math.floor(span / sleeperSpacing);
  const sleeperGeo = new THREE.BoxGeometry(0.84, 0.055, 0.11);
  const sleeperMat = new THREE.MeshStandardMaterial({
    color: 0x4b3524,
    roughness: 0.88,
    metalness: 0.04,
  });
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, count);
  sleepers.receiveShadow = true;
  sleepers.castShadow = false;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const dist = s0 + (i + 0.5) * (span / count);
    bakedLoop.sample(dist, pos, tan);
    dummy.position.set(pos.x, pos.y - 0.025, pos.z);
    dummy.lookAt(pos.x + tan.x, pos.y - 0.025 + tan.y, pos.z + tan.z);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);
  }
  sleepers.instanceMatrix.needsUpdate = true;
  group.add(sleepers);

  return group;
}

export class TrackSystem {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.loopA = new BakedLoop(createLoopAPoints(), 600);
    this.loopB = new BakedLoop(createLoopBPoints(), 960);

    // Key landmark distances on Loop A and Loop B
    this.stationPos = new THREE.Vector3(-1.5, RAIL_Y, -1.62);
    this.stationDistA = this.loopA.findClosestDist(this.stationPos);
    this.stationDistB = this.loopB.findClosestDist(this.stationPos);

    this.crossingInnerPos = new THREE.Vector3(3.4, RAIL_Y, 2.95);
    this.crossingOuterPos = new THREE.Vector3(3.6, RAIL_Y, 7.9);
    this.crossingInnerDistA = this.loopA.findClosestDist(this.crossingInnerPos);
    this.crossingInnerDistB = this.loopB.findClosestDist(this.crossingInnerPos);
    this.crossingOuterDistB = this.loopB.findClosestDist(this.crossingOuterPos);

    this.bridgeCenterPos = new THREE.Vector3(-3.0, BRIDGE_PEAK_Y, 3.05);

    // Build visual groups:
    // - Loop A full mesh (shown initially)
    // - Loop B full mesh (revealed cleanly when expanded at 24 cars!)
    this.meshA = buildTrackVisuals(this.loopA, textures, 0, null, false);
    this.meshB = buildTrackVisuals(this.loopB, textures, 0, null, true);

    this.root.add(this.meshA);
    this.meshB.visible = false;
    this.meshB.scale.set(1, 0.01, 1);
    this.root.add(this.meshB);

    // Lap-queue state for 100% seamless turnout transition from Loop A to Loop B
    this.expanded = false;
    this.expandVisualT = 0; // 0 -> 1 smooth pop-in of Loop B track
    this.oldTrackCleared = false;
    this.oldTrackFade = 1;

    // Lap history: each entry = { type: 'A'|'B', start: number, end: number }
    this.laps = [
      { type: 'A', start: -this.loopA.totalLength, end: 0 },
      { type: 'A', start: 0, end: this.loopA.totalLength },
    ];
    this.firstLoopBStart = Infinity;
  }

  getActiveLength() {
    return this.expanded ? this.loopB.totalLength : this.loopA.totalLength;
  }

  triggerExpansion(headWorldPos) {
    if (this.expanded) return null;
    this.expanded = true;
    this.meshB.visible = true;
    // Remap lap queue cleanly onto Loop B starting at the matching world position so even rapid tapping
    // immediately spreads all 24..50+ cars across the full grand multi-loop with zero overlap!
    const matchedDistB = headWorldPos ? this.loopB.findClosestDist(headWorldPos) : 0;
    const lenB = this.loopB.totalLength;
    this.laps = [
      { type: 'B', start: matchedDistB - lenB * 2, end: matchedDistB - lenB },
      { type: 'B', start: matchedDistB - lenB, end: matchedDistB },
      { type: 'B', start: matchedDistB, end: matchedDistB + lenB },
      { type: 'B', start: matchedDistB + lenB, end: matchedDistB + lenB * 2 },
    ];
    this.oldTrackCleared = true;
    return matchedDistB;
  }

  // Advance lap queue so headDist is always inside a valid lap
  ensureLapsForHead(headDist) {
    while (headDist >= this.laps[this.laps.length - 1].end) {
      const prevEnd = this.laps[this.laps.length - 1].end;
      const nextType = this.expanded ? 'B' : 'A';
      const len = nextType === 'B' ? this.loopB.totalLength : this.loopA.totalLength;
      if (nextType === 'B' && this.firstLoopBStart === Infinity) {
        this.firstLoopBStart = prevEnd;
      }
      this.laps.push({ type: nextType, start: prevEnd, end: prevEnd + len });
    }
  }

  // Prune old laps far behind the tail car
  pruneOldLaps(tailDist) {
    while (this.laps.length > 3 && this.laps[1].end < tailDist - 10) {
      this.laps.shift();
    }
    if (this.expanded && tailDist >= this.firstLoopBStart + 1.0 && !this.oldTrackCleared) {
      this.oldTrackCleared = true;
    }
  }

  // Sample exact 3D position & tangent at continuous cumulative distance `dist`
  sampleAtDistance(dist, outPos, outTan) {
    // Find lap containing `dist`
    for (let i = this.laps.length - 1; i >= 0; i--) {
      const lap = this.laps[i];
      if (dist >= lap.start && dist <= lap.end) {
        const local = dist - lap.start;
        if (lap.type === 'A') this.loopA.sample(local, outPos, outTan);
        else this.loopB.sample(local, outPos, outTan);
        return lap.type;
      }
    }
    // Fallback before earliest lap
    const first = this.laps[0];
    const loop = first.type === 'A' ? this.loopA : this.loopB;
    loop.sample(dist - first.start, outPos, outTan);
    return first.type;
  }

  // Check if any car on [tailDist, headDist] is near a specific world point (fast O(N_cars))
  isTrainNear(point, carPositions, radius) {
    const r2 = radius * radius;
    for (let i = 0; i < carPositions.length; i++) {
      const p = carPositions[i];
      const dx = p.x - point.x;
      const dz = p.z - point.z;
      if (dx * dx + dz * dz < r2) return true;
    }
    return false;
  }

  update(dt) {
    if (this.expanded && this.expandVisualT < 1) {
      this.expandVisualT = Math.min(1, this.expandVisualT + dt * 1.15);
      // Smooth elastic settle for newly built outer track
      const t = this.expandVisualT;
      const ease = 1 - Math.pow(1 - t, 3);
      this.meshB.scale.set(1, 0.02 + 0.98 * ease, 1);
    }

    if (this.oldTrackCleared && this.meshA.visible) {
      this.oldTrackFade = Math.max(0, this.oldTrackFade - dt * 1.2);
      this.meshA.position.y = -(1 - this.oldTrackFade) * 0.45;
      if (this.oldTrackFade <= 0) {
        this.meshA.visible = false;
      }
    }
  }
}

export { RAIL_Y, BRIDGE_PEAK_Y };
