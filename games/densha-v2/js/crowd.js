import * as THREE from 'three';

function buildPerson(coatColor, hatColor = null, scale = 1.0, hasFlag = false, hasBaton = false) {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf7cfa8, roughness: 0.65 });
  const coatMat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.58 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x383e48, roughness: 0.72 });

  // Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.22, 8), coatMat);
  torso.position.y = 0.22;
  torso.castShadow = true;
  g.add(torso);

  // Legs
  for (const lx of [-0.032, 0.032]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.024, 0.13, 6), legMat);
    leg.position.set(lx, 0.065, 0);
    g.add(leg);
  }

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), skinMat);
  head.position.y = 0.39;
  head.castShadow = true;
  g.add(head);

  // Hair or peaked cap
  if (hatColor !== null) {
    const hatMat = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.55 });
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.076, 0.05, 10), hatMat);
    hat.position.y = 0.445;
    g.add(hat);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.014, 10), hatMat);
    brim.position.set(0, 0.425, 0.015);
    g.add(brim);
  }

  // Articulated arms for waving!
  const armGeo = new THREE.CylinderGeometry(0.02, 0.018, 0.16, 6);
  armGeo.translate(0, -0.07, 0);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.08, 0.31, 0);
  leftArm.add(new THREE.Mesh(armGeo, coatMat));
  g.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.08, 0.31, 0);
  rightArm.add(new THREE.Mesh(armGeo, coatMat));

  if (hasFlag) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, 0.28, 6),
      new THREE.MeshStandardMaterial({ color: 0xe6d5b8, roughness: 0.6 })
    );
    pole.position.set(0, -0.14, 0.09);
    pole.rotation.x = Math.PI / 2;
    rightArm.add(pole);
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(0.015, 0.12, 0.16),
      new THREE.MeshStandardMaterial({
        color: 0x32b858,
        emissive: new THREE.Color(0x1f803c),
        emissiveIntensity: 0.3,
      })
    );
    flag.position.set(0, -0.14, 0.2);
    rightArm.add(flag);
  }

  if (hasBaton) {
    const baton = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.22, 8),
      new THREE.MeshStandardMaterial({
        color: 0xff4238,
        emissive: new THREE.Color(0xff3322),
        emissiveIntensity: 0.9,
      })
    );
    baton.position.set(0, -0.18, 0.05);
    baton.rotation.x = 0.5;
    rightArm.add(baton);
  }

  g.add(rightArm);
  g.scale.setScalar(scale);

  return { group: g, leftArm, rightArm };
}

function buildToyCar(color, glowTexture) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.18 });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0xd8ecf8, roughness: 0.18, metalness: 0.35 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x222428, roughness: 0.7 });

  const lower = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.84), bodyMat);
  lower.position.y = 0.16;
  lower.castShadow = true;
  g.add(lower);

  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.17, 0.44), bodyMat);
  upper.position.set(0, 0.31, -0.04);
  upper.castShadow = true;
  g.add(upper);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.415, 0.12, 0.38), cabinMat);
  glass.position.set(0, 0.31, -0.04);
  g.add(glass);

  const wGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.06, 10);
  wGeo.rotateZ(Math.PI / 2);
  for (const wx of [-0.23, 0.23]) {
    for (const wz of [-0.24, 0.24]) {
      const w = new THREE.Mesh(wGeo, wheelMat);
      w.position.set(wx, 0.085, wz);
      g.add(w);
    }
  }

  // Headlights (brighten at dusk/night)
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff8d8,
    emissive: new THREE.Color(0xffe084),
    emissiveIntensity: 0.15,
  });
  for (const hx of [-0.14, 0.14]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), headMat);
    hl.position.set(hx, 0.17, 0.425);
    g.add(hl);
  }

  const haloMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: 0xffe49c,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.position.set(0, 0.18, 0.56);
  halo.scale.set(0.65, 0.4, 1);
  g.add(halo);

  return { group: g, headMat, haloMat };
}

export class CrowdSystem {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.stationPeople = [];
    this.stationmaster = null;
    this.crossings = [];
    this.roadCars = [];
    this.families = [];
    this.outerCrossingActive = false;

    this._buildStationPeople();
    this._buildCrossings();
    this._buildRoadCars();
    this._buildFamilies();
  }

  _buildStationPeople() {
    // 1. Stationmaster in navy uniform with green departure flag
    const sm = buildPerson(0x23385c, 0x1a2842, 1.15, true, false);
    sm.group.position.set(0.55, 0.24, -2.28);
    sm.group.rotation.y = 0; // facing +Z toward the track!
    this.root.add(sm.group);
    this.stationmaster = {
      ...sm,
      baseY: 0.24,
      signalTimer: 0,
    };

    // 2. Station Platform Crowd (first 6 immediately visible, 6 more arrive at 8 cars!)
    const coatPalette = [
      0xe84855, 0x3b82c4, 0xf2be36, 0x3aa361, 0x9b5de5, 0xf27d3b,
      0xe86ca0, 0x269b98, 0xd45238, 0x5c7bd6, 0x62a840, 0xe8a238,
    ];
    const hatPalette = [0x5c3e26, 0x2c2e34, 0xe8d5b0, 0xb83c36, 0x325b8c, 0x7c4f32];
    const xs = [-3.9, -3.2, -2.4, -1.7, -0.8, -0.1, -3.55, -2.8, -2.05, -1.25, -0.45, 1.25];
    const zs = [-2.34, -2.55, -2.32, -2.52, -2.35, -2.58, -2.72, -2.7, -2.68, -2.74, -2.68, -2.45];

    for (let i = 0; i < 12; i++) {
      const p = buildPerson(coatPalette[i], hatPalette[i % hatPalette.length], 0.92 + (i % 3) * 0.1, false, false);
      p.group.position.set(xs[i], 0.24, zs[i]);
      p.group.visible = i < 6;
      this.root.add(p.group);
      this.stationPeople.push({
        ...p,
        baseX: xs[i],
        baseZ: zs[i],
        baseY: 0.24,
        phase: i * 1.15,
        stageRequired: i < 6 ? 0 : 8,
        partnerIdx: i % 2 === 0 ? i + 1 : i - 1,
      });
    }
  }

  _createCrossingUnit(x, z, initiallyActive) {
    const unit = new THREE.Group();
    unit.position.set(x, 0.08, z);
    unit.visible = initiallyActive;

    const postMat = new THREE.MeshStandardMaterial({ color: 0x33373d, roughness: 0.5, metalness: 0.6 });
    const barMat = new THREE.MeshStandardMaterial({ map: this.textures.crossingBar, roughness: 0.45 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf7f4eb, roughness: 0.5 });

    const barriers = [];
    const lamps = [];

    // Two gates straddling the track on opposite road sides
    for (const side of [-1, 1]) {
      const postX = side * 1.08;
      const postZ = side * 0.72;

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.08, 8), postMat);
      post.position.set(postX, 0.54, postZ);
      post.castShadow = true;
      unit.add(post);

      // X-shaped crossbuck sign (purely geometric, zero text!)
      const xbGroup = new THREE.Group();
      xbGroup.position.set(postX, 0.95, postZ);
      for (const rot of [0.65, -0.65]) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.075, 0.03), whiteMat);
        slat.rotation.z = rot;
        xbGroup.add(slat);
      }
      unit.add(xbGroup);

      // Alternating red warning lights
      for (const lx of [-0.11, 0.11]) {
        const lMat = new THREE.MeshStandardMaterial({
          color: 0x521614,
          emissive: new THREE.Color(0xff2818),
          emissiveIntensity: 0.0,
        });
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), lMat);
        bulb.position.set(postX + lx, 0.74, postZ + side * 0.06);
        unit.add(bulb);

        const haloMat = new THREE.SpriteMaterial({
          map: this.textures.glow,
          color: 0xff3b28,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const halo = new THREE.Sprite(haloMat);
        halo.position.copy(bulb.position);
        halo.scale.set(0.55, 0.55, 1);
        unit.add(halo);
        lamps.push({ mat: lMat, haloMat, phase: lx > 0 ? 0 : Math.PI });
      }

      // Pivoting boom barrier bar
      const pivot = new THREE.Group();
      pivot.position.set(postX, 0.44, postZ);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.065, 0.055), barMat);
      bar.position.x = -side * 0.96;
      bar.castShadow = true;
      pivot.add(bar);
      unit.add(pivot);
      barriers.push({ pivot, side });
    }

    // Crossing Guard (踏切の見張り) standing beside the gate!
    const guard = buildPerson(0xf2c929, 0x25406b, 1.08, false, true);
    guard.group.position.set(-1.38, 0.0, 0.92);
    guard.group.rotation.y = 0.6;
    unit.add(guard.group);

    this.root.add(unit);
    return {
      group: unit,
      pos: new THREE.Vector3(x, 0.2, z),
      barriers,
      lamps,
      guard,
      active: initiallyActive,
      closed: false,
      gateAngle: 1.25, // 1.25 rad = raised, 0 = closed
      justClosed: false,
    };
  }

  _buildCrossings() {
    // Crossing 0: inner road crossing (active from Car 1)
    this.crossings.push(this._createCrossingUnit(3.55, 2.95, true));
    // Crossing 1: foreground outer crossing (activates at 24 cars, exact spot from concept-densha-v2.webp!)
    this.crossings.push(this._createCrossingUnit(3.55, 7.9, false));
  }

  _buildRoadCars() {
    // Cute glossy miniature cars (cobalt blue & crimson red — straight from concept-densha-v2.webp!)
    const configs = [
      { color: 0x2574cc, laneX: 3.12, z: 5.5, dir: -1, speed: 1.55 },
      { color: 0xd9362e, laneX: 3.98, z: 6.4, dir: 1, speed: 1.45 },
      { color: 0xf0be2e, laneX: 3.12, z: 9.2, dir: -1, speed: 1.4 },
    ];
    for (const cfg of configs) {
      const car = buildToyCar(cfg.color, this.textures.glow);
      car.group.position.set(cfg.laneX, 0.11, cfg.z);
      car.group.rotation.y = cfg.dir > 0 ? 0 : Math.PI;
      this.root.add(car.group);
      this.roadCars.push({
        ...car,
        laneX: cfg.laneX,
        z: cfg.z,
        dir: cfg.dir,
        speed: cfg.speed,
        curSpeed: cfg.speed,
      });
    }
  }

  _buildFamilies() {
    // Moving-in families who walk from the station plaza to newly built houses & settle in!
    const familySpecs = [
      {
        stageRequired: 16,
        homePos: new THREE.Vector3(-4.0, 0.08, -4.1),
        colors: [0xd94848, 0x3b78b8, 0xf2c938],
      },
      {
        stageRequired: 16,
        homePos: new THREE.Vector3(3.0, 0.08, -3.55),
        colors: [0x3aa366, 0x8a54ba, 0xf27d3b],
      },
      {
        stageRequired: 20,
        homePos: new THREE.Vector3(5.1, 0.08, -3.75),
        colors: [0xe86c98, 0x2a8f8c, 0xf7d046],
      },
      {
        stageRequired: 28,
        homePos: new THREE.Vector3(6.35, 0.08, -3.5),
        colors: [0x9b6bd4, 0xf0be36, 0xe86858],
      },
      {
        stageRequired: 36,
        homePos: new THREE.Vector3(1.1, 0.08, -4.35),
        colors: [0x3b6cb8, 0xe86838, 0x5cb848],
      },
      {
        stageRequired: 36,
        homePos: new THREE.Vector3(5.1, 0.08, 3.9),
        colors: [0xe84855, 0x38a3a5, 0xffbe3b],
      },
    ];

    for (let f = 0; f < familySpecs.length; f++) {
      const spec = familySpecs[f];
      const members = [];
      for (let m = 0; m < 3; m++) {
        const sc = m === 2 ? 0.68 : 0.96; // 2 parents + 1 child!
        const p = buildPerson(spec.colors[m], m === 0 ? 0x5c3e26 : null, sc, false, false);
        p.group.visible = false;
        p.group.position.set(-1.3 + m * 0.3, 0.1, -2.9);
        this.root.add(p.group);
        members.push({
          ...p,
          offset: new THREE.Vector3((m - 1) * 0.36, 0, (m % 2) * 0.24),
        });
      }
      this.families.push({
        stageRequired: spec.stageRequired,
        homePos: spec.homePos,
        startPos: new THREE.Vector3(-1.3, 0.1, -2.9),
        members,
        active: false,
        walkT: 0,
        phase: f * 1.9,
      });
    }
  }

  activateOuterCrossing() {
    if (this.outerCrossingActive) return;
    this.outerCrossingActive = true;
    this.crossings[1].active = true;
    this.crossings[1].group.visible = true;
  }

  applyMilestones(carCount) {
    for (let i = 0; i < this.stationPeople.length; i++) {
      const p = this.stationPeople[i];
      if (carCount >= p.stageRequired) p.group.visible = true;
    }
    for (let i = 0; i < this.families.length; i++) {
      const fam = this.families[i];
      if (carCount >= fam.stageRequired && !fam.active) {
        fam.active = true;
        fam.members.forEach((m) => (m.group.visible = true));
      }
    }
  }

  triggerDepartureSignal() {
    this.stationmaster.signalTimer = 3.5;
  }

  setNightLevel(nightFactor, duskFactor) {
    const glow = Math.min(1, duskFactor * 0.5 + nightFactor * 1.0);
    for (let i = 0; i < this.roadCars.length; i++) {
      this.roadCars[i].headMat.emissiveIntensity = 0.15 + glow * 2.4;
      this.roadCars[i].haloMat.opacity = glow * 0.72;
    }
  }

  update(dt, time, trainInfo, trackSystem) {
    const { locoPos, carPositions, celebrating, atStation } = trainInfo;
    const stationCenter = trackSystem.stationPos;
    const locoDistToStation = locoPos.distanceTo(stationCenter);
    const trainNearStation = locoDistToStation < 4.8 || atStation;

    // 1. Stationmaster animation
    const sm = this.stationmaster;
    if (sm.signalTimer > 0) sm.signalTimer -= dt;
    const smActive = celebrating || atStation || sm.signalTimer > 0 || trainNearStation;
    if (smActive) {
      sm.rightArm.rotation.z = -2.35 + Math.sin(time * 10.5) * 0.55;
      sm.leftArm.rotation.z = celebrating ? 2.4 + Math.cos(time * 9) * 0.35 : 0.25;
      sm.group.position.y = sm.baseY + (celebrating ? Math.abs(Math.sin(time * 9)) * 0.16 : 0);
    } else {
      sm.rightArm.rotation.z = THREE.MathUtils.lerp(sm.rightArm.rotation.z, -0.35, dt * 6);
      sm.leftArm.rotation.z = THREE.MathUtils.lerp(sm.leftArm.rotation.z, 0.15, dt * 6);
      sm.group.position.y = sm.baseY;
    }

    // 2. Station people (wave at train, chat with each other, jump during Celebration Lap!)
    for (let i = 0; i < this.stationPeople.length; i++) {
      const p = this.stationPeople[i];
      if (!p.group.visible) continue;
      if (trainNearStation || celebrating) {
        // Face approaching locomotive and wave cheerfully!
        const dx = locoPos.x - p.group.position.x;
        const dz = locoPos.z - p.group.position.z;
        p.group.rotation.y = Math.atan2(dx, dz);
        const wave = Math.sin(time * 11 + p.phase);
        p.rightArm.rotation.z = -2.45 + wave * 0.45;
        p.leftArm.rotation.z = 2.45 - wave * 0.45;
        const hopAmp = celebrating ? 0.17 : 0.06;
        p.group.position.y = p.baseY + Math.abs(Math.sin(time * 7.5 + p.phase)) * hopAmp;
      } else if (sm.signalTimer > 0) {
        // Turn to acknowledge the Stationmaster!
        p.group.rotation.y = Math.atan2(sm.group.position.x - p.baseX, sm.group.position.z - p.baseZ);
        p.rightArm.rotation.z = -2.1 + Math.sin(time * 8 + p.phase) * 0.3;
        p.leftArm.rotation.z = 0.2;
        p.group.position.y = p.baseY;
      } else {
        // Cozy idle chatting in pairs!
        const partner = this.stationPeople[p.partnerIdx];
        if (partner && partner.group.visible) {
          p.group.rotation.y = Math.atan2(partner.baseX - p.baseX, partner.baseZ - p.baseZ) + Math.sin(time * 0.9 + p.phase) * 0.2;
        }
        p.rightArm.rotation.z = -0.25 + Math.sin(time * 2.5 + p.phase) * 0.15;
        p.leftArm.rotation.z = 0.25 - Math.cos(time * 2.2 + p.phase) * 0.15;
        p.group.position.y = p.baseY;
      }
    }

    // 3. Railroad Crossings (detect approaching/passing cars, lower gates, blink lamps, wave guard baton!)
    let anyCrossingJustClosed = false;
    for (let c = 0; c < this.crossings.length; c++) {
      const cr = this.crossings[c];
      if (!cr.active) continue;

      const near = trackSystem.isTrainNear(cr.pos, carPositions, 3.1);
      const wasClosed = cr.closed;
      cr.closed = near;
      cr.justClosed = near && !wasClosed;
      if (cr.justClosed) anyCrossingJustClosed = true;

      const targetAngle = cr.closed ? 0.0 : 1.28;
      cr.gateAngle = THREE.MathUtils.lerp(cr.gateAngle, targetAngle, Math.min(1, dt * 6.5));
      for (let b = 0; b < cr.barriers.length; b++) {
        const bar = cr.barriers[b];
        bar.pivot.rotation.z = -bar.side * cr.gateAngle;
      }

      // Alternating red crossbuck lights
      for (let l = 0; l < cr.lamps.length; l++) {
        const lamp = cr.lamps[l];
        if (cr.closed) {
          const pulse = Math.sin(time * 12 + lamp.phase) > 0 ? 1 : 0;
          lamp.mat.emissiveIntensity = pulse * 2.4;
          lamp.haloMat.opacity = pulse * 0.85;
        } else {
          lamp.mat.emissiveIntensity = 0;
          lamp.haloMat.opacity = 0;
        }
      }

      // Crossing Guard waves glowing red baton when closed, waves cars on when open
      if (cr.closed) {
        cr.guard.rightArm.rotation.z = -2.2 + Math.sin(time * 9.5) * 0.5;
        cr.guard.leftArm.rotation.z = 0.4;
      } else {
        cr.guard.rightArm.rotation.z = THREE.MathUtils.lerp(cr.guard.rightArm.rotation.z, -0.5, dt * 5);
        cr.guard.leftArm.rotation.z = 0.2;
      }
    }

    // 4. Waiting & Driving Toy Cars on the Country Road
    for (let i = 0; i < this.roadCars.length; i++) {
      const car = this.roadCars[i];
      let mustStop = false;

      // Stop cleanly before any closed crossing gate ahead of the car
      for (let c = 0; c < this.crossings.length; c++) {
        const cr = this.crossings[c];
        if (!cr.active || !cr.closed) continue;
        const distAhead = (cr.pos.z - car.z) * car.dir;
        if (distAhead > 0.75 && distAhead < 2.25) {
          mustStop = true;
        }
      }

      // Also keep gentle spacing from another car in the same lane
      for (let j = 0; j < this.roadCars.length; j++) {
        if (i === j) continue;
        const other = this.roadCars[j];
        if (Math.abs(other.laneX - car.laneX) < 0.25 && other.dir === car.dir) {
          const gap = (other.z - car.z) * car.dir;
          if (gap > 0 && gap < 1.35) mustStop = true;
        }
      }

      const targetSpeed = mustStop ? 0 : car.speed;
      car.curSpeed = THREE.MathUtils.lerp(car.curSpeed, targetSpeed, Math.min(1, dt * 7));
      car.z += car.dir * car.curSpeed * dt;

      // Wrap smoothly at road ends
      if (car.dir < 0 && car.z < 1.35) {
        car.z = 9.95;
      } else if (car.dir > 0 && car.z > 10.1) {
        car.z = 1.45;
      }
      car.group.position.set(car.laneX, 0.11 + Math.sin(time * 14 + i) * 0.005 * (car.curSpeed > 0.2 ? 1 : 0), car.z);
    }

    // 5. Moving-in Families walking to new cottages & waving to neighbors/train!
    for (let f = 0; f < this.families.length; f++) {
      const fam = this.families[f];
      if (!fam.active) continue;
      if (fam.walkT < 1) {
        fam.walkT = Math.min(1, fam.walkT + dt * 0.22);
      }
      const ease = fam.walkT < 1 ? fam.walkT * fam.walkT * (3 - 2 * fam.walkT) : 1;
      const basePos = new THREE.Vector3().lerpVectors(fam.startPos, fam.homePos, ease);
      const trainNearHome = locoPos.distanceTo(basePos) < 4.5 || celebrating;

      for (let m = 0; m < fam.members.length; m++) {
        const mem = fam.members[m];
        mem.group.position.set(
          basePos.x + mem.offset.x,
          basePos.y + (fam.walkT < 1 ? Math.abs(Math.sin(time * 10 + m)) * 0.07 : 0),
          basePos.z + mem.offset.z
        );
        if (fam.walkT < 1) {
          mem.group.rotation.y = Math.atan2(fam.homePos.x - fam.startPos.x, fam.homePos.z - fam.startPos.z);
          mem.rightArm.rotation.z = -0.5 + Math.sin(time * 10 + m) * 0.4;
          mem.leftArm.rotation.z = 0.5 - Math.sin(time * 10 + m) * 0.4;
        } else if (trainNearHome) {
          mem.group.rotation.y = Math.atan2(locoPos.x - mem.group.position.x, locoPos.z - mem.group.position.z);
          mem.rightArm.rotation.z = -2.4 + Math.sin(time * 10 + fam.phase + m) * 0.4;
          mem.leftArm.rotation.z = 2.4 - Math.sin(time * 10 + fam.phase + m) * 0.4;
          mem.group.position.y = basePos.y + Math.abs(Math.sin(time * 7 + m)) * 0.08;
        } else {
          // Chatting happily in their new front yard
          mem.group.rotation.y = Math.sin(time * 0.7 + fam.phase + m * 2) * 1.4;
          mem.rightArm.rotation.z = -0.3 + Math.sin(time * 2.2 + m) * 0.18;
          mem.leftArm.rotation.z = 0.3 - Math.cos(time * 2.0 + m) * 0.18;
        }
      }
    }

    return { anyCrossingJustClosed };
  }
}
