import * as THREE from 'three';
import { RAIL_Y, BRIDGE_PEAK_Y } from './track.js';

function randSeed(i) {
  const x = Math.sin(i * 91.3458 + 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

export class DioramaWorld {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.swayingTrees = [];
    this.windowMats = [];
    this.lampHalos = [];
    this.chimneySpots = [];
    this.lanternStrings = [];
    this.popObjects = []; // { obj, targetScale, progress, active, delay, onReady }
    this.stationHitTarget = null;
    this.stationHitObjects = [];
    this.clockHands = null;
    this.towerClockHands = [];
    this.schoolBell = null;
    this.festivalFlags = [];
    this.stationPulseT = 0;
    this.waterTime = 0;

    this._buildWorkbenchAndProps();
    this._buildBoardAndTerrain();
    this._buildWaterAndBoat();
    this._buildBridges();
    this._buildRoads();
    this._buildStations();
    this._buildTownBuildings();
    this._buildTreesAndFlowers();
    this._buildStreetLamps();
    this._buildFestivalLanterns();
  }

  _registerPopObject(obj, initiallyActive = false, onReady = null) {
    obj.visible = initiallyActive;
    const baseScale = obj.scale.clone();
    if (!initiallyActive) obj.scale.set(0.001, 0.001, 0.001);
    const entry = {
      obj,
      baseScale,
      progress: initiallyActive ? 1 : 0,
      active: initiallyActive,
      onReady,
      firedReady: initiallyActive,
    };
    this.popObjects.push(entry);
    return entry;
  }

  _activatePop(entry) {
    if (!entry || entry.active) return;
    entry.active = true;
    entry.obj.visible = true;
  }

  _buildWorkbenchAndProps() {
    // Large sunlit wooden workbench table surrounding the diorama board
    const tableGeo = new THREE.PlaneGeometry(88, 72);
    tableGeo.rotateX(-Math.PI / 2);
    const tableMat = new THREE.MeshStandardMaterial({
      map: this.textures.workbench,
      roughness: 0.78,
      metalness: 0.04,
      color: 0xd9b890,
    });
    const table = new THREE.Mesh(tableGeo, tableMat);
    table.position.y = -0.82;
    table.receiveShadow = true;
    this.root.add(table);

    // Out-of-focus miniature hobbyist props on the table edges (just like concept-densha-v2.webp!)
    const capMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.45 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x3b332d, roughness: 0.25, metalness: 0.1 });

    const bottles = [
      { x: -13.9, z: 6.4, color: 0x2659a8, h: 1.55, r: 0.52 },
      { x: -13.4, z: 8.1, color: 0x2c6e3c, h: 1.65, r: 0.52 },
      { x: -14.4, z: 9.2, color: 0x8c4724, h: 1.5, r: 0.5 },
      { x: 14.2, z: -7.0, color: 0xe8b526, h: 1.5, r: 0.48 },
      { x: 14.8, z: -5.2, color: 0xc8322c, h: 1.45, r: 0.48 },
    ];
    for (const b of bottles) {
      const bg = new THREE.Group();
      bg.position.set(b.x, -0.82, b.z);
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(b.r, b.r * 1.05, b.h, 14),
        new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.35 })
      );
      body.position.y = b.h * 0.5;
      body.castShadow = true;
      bg.add(body);

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.52, b.r * 0.6, 0.35, 12), capMat);
      neck.position.y = b.h + 0.16;
      bg.add(neck);
      this.root.add(bg);
    }

    // Hobby craft knife & tweezers on bottom-right tabletop
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd2da, roughness: 0.24, metalness: 0.88 });
    const knife = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 4.2, 10), metalMat);
    knife.rotation.z = Math.PI / 2;
    knife.rotation.y = 0.52;
    knife.position.set(14.8, -0.71, 9.2);
    knife.castShadow = true;
    this.root.add(knife);

    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.85, 4), glassMat);
    blade.rotation.z = -Math.PI / 2;
    blade.rotation.y = 0.52;
    blade.position.set(12.9, -0.71, 8.1);
    this.root.add(blade);

    // Loose spare miniature moss tufts & model pines on the workbench periphery
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x567a2c, roughness: 0.92 });
    for (const [tx, tz, tr] of [
      [14.2, 6.2, 0.55],
      [15.6, 4.4, 0.42],
      [-14.6, -7.8, 0.5],
      [-16.0, 4.5, 0.45],
    ]) {
      const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(tr, 1), mossMat);
      tuft.scale.set(1.2, 0.6, 1.1);
      tuft.position.set(tx, -0.66, tz);
      tuft.castShadow = true;
      this.root.add(tuft);
    }
  }

  _buildBoardAndTerrain() {
    // Hollow wooden diorama border walls + recessed bottom floor (so carved pond & stream shine through!)
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x5c422c,
      roughness: 0.85,
      metalness: 0.04,
    });
    const baseBottom = new THREE.Mesh(new THREE.BoxGeometry(26.4, 0.3, 20.6), frameMat);
    baseBottom.position.y = -0.72;
    baseBottom.receiveShadow = true;
    this.root.add(baseBottom);

    // 4 beveled wooden border rails framing the grass diorama board
    const railH = 0.86;
    const railY = -0.39;
    const northSouth = new THREE.BoxGeometry(26.4, railH, 0.36);
    const eastWest = new THREE.BoxGeometry(0.36, railH, 20.6);
    for (const rz of [-10.12, 10.12]) {
      const r = new THREE.Mesh(northSouth, frameMat);
      r.position.set(0, railY, rz);
      r.castShadow = true;
      r.receiveShadow = true;
      this.root.add(r);
    }
    for (const rx of [-13.02, 13.02]) {
      const r = new THREE.Mesh(eastWest, frameMat);
      r.position.set(rx, railY, 0);
      r.castShadow = true;
      r.receiveShadow = true;
      this.root.add(r);
    }

    // Sculpted flocked grass terrain mesh with recessed river valley & pond basin
    const segX = 88;
    const segZ = 68;
    const terrainGeo = new THREE.PlaneGeometry(25.8, 20.0, segX, segZ);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const cMeadow = new THREE.Color(0x76993e);
    const cMoss = new THREE.Color(0x4a6f28);
    const cSand = new THREE.Color(0x9a8966);
    const cBed = new THREE.Color(0x234154);
    const tmpC = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);

      // Compute distance to pond ellipse centered at (-2.9, 5.1) and winding upper stream
      const pdx = (x + 2.9) / 3.45;
      const pdz = (z - 5.1) / 2.35;
      const pondR = Math.sqrt(pdx * pdx + pdz * pdz);

      // Upper stream winding from (-8.6, -6.4) -> (-8.3, -1.8) -> (-5.8, 1.2) -> (-3.4, 3.8)
      const streamCenterX =
        z < 0
          ? -8.35 + Math.sin(z * 0.55) * 0.85
          : -8.35 + (z / 4.2) * 5.2 + Math.sin(z * 0.9) * 0.45;
      const inStreamZ = z > -6.6 && z < 4.9;
      const streamDist = inStreamZ ? Math.abs(x - streamCenterX) : 99;

      let y = 0.06;
      y += Math.sin(x * 0.34) * Math.cos(z * 0.38) * 0.06;

      // Carve river & pond depression smoothly below water surface (-0.12)
      let waterFactor = 0;
      if (pondR < 1.24) {
        const f = Math.max(0, 1 - pondR / 1.24);
        waterFactor = Math.max(waterFactor, f * f);
      }
      if (streamDist < 1.5) {
        const f = Math.max(0, 1 - streamDist / 1.5);
        waterFactor = Math.max(waterFactor, f * f * 0.95);
      }

      y -= waterFactor * 0.66;
      posAttr.setY(i, y);

      const n = Math.sin(x * 0.9 + z * 0.7) * 0.5 + 0.5;
      tmpC.copy(cMeadow).lerp(cMoss, n * 0.62);
      if (waterFactor > 0.08 && waterFactor < 0.36) {
        tmpC.lerp(cSand, (waterFactor - 0.08) / 0.28);
      } else if (waterFactor >= 0.36) {
        tmpC.lerp(cBed, Math.min(1, (waterFactor - 0.36) / 0.35));
      }
      colors[i * 3] = tmpC.r;
      colors[i * 3 + 1] = tmpC.g;
      colors[i * 3 + 2] = tmpC.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      map: this.textures.grass,
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.02,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    this.root.add(terrain);
  }

  _buildWaterAndBoat() {
    // Shimmering animated cobalt-turquoise resin water surface filling carved pond & stream!
    const waterGeo = new THREE.PlaneGeometry(14.5, 16.5, 44, 44);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterBasePos = waterGeo.attributes.position.array.slice();
    this.waterGeo = waterGeo;

    this.waterMat = new THREE.MeshStandardMaterial({
      map: this.textures.water,
      color: 0x3894d4,
      emissive: new THREE.Color(0x0d2d4e),
      emissiveIntensity: 0.18,
      roughness: 0.12,
      metalness: 0.28,
      transparent: true,
      opacity: 0.92,
    });
    const water = new THREE.Mesh(waterGeo, this.waterMat);
    water.position.set(-5.2, -0.11, 0.8);
    water.receiveShadow = true;
    this.root.add(water);

    // Shoreline pebbles around the pond
    const pebbleGeo = new THREE.DodecahedronGeometry(0.14, 0);
    const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x9c9487, roughness: 0.85 });
    const pebbleCount = 54;
    const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < pebbleCount; i++) {
      const a = (i / pebbleCount) * Math.PI * 2;
      const rx = 3.15 + (randSeed(i * 3) - 0.5) * 0.55;
      const rz = 2.08 + (randSeed(i * 7) - 0.5) * 0.45;
      dummy.position.set(-2.9 + Math.cos(a) * rx, -0.02, 5.1 + Math.sin(a) * rz);
      const sc = 0.6 + randSeed(i * 11) * 0.9;
      dummy.scale.set(sc * 1.2, sc * 0.55, sc);
      dummy.rotation.y = randSeed(i * 5) * Math.PI;
      dummy.updateMatrix();
      pebbles.setMatrixAt(i, dummy.matrix);
    }
    pebbles.instanceMatrix.needsUpdate = true;
    pebbles.receiveShadow = true;
    this.root.add(pebbles);

    // Cute miniature origami paper boat drifting around the pond!
    const boat = new THREE.Group();
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.55 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.42), paperMat);
    hull.position.y = 0.04;
    boat.add(hull);
    const sail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 4), paperMat);
    sail.position.y = 0.18;
    sail.rotation.y = Math.PI / 4;
    boat.add(sail);
    boat.position.set(-2.8, -0.1, 5.2);
    this.root.add(boat);
    this.paperBoat = boat;
  }

  _buildBridges() {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: this.textures.stone,
      roughness: 0.84,
      metalness: 0.05,
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({
      color: 0x6f685f,
      roughness: 0.88,
    });

    // 1. Iconic Arched Stone Bridge over the blue pond (pops in at 24 cars!)
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(-3.0, 0.0, 3.04);

    // Build curved stone arch deck & twin parapet walls
    const span = 5.4;
    const archBlocks = 14;
    for (let i = 0; i < archBlocks; i++) {
      const u = (i + 0.5) / archBlocks; // 0..1
      const x = (u - 0.5) * span;
      const archY = Math.sin(u * Math.PI) * (BRIDGE_PEAK_Y - RAIL_Y) + RAIL_Y;

      // Deck slab
      const deck = new THREE.Mesh(new THREE.BoxGeometry(span / archBlocks + 0.08, 0.22, 1.38), stoneMat);
      deck.position.set(x, archY - 0.14, 0);
      deck.castShadow = true;
      deck.receiveShadow = true;
      bridgeGroup.add(deck);

      // Parapet stone walls on both sides
      for (const pz of [-0.62, 0.62]) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(span / archBlocks + 0.05, 0.26, 0.14), stoneMat);
        wall.position.set(x, archY + 0.05, pz);
        wall.castShadow = true;
        bridgeGroup.add(wall);
      }
    }

    // Twin stone arch abutments plunging into the pond
    for (const ax of [-2.45, 2.45]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 1.48), stoneMat);
      pier.position.set(ax, 0.08, 0);
      pier.castShadow = true;
      pier.receiveShadow = true;
      bridgeGroup.add(pier);
    }

    // Decorative curved stone arch ring underneath
    const archRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.95, 0.18, 8, 22, Math.PI),
      darkStoneMat
    );
    archRing.scale.set(1.1, 0.42, 3.8);
    archRing.position.set(0, -0.04, 0);
    bridgeGroup.add(archRing);

    this.root.add(bridgeGroup);
    this.stoneBridgePop = this._registerPopObject(bridgeGroup, false);

    // 2. Charming wooden/stone low bridge over the upper-left stream (appears with expansion at 24 cars!)
    const upperBridge = new THREE.Group();
    upperBridge.position.set(-8.2, RAIL_Y - 0.05, -1.78);
    upperBridge.rotation.y = 0.08;
    const uDeck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 1.24), stoneMat);
    uDeck.castShadow = true;
    uDeck.receiveShadow = true;
    upperBridge.add(uDeck);
    for (const pz of [-0.56, 0.56]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.1), darkStoneMat);
      rail.position.set(0, 0.15, pz);
      upperBridge.add(rail);
    }
    this.root.add(upperBridge);
    this.upperBridgePop = this._registerPopObject(upperBridge, false);
  }

  _buildRoads() {
    // Asphalt country road running from foreground edge across the crossings into the village!
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.road,
      roughness: 0.88,
      metalness: 0.04,
    });
    const road = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.06, 9.6), roadMat);
    road.position.set(3.55, 0.07, 5.4);
    road.receiveShadow = true;
    this.root.add(road);

    // Village stone plaza around the Station platform
    const plazaMat = new THREE.MeshStandardMaterial({
      color: 0xb9b09e,
      roughness: 0.9,
    });
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.06, 2.3), plazaMat);
    plaza.position.set(-1.3, 0.06, -3.15);
    plaza.receiveShadow = true;
    this.root.add(plaza);
  }

  _makeGlowingWindow(w, h, d) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x4b5f73,
      emissive: new THREE.Color(0xffc766),
      emissiveIntensity: 0.1,
      roughness: 0.2,
      metalness: 0.3,
    });
    this.windowMats.push(mat);
    return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  }

  _buildStations() {
    // Wooden Station Platform (always present from Car 1!)
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x9c7c58, roughness: 0.84 });
    const platform = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.18, 1.35), woodMat);
    platform.position.set(-1.35, 0.15, -2.75);
    platform.castShadow = true;
    platform.receiveShadow = true;
    this.root.add(platform);

    // Invisible forgiving hit-box over the station for reliable long-press detection
    const hitGeo = new THREE.BoxGeometry(7.6, 3.2, 4.4);
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    });
    this.stationHitTarget = new THREE.Mesh(hitGeo, hitMat);
    this.stationHitTarget.position.set(-1.35, 1.35, -3.2);
    this.root.add(this.stationHitTarget);

    // Glowing golden ripple ring under the station during long-press charge!
    const ringGeo = new THREE.RingGeometry(1.4, 2.0, 40);
    ringGeo.rotateX(-Math.PI / 2);
    this.chargeRingMat = new THREE.MeshBasicMaterial({
      color: 0xffe26a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.chargeRing = new THREE.Mesh(ringGeo, this.chargeRingMat);
    this.chargeRing.position.set(-1.35, 0.28, -3.1);
    this.root.add(this.chargeRing);

    // Celebratory launch shockwave ring radiating from the station on release!
    const pulseGeo = new THREE.RingGeometry(1.88, 2.02, 48);
    pulseGeo.rotateX(-Math.PI / 2);
    this.pulseRingMat = new THREE.MeshBasicMaterial({
      color: 0xffd24d,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.pulseRing = new THREE.Mesh(pulseGeo, this.pulseRingMat);
    this.pulseRing.position.set(-1.35, 0.32, -3.1);
    this.root.add(this.pulseRing);

    // Stage 0 Starter Station (cute small wooden country shelter, visible 0..7 cars)
    const smallStation = new THREE.Group();
    smallStation.position.set(-1.35, 0.24, -3.6);
    const sWall = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 1.05, 1.15),
      new THREE.MeshStandardMaterial({ color: 0xece0c8, roughness: 0.72 })
    );
    sWall.position.y = 0.52;
    sWall.castShadow = true;
    smallStation.add(sWall);
    const sRoof = new THREE.Mesh(
      new THREE.ConeGeometry(1.65, 0.65, 4),
      new THREE.MeshStandardMaterial({ map: this.textures.roof, color: 0x4b875e, roughness: 0.68 })
    );
    sRoof.rotation.y = Math.PI / 4;
    sRoof.scale.set(1.2, 1, 0.78);
    sRoof.position.y = 1.32;
    sRoof.castShadow = true;
    smallStation.add(sRoof);
    const sWin = this._makeGlowingWindow(0.85, 0.42, 0.08);
    sWin.position.set(0, 0.58, 0.58);
    smallStation.add(sWin);
    this.root.add(smallStation);
    this.smallStation = smallStation;

    // Stage 1 Grand Green-Roof Station (upgrades at 8 cars — iconic concept-densha-v2.webp centerpiece!)
    const grand = new THREE.Group();
    grand.position.set(-1.35, 0.24, -3.75);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4ead6, roughness: 0.68 });
    const greenRoofMat = new THREE.MeshStandardMaterial({
      map: this.textures.roof,
      color: 0x3b855e,
      roughness: 0.62,
    });
    const trimWood = new THREE.MeshStandardMaterial({ color: 0x6b4c30, roughness: 0.8 });

    const mainHall = new THREE.Mesh(new THREE.BoxGeometry(4.1, 1.35, 1.6), wallMat);
    mainHall.position.y = 0.68;
    mainHall.castShadow = true;
    mainHall.receiveShadow = true;
    grand.add(mainHall);

    // Crisp symmetric triangular gable roof (extruded prism along X!)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-1.05, 0);
    gableShape.lineTo(1.05, 0);
    gableShape.lineTo(0, 0.78);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
      depth: 4.5,
      bevelEnabled: false,
    });
    gableGeo.rotateY(Math.PI / 2);
    gableGeo.translate(-2.25, 1.32, 0);
    const roofPrism = new THREE.Mesh(gableGeo, greenRoofMat);
    roofPrism.castShadow = true;
    roofPrism.receiveShadow = true;
    grand.add(roofPrism);

    // Gable front & back trim bargeboards
    const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(4.62, 0.08, 0.1), trimWood);
    ridgeBeam.position.set(0, 2.1, 0);
    grand.add(ridgeBeam);

    // Front canopy veranda supported by miniature wooden posts
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.09, 1.05), greenRoofMat);
    canopy.position.set(0, 1.16, 1.12);
    canopy.rotation.x = 0.16;
    canopy.castShadow = true;
    grand.add(canopy);
    for (const px of [-1.9, -0.65, 0.65, 1.9]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.12, 8), trimWood);
      post.position.set(px, 0.56, 1.52);
      post.castShadow = true;
      grand.add(post);
    }

    // Glowing front & side windows + warm wooden doorway
    for (const wx of [-1.25, 1.25]) {
      const w = this._makeGlowingWindow(0.8, 0.52, 0.08);
      w.position.set(wx, 0.66, 0.81);
      grand.add(w);
    }
    const door = this._makeGlowingWindow(0.68, 0.88, 0.08);
    door.position.set(0, 0.46, 0.81);
    grand.add(door);

    // Graphical Station Clock cleanly framed above the canopy (purely hands & dial — ZERO numbers!)
    const dial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16),
      new THREE.MeshStandardMaterial({ color: 0xfff8e2, emissive: new THREE.Color(0xffe094), emissiveIntensity: 0.25 })
    );
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0, 1.54, 1.08);
    grand.add(dial);
    const dialRim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 8, 18), trimWood);
    dialRim.position.set(0, 1.54, 1.1);
    grand.add(dialRim);
    const handGroup = new THREE.Group();
    handGroup.position.set(0, 1.54, 1.13);
    const hMat = new THREE.MeshBasicMaterial({ color: 0x262626 });
    const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.02), hMat);
    h1.position.y = 0.05;
    const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.18, 0.02), hMat);
    h2.position.x = 0.06;
    h2.rotation.z = -Math.PI / 2;
    handGroup.add(h1, h2);
    grand.add(handGroup);
    this.clockHands = { h1, h2, group: handGroup };

    // Brick chimney
    const chim = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.72, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xa6503a, roughness: 0.85 })
    );
    chim.position.set(1.25, 1.85, -0.2);
    grand.add(chim);

    this.root.add(grand);
    this.grandStationPop = this._registerPopObject(grand, false);
    this.stationChimneyPos = new THREE.Vector3(-1.35 + 1.25, 2.48, -3.75 - 0.2);
    this.stationHitObjects = [this.stationHitTarget, platform, smallStation, grand];
  }

  _makeCottage(wallColor, roofColor, w, h, d, hasChimney = true) {
    const g = new THREE.Group();
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.72 })
    );
    wall.position.y = h * 0.5;
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.82, h * 0.72, 4),
      new THREE.MeshStandardMaterial({ map: this.textures.roof, color: roofColor, roughness: 0.65 })
    );
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(w / Math.max(w, d) * 1.06, 1, d / Math.max(w, d) * 1.06);
    roof.position.y = h + h * 0.34;
    roof.castShadow = true;
    g.add(roof);

    // Glowing front & side windows
    const wFront = this._makeGlowingWindow(w * 0.28, h * 0.32, 0.06);
    wFront.position.set(-w * 0.22, h * 0.55, d * 0.5 + 0.01);
    g.add(wFront);
    const wFront2 = this._makeGlowingWindow(w * 0.28, h * 0.32, 0.06);
    wFront2.position.set(w * 0.22, h * 0.55, d * 0.5 + 0.01);
    g.add(wFront2);

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.24, h * 0.48, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x6e4427, roughness: 0.78 })
    );
    door.position.set(0, h * 0.24, d * 0.5 + 0.01);
    g.add(door);

    if (hasChimney) {
      const chim = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.56, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x9c4d3a, roughness: 0.85 })
      );
      chim.position.set(w * 0.24, h + h * 0.45, -d * 0.15);
      g.add(chim);
    }
    return g;
  }

  _buildTownBuildings() {
    this.townMilestones = {
      cottageStarter: null,
      stage16: [], // Bakery + cottages
      stage20: [], // More cozy homes
      stage28: [], // Outer-loop cottages (Lavender cottage + Pondside timber cottage)
      stage36: [], // Grand Landmark Clock Tower + Village Schoolhouse!
    };

    // Starter red-roofed white cottage (visible right from Car 1 so the diorama already feels cozy!)
    const starterCottage = this._makeCottage(0xf7efe0, 0xc84534, 1.75, 1.15, 1.45, true);
    starterCottage.position.set(-5.8, 0.05, -4.5);
    starterCottage.rotation.y = 0.28;
    this.root.add(starterCottage);
    this.townMilestones.cottageStarter = this._registerPopObject(starterCottage, true);
    this.chimneySpots.push({ pos: new THREE.Vector3(-5.4, 2.25, -4.6), active: true });

    // --- 16 CARS: Iconic Striped-Awning Bakery/Shop + Blue & Yellow Cottages! ---
    // Bakery / General Store nestled inside the inner hairpin loop (exact spot from concept-densha-v2.webp!)
    const bakery = new THREE.Group();
    bakery.position.set(2.35, 0.06, 0.55);
    bakery.rotation.y = -0.18;
    const bBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.45, 1.25, 1.45),
      new THREE.MeshStandardMaterial({ color: 0xf7e6be, roughness: 0.68 })
    );
    bBody.position.y = 0.62;
    bBody.castShadow = true;
    bBody.receiveShadow = true;
    bakery.add(bBody);
    const bRoof = new THREE.Mesh(
      new THREE.BoxGeometry(2.65, 0.22, 1.65),
      new THREE.MeshStandardMaterial({ color: 0x5c6870, roughness: 0.72 })
    );
    bRoof.position.y = 1.32;
    bRoof.castShadow = true;
    bakery.add(bRoof);
    // Red-and-white striped shop awning (zero text!)
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 0.08, 0.72),
      new THREE.MeshStandardMaterial({ map: this.textures.awning, roughness: 0.55 })
    );
    awning.position.set(0, 0.88, 0.96);
    awning.rotation.x = 0.35;
    awning.castShadow = true;
    bakery.add(awning);
    // Warm shop display window + wooden baskets of pastries/fruit
    const shopWin = this._makeGlowingWindow(1.85, 0.52, 0.08);
    shopWin.position.set(0, 0.52, 0.74);
    bakery.add(shopWin);
    const basketMat = new THREE.MeshStandardMaterial({ color: 0xb88142, roughness: 0.85 });
    for (const bx of [-0.65, 0.0, 0.65]) {
      const bk = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.28), basketMat);
      bk.position.set(bx, 0.14, 0.92);
      bakery.add(bk);
      const goods = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 6),
        new THREE.MeshStandardMaterial({ color: bx < 0 ? 0xe8a238 : bx === 0 ? 0xe84848 : 0x62b842, roughness: 0.6 })
      );
      goods.scale.set(1.2, 0.6, 0.9);
      goods.position.set(bx, 0.27, 0.92);
      bakery.add(goods);
    }
    this.root.add(bakery);
    this.townMilestones.stage16.push(this._registerPopObject(bakery, false));

    // Blue cottage beside the station (just like concept-densha-v2.webp!)
    const blueCottage = this._makeCottage(0x4b7bb5, 0x3b495e, 1.55, 1.05, 1.35, true);
    blueCottage.position.set(-4.0, 0.05, -5.2);
    blueCottage.rotation.y = 0.12;
    this.root.add(blueCottage);
    this.townMilestones.stage16.push(this._registerPopObject(blueCottage, false));
    this.blueChimney = { pos: new THREE.Vector3(-3.65, 2.0, -5.3), active: false };
    this.chimneySpots.push(this.blueChimney);

    // Sunny yellow house east of the station
    const yellowHouse = this._makeCottage(0xf4cf58, 0xb84a32, 1.7, 1.15, 1.4, true);
    yellowHouse.position.set(3.2, 0.05, -4.65);
    yellowHouse.rotation.y = -0.22;
    this.root.add(yellowHouse);
    this.townMilestones.stage16.push(this._registerPopObject(yellowHouse, false));
    this.yellowChimney = { pos: new THREE.Vector3(3.55, 2.2, -4.8), active: false };
    this.chimneySpots.push(this.yellowChimney);

    // --- 20 CARS: Cozy village expansion cottages ---
    const coralHouse = this._makeCottage(0xf4c7be, 0x3f7c58, 1.6, 1.08, 1.35, true);
    coralHouse.position.set(5.55, 0.05, -4.85);
    coralHouse.rotation.y = -0.35;
    this.root.add(coralHouse);
    this.townMilestones.stage20.push(this._registerPopObject(coralHouse, false));

    const mintShop = this._makeCottage(0xbfe3cf, 0xd45b42, 1.65, 1.1, 1.35, false);
    mintShop.position.set(-1.3, 0.05, 0.12);
    mintShop.rotation.y = 0.15;
    this.root.add(mintShop);
    this.townMilestones.stage20.push(this._registerPopObject(mintShop, false));

    // --- 28 CARS: New outer-neighborhood cottages as the expanded town grows! ---
    const lavenderCottage = this._makeCottage(0xe6daf4, 0x5c4b8a, 1.65, 1.12, 1.38, true);
    lavenderCottage.position.set(7.25, 0.05, -4.35);
    lavenderCottage.rotation.y = -0.45;
    this.root.add(lavenderCottage);
    this.townMilestones.stage28.push(this._registerPopObject(lavenderCottage, false));
    this.lavenderChimney = { pos: new THREE.Vector3(7.5, 2.2, -4.55), active: false };
    this.chimneySpots.push(this.lavenderChimney);

    const pondCottage = this._makeCottage(0xf7dfb4, 0x3b7a6c, 1.5, 1.05, 1.28, true);
    pondCottage.position.set(1.1, 0.05, 5.45);
    pondCottage.rotation.y = 0.25;
    this.root.add(pondCottage);
    this.townMilestones.stage28.push(this._registerPopObject(pondCottage, false));
    this.pondChimney = { pos: new THREE.Vector3(1.4, 2.05, 5.3), active: false };
    this.chimneySpots.push(this.pondChimney);

    // --- 36 CARS: Village Schoolhouse + Tall Grand Landmark Clock Tower! ---
    const school = new THREE.Group();
    school.position.set(1.2, 0.05, -5.5);
    school.rotation.y = -0.05;
    const scWall = new THREE.Mesh(
      new THREE.BoxGeometry(2.65, 1.35, 1.55),
      new THREE.MeshStandardMaterial({ color: 0xf7e8d0, roughness: 0.7 })
    );
    scWall.position.y = 0.68;
    scWall.castShadow = true;
    scWall.receiveShadow = true;
    school.add(scWall);

    // Crisp symmetric terracotta gable roof for the Village Schoolhouse
    const scShape = new THREE.Shape();
    scShape.moveTo(-0.98, 0);
    scShape.lineTo(0.98, 0);
    scShape.lineTo(0, 0.72);
    scShape.closePath();
    const scRoofGeo = new THREE.ExtrudeGeometry(scShape, { depth: 2.95, bevelEnabled: false });
    scRoofGeo.rotateY(Math.PI / 2);
    scRoofGeo.translate(-1.475, 1.32, 0);
    const scRoof = new THREE.Mesh(
      scRoofGeo,
      new THREE.MeshStandardMaterial({ map: this.textures.roof, color: 0xb84836, roughness: 0.62 })
    );
    scRoof.castShadow = true;
    school.add(scRoof);

    // School belfry tower + swinging golden bell
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.68, 0.62),
      new THREE.MeshStandardMaterial({ color: 0xfbf4e4, roughness: 0.65 })
    );
    tower.position.y = 2.08;
    school.add(tower);
    const towerCap = new THREE.Mesh(
      new THREE.ConeGeometry(0.52, 0.45, 4),
      new THREE.MeshStandardMaterial({ color: 0xb84836, roughness: 0.6 })
    );
    towerCap.rotation.y = Math.PI / 4;
    towerCap.position.y = 2.62;
    school.add(towerCap);

    const bellPivot = new THREE.Group();
    bellPivot.position.set(0, 2.15, 0);
    const bell = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.22, 10),
      new THREE.MeshStandardMaterial({ color: 0xf0c240, roughness: 0.25, metalness: 0.82 })
    );
    bell.position.y = -0.1;
    bellPivot.add(bell);
    school.add(bellPivot);
    this.schoolBell = bellPivot;

    for (const wx of [-0.85, 0, 0.85]) {
      const w = this._makeGlowingWindow(0.46, 0.56, 0.08);
      w.position.set(wx, 0.72, 0.78);
      school.add(w);
    }
    this.root.add(school);
    this.townMilestones.stage36.push(this._registerPopObject(school, false));

    // Grand Landmark Clock Tower (大きな時計台) standing proudly in the town park!
    const clockTower = new THREE.Group();
    clockTower.position.set(5.85, 0.05, 4.95);
    clockTower.rotation.y = -0.18;

    const stoneBaseMat = new THREE.MeshStandardMaterial({
      map: this.textures.stone,
      color: 0xd4cab8,
      roughness: 0.82,
    });
    const brickMat = new THREE.MeshStandardMaterial({ color: 0xc86446, roughness: 0.74 });
    const creamTrimMat = new THREE.MeshStandardMaterial({ color: 0xf7eedc, roughness: 0.65 });
    const copperRoofMat = new THREE.MeshStandardMaterial({
      map: this.textures.roof,
      color: 0x3a8474,
      roughness: 0.52,
      metalness: 0.18,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf4c842, roughness: 0.28, metalness: 0.82 });

    // Cobblestone plaza base
    const ctPlaza = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.48, 0.14, 12), stoneBaseMat);
    ctPlaza.position.y = 0.07;
    ctPlaza.receiveShadow = true;
    clockTower.add(ctPlaza);

    // Lower stone plinth
    const ctPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.95, 1.36), stoneBaseMat);
    ctPlinth.position.y = 0.58;
    ctPlinth.castShadow = true;
    ctPlinth.receiveShadow = true;
    clockTower.add(ctPlinth);

    // Warm brick mid-shaft
    const ctShaft = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.55, 1.16), brickMat);
    ctShaft.position.y = 1.82;
    ctShaft.castShadow = true;
    ctShaft.receiveShadow = true;
    clockTower.add(ctShaft);

    // Glowing arched doorway & tall windows on shaft
    const ctDoor = this._makeGlowingWindow(0.42, 0.64, 0.08);
    ctDoor.position.set(0, 0.48, 0.68);
    clockTower.add(ctDoor);
    for (let side = 0; side < 4; side++) {
      const ang = (side * Math.PI) / 2;
      const win = this._makeGlowingWindow(0.32, 0.72, 0.08);
      win.position.set(Math.sin(ang) * 0.58, 1.78, Math.cos(ang) * 0.58);
      win.rotation.y = ang;
      clockTower.add(win);
    }

    // Balcony cornice ledge
    const ctCornice = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.18, 1.44), creamTrimMat);
    ctCornice.position.y = 2.64;
    ctCornice.castShadow = true;
    clockTower.add(ctCornice);

    // Upper clock chamber (cream masonry)
    const ctChamber = new THREE.Mesh(new THREE.BoxGeometry(1.24, 1.05, 1.24), creamTrimMat);
    ctChamber.position.y = 3.22;
    ctChamber.castShadow = true;
    clockTower.add(ctChamber);

    // 4 illuminated round clock faces (all 4 sides!) with turning hands (zero numbers/text!)
    const dialFaceMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e2,
      emissive: new THREE.Color(0xffd778),
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });
    this.windowMats.push(dialFaceMat);
    const handMat = new THREE.MeshBasicMaterial({ color: 0x24201c });
    for (let side = 0; side < 4; side++) {
      const ang = (side * Math.PI) / 2;
      const faceHolder = new THREE.Group();
      faceHolder.position.set(Math.sin(ang) * 0.635, 3.24, Math.cos(ang) * 0.635);
      faceHolder.rotation.y = ang;

      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 20), dialFaceMat);
      dial.rotation.x = Math.PI / 2;
      faceHolder.add(dial);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 8, 22), goldMat);
      rim.position.z = 0.02;
      faceHolder.add(rim);

      const hands = new THREE.Group();
      hands.position.z = 0.055;
      const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.22, 0.02), handMat);
      hourHand.position.y = 0.09;
      const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.31, 0.02), handMat);
      minHand.position.x = 0.12;
      minHand.rotation.z = -Math.PI / 2;
      hands.add(hourHand, minHand);
      faceHolder.add(hands);
      this.towerClockHands.push(hands);

      clockTower.add(faceHolder);
    }

    // Steep green-copper spire roof + golden finial orb
    const ctSpire = new THREE.Mesh(new THREE.ConeGeometry(1.02, 1.32, 4), copperRoofMat);
    ctSpire.rotation.y = Math.PI / 4;
    ctSpire.position.y = 4.38;
    ctSpire.castShadow = true;
    clockTower.add(ctSpire);

    const finialRod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.52, 8), goldMat);
    finialRod.position.y = 5.18;
    clockTower.add(finialRod);
    const finialOrb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), goldMat);
    finialOrb.position.y = 5.42;
    clockTower.add(finialOrb);

    // Warm halo glowing around the clock tower at dusk/night
    const ctHaloMat = new THREE.SpriteMaterial({
      map: this.textures.glow,
      color: 0xffd982,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ctHalo = new THREE.Sprite(ctHaloMat);
    ctHalo.position.set(0, 3.25, 0);
    ctHalo.scale.set(2.8, 2.8, 1);
    clockTower.add(ctHalo);
    this.lampHalos.push(ctHaloMat);

    this.root.add(clockTower);
    this.townMilestones.stage36.push(this._registerPopObject(clockTower, false));
  }

  _buildTreesAndFlowers() {
    // Tactile flocked miniature railway trees & dense pine conifers (matching concept-densha-v2.webp!)
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.92 });
    const deciduousPalette = [0x588c2c, 0x6ba032, 0x457524, 0x7da838, 0x62902d];
    const pinePalette = [0x224d2c, 0x2c6136, 0x1b4024];

    const foliageGeo = new THREE.IcosahedronGeometry(0.36, 1);
    const pineConeGeo = new THREE.ConeGeometry(0.48, 0.92, 8);

    const makeDeciduousTree = (x, z, scale, seed) => {
      const g = new THREE.Group();
      g.position.set(x, 0.05, z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.075 * scale, 0.13 * scale, 0.78 * scale, 7), trunkMat);
      trunk.position.y = 0.37 * scale;
      trunk.castShadow = true;
      g.add(trunk);

      const canopy = new THREE.Group();
      canopy.position.y = 0.84 * scale;
      const baseHex = deciduousPalette[Math.floor(randSeed(seed) * deciduousPalette.length)];
      const mat = new THREE.MeshStandardMaterial({
        map: this.textures.foliage,
        color: baseHex,
        roughness: 0.92,
      });
      const blobs = [
        [0, 0.32, 0, 1.02],
        [-0.3, 0.06, 0.22, 0.84],
        [0.3, 0.1, -0.18, 0.88],
        [0.08, 0.04, 0.3, 0.8],
        [-0.18, 0.16, -0.28, 0.82],
        [0.24, 0.24, 0.2, 0.72],
        [-0.26, 0.26, -0.05, 0.74],
        [0.0, -0.04, -0.02, 0.92],
      ];
      for (let bi = 0; bi < blobs.length; bi++) {
        const [bx, by, bz, bs] = blobs[bi];
        const m = new THREE.Mesh(foliageGeo, mat);
        m.position.set(bx * scale, by * scale, bz * scale);
        m.rotation.set(seed + bi, bi * 1.1, seed * 0.5);
        m.scale.setScalar(bs * scale);
        m.castShadow = true;
        m.receiveShadow = true;
        canopy.add(m);
      }
      g.add(canopy);
      this.root.add(g);
      this.swayingTrees.push({ obj: canopy, phase: seed * 1.7, amp: 0.028 });
    };

    const makePineTree = (x, z, scale, seed) => {
      const g = new THREE.Group();
      g.position.set(x, 0.05, z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * scale, 0.11 * scale, 0.44 * scale, 6), trunkMat);
      trunk.position.y = 0.22 * scale;
      g.add(trunk);

      const tiers = new THREE.Group();
      tiers.position.y = 0.32 * scale;
      const mat = new THREE.MeshStandardMaterial({
        map: this.textures.foliage,
        color: pinePalette[Math.floor(randSeed(seed) * pinePalette.length)],
        roughness: 0.92,
      });
      for (let t = 0; t < 4; t++) {
        const cone = new THREE.Mesh(pineConeGeo, mat);
        const s = (1.06 - t * 0.21) * scale;
        cone.scale.set(s, s * 0.9, s);
        cone.position.y = (0.3 + t * 0.34) * scale;
        cone.rotation.y = t * 0.5;
        cone.castShadow = true;
        tiers.add(cone);
      }
      g.add(tiers);
      this.root.add(g);
      this.swayingTrees.push({ obj: tiers, phase: seed * 2.1, amp: 0.022 });
    };

    const deciduousSpots = [
      [-11.2, -7.8, 1.25], [-9.2, -9.1, 1.1], [-6.5, -9.2, 1.0], [-2.5, -9.3, 1.15],
      [2.2, -9.2, 1.05], [7.8, -8.5, 1.2], [11.2, -7.6, 1.1],
      [-11.5, 1.2, 1.1], [-11.3, 8.2, 1.05], [-7.8, 9.2, 1.0],
      [-2.2, 9.2, 0.95], [8.8, 8.9, 1.1], [11.6, 7.6, 1.15],
      [-4.2, -2.9, 0.82], [0.8, -3.5, 0.85], [4.5, -3.0, 0.92],
      [5.0, 0.6, 0.82], [-6.2, 4.9, 0.88], [8.8, 3.4, 0.92],
      [-0.8, 4.9, 0.72], [7.8, 4.7, 0.95], [-6.9, -6.2, 0.84],
    ];
    deciduousSpots.forEach(([x, z, s], idx) => makeDeciduousTree(x, z, s, idx + 1));

    const pineSpots = [
      [5.5, -9.1, 1.25], [11.8, -4.5, 1.25], [12.1, -0.8, 1.15], [12.0, 3.4, 1.3],
      [8.2, 5.6, 1.05], [9.1, -0.4, 1.05], [-11.6, -2.5, 1.2], [-11.8, 5.0, 1.15],
      [-4.6, 9.1, 1.0], [10.4, -8.5, 1.05],
    ];
    pineSpots.forEach(([x, z, s], idx) => makePineTree(x, z, s, idx + 40));

    // Lush mossy miniature flowerbeds: green bush cushions topped with delicate tiny colorful blossoms!
    const bushGeo = new THREE.DodecahedronGeometry(0.24, 1);
    const bushMat = new THREE.MeshStandardMaterial({
      map: this.textures.foliage,
      color: 0x3e7226,
      roughness: 0.92,
    });
    const flowerGeo = new THREE.DodecahedronGeometry(0.068, 0);
    const flowerMat = new THREE.MeshStandardMaterial({ roughness: 0.55 });
    const flowerColors = [
      new THREE.Color(0xffd63b),
      new THREE.Color(0xff6b9d),
      new THREE.Color(0xfff9ec),
      new THREE.Color(0xc28cff),
      new THREE.Color(0xff853e),
      new THREE.Color(0x52c4f0),
    ];

    const flowerClusters = [
      [-6.5, -3.2], [-5.2, -2.7], [4.4, 0.2], [5.1, 1.5], [-4.8, 6.3],
      [-0.4, 6.4], [1.4, 5.8], [6.8, 5.8], [8.8, 7.6], [-8.4, 8.2],
      [-9.8, 1.8], [-10.2, -7.2], [0.4, -6.8], [4.6, -6.4], [8.6, -3.5],
      [9.4, 2.2], [-3.4, 0.5], [0.2, 0.8], [6.4, -2.6], [-7.0, 6.8],
    ];

    const bushesMesh = new THREE.InstancedMesh(bushGeo, bushMat, flowerClusters.length * 3);
    const flowersMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerClusters.length * 14);
    const dummy = new THREE.Object3D();
    let bi = 0;
    let fi = 0;
    for (let c = 0; c < flowerClusters.length; c++) {
      const [cx, cz] = flowerClusters[c];
      for (let b = 0; b < 3; b++) {
        const ang = (b / 3) * Math.PI * 2 + c;
        const rad = 0.22;
        dummy.position.set(cx + Math.cos(ang) * rad, 0.12, cz + Math.sin(ang) * rad);
        const sc = 0.85 + randSeed(c * 7 + b) * 0.55;
        dummy.scale.set(sc * 1.25, sc * 0.65, sc * 1.15);
        dummy.rotation.y = ang;
        dummy.updateMatrix();
        bushesMesh.setMatrixAt(bi++, dummy.matrix);
      }
      for (let k = 0; k < 14; k++) {
        const ang = randSeed(c * 31 + k) * Math.PI * 2;
        const rad = randSeed(c * 17 + k * 5) * 0.58;
        dummy.position.set(cx + Math.cos(ang) * rad, 0.2 + randSeed(c + k) * 0.09, cz + Math.sin(ang) * rad);
        const sc = 0.7 + randSeed(c * 13 + k * 9) * 0.65;
        dummy.scale.set(sc, sc * 0.85, sc);
        dummy.updateMatrix();
        flowersMesh.setMatrixAt(fi, dummy.matrix);
        flowersMesh.setColorAt(fi, flowerColors[(c + k) % flowerColors.length]);
        fi++;
      }
    }
    bushesMesh.instanceMatrix.needsUpdate = true;
    bushesMesh.castShadow = true;
    bushesMesh.receiveShadow = true;
    this.root.add(bushesMesh);

    flowersMesh.instanceMatrix.needsUpdate = true;
    flowersMesh.instanceColor.needsUpdate = true;
    this.root.add(flowersMesh);
  }

  _buildStreetLamps() {
    // Vintage miniature streetlamps lining the station, bakery, cottages, bridge & crossing!
    const postMat = new THREE.MeshStandardMaterial({ color: 0x25282c, roughness: 0.45, metalness: 0.7 });
    const lampSpots = [
      [-4.1, -2.35], [-1.35, -2.35], [1.4, -2.35],
      [0.6, 0.9], [3.7, 0.9],
      [-5.1, -3.8], [2.4, -4.1],
      [2.4, 7.1], [4.7, 7.1],
      [-6.2, 2.0], [0.35, 1.35],
    ];

    this.streetLampPops = [];
    for (let i = 0; i < lampSpots.length; i++) {
      const [x, z] = lampSpots[i];
      const g = new THREE.Group();
      g.position.set(x, 0.08, z);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.048, 1.05, 8), postMat);
      post.position.y = 0.52;
      post.castShadow = true;
      g.add(post);

      const bulbMat = new THREE.MeshStandardMaterial({
        color: 0xfff3cc,
        emissive: new THREE.Color(0xffc966),
        emissiveIntensity: 0.15,
      });
      this.windowMats.push(bulbMat);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), bulbMat);
      bulb.position.y = 1.08;
      g.add(bulb);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.09, 8), postMat);
      cap.position.y = 1.18;
      g.add(cap);

      const haloMat = new THREE.SpriteMaterial({
        map: this.textures.glow,
        color: 0xffd27a,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Sprite(haloMat);
      halo.position.y = 1.08;
      halo.scale.set(1.15, 1.15, 1);
      g.add(halo);
      this.lampHalos.push(haloMat);

      this.root.add(g);
      // First 5 lamps exist early; remaining 6 pop in at Night Express (36 cars)!
      const pop = this._registerPopObject(g, i < 5);
      this.streetLampPops.push(pop);
    }
  }

  _buildFestivalLanterns() {
    // 50-car CLIMAX: Festive glowing paper lantern strings (提灯) + colorful bunting flags (万国旗) + festival pole banners (旗)!
    const spans = [
      [new THREE.Vector3(-4.2, 1.55, -2.4), new THREE.Vector3(1.6, 1.55, -2.4), 9],
      [new THREE.Vector3(-5.2, 1.65, -4.1), new THREE.Vector3(-1.4, 1.85, -3.5), 7],
      [new THREE.Vector3(-1.2, 1.85, -3.5), new THREE.Vector3(3.2, 1.65, -4.3), 7],
      [new THREE.Vector3(0.4, 1.45, 0.8), new THREE.Vector3(4.1, 1.45, 0.8), 7],
      [new THREE.Vector3(-5.4, 1.7, 2.8), new THREE.Vector3(-0.6, 1.7, 2.8), 8],
      [new THREE.Vector3(2.2, 1.5, 7.2), new THREE.Vector3(5.0, 1.5, 7.2), 6],
      [new THREE.Vector3(-1.3, 1.75, -2.4), new THREE.Vector3(2.2, 1.55, 0.6), 7],
      [new THREE.Vector3(2.6, 1.65, 1.0), new THREE.Vector3(5.85, 2.8, 4.95), 8],
      [new THREE.Vector3(1.2, 2.1, -5.2), new THREE.Vector3(6.8, 1.65, -4.2), 8],
      [new THREE.Vector3(1.1, 1.65, 5.4), new THREE.Vector3(5.6, 2.7, 4.95), 7],
    ];

    const lanternColors = [0xff4b4b, 0xffbe3b, 0xff758f, 0xfff0b8, 0xff7a33];
    const flagColors = [0xff3b5c, 0xffd93d, 0x38bdf8, 0x4ade80, 0xf472b6, 0xfff8eb];
    const cordMat = new THREE.MeshBasicMaterial({ color: 0x261d18 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x221b18, roughness: 0.7 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x8a5e34, roughness: 0.75 });
    const lanternGeo = new THREE.SphereGeometry(0.165, 10, 8);
    lanternGeo.scale(0.88, 1.2, 0.88);

    // Triangular pennant bunting geometry
    const pennantShape = new THREE.Shape();
    pennantShape.moveTo(-0.14, 0);
    pennantShape.lineTo(0.14, 0);
    pennantShape.lineTo(0, -0.28);
    pennantShape.closePath();
    const pennantGeo = new THREE.ShapeGeometry(pennantShape);

    const festivalGroup = new THREE.Group();
    this.festivalLanterns = [];
    this.festivalFlags = [];

    for (let s = 0; s < spans.length; s++) {
      const [p0, p1, count] = spans[s];
      const curvePts = [];
      for (let k = 0; k <= 12; k++) {
        const t = k / 12;
        const p = new THREE.Vector3().lerpVectors(p0, p1, t);
        p.y -= Math.sin(t * Math.PI) * 0.36;
        curvePts.push(p);
      }
      const cordCurve = new THREE.CatmullRomCurve3(curvePts);
      const cord = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 14, 0.016, 5, false), cordMat);
      festivalGroup.add(cord);

      const spanDir = new THREE.Vector3().subVectors(p1, p0);
      const spanYaw = Math.atan2(spanDir.x, spanDir.z) + Math.PI / 2;

      for (let i = 1; i <= count; i++) {
        const t = i / (count + 1);
        const pos = cordCurve.getPoint(t);
        const col = lanternColors[(s * 3 + i) % lanternColors.length];
        const lg = new THREE.Group();
        lg.position.copy(pos);

        const bodyMat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: new THREE.Color(col),
          emissiveIntensity: 2.1,
          roughness: 0.32,
        });
        const body = new THREE.Mesh(lanternGeo, bodyMat);
        body.position.y = -0.2;
        lg.add(body);

        const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.045, 8), capMat);
        topCap.position.y = -0.04;
        lg.add(topCap);

        const halo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.textures.glow,
            color: col,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        halo.position.y = -0.2;
        halo.scale.set(1.12, 1.12, 1);
        lg.add(halo);

        festivalGroup.add(lg);
        this.festivalLanterns.push({ group: lg, phase: s * 1.4 + i * 0.7 });

        // Add alternating colorful triangular festival bunting flags between lanterns!
        if (i < count) {
          const midT = (i + 0.5) / (count + 1);
          const midPos = cordCurve.getPoint(midT);
          const fCol = flagColors[(s * 5 + i) % flagColors.length];
          const fMat = new THREE.MeshStandardMaterial({
            color: fCol,
            emissive: new THREE.Color(fCol),
            emissiveIntensity: 0.55,
            roughness: 0.45,
            side: THREE.DoubleSide,
          });
          const flag = new THREE.Mesh(pennantGeo, fMat);
          flag.position.copy(midPos);
          flag.rotation.y = spanYaw;
          festivalGroup.add(flag);
          this.festivalFlags.push({ obj: flag, phase: s * 2.1 + i * 0.9, axis: 'x' });
        }
      }
    }

    // Standing festive pole banners (祭りの旗 / のぼり) planted around key town landmarks!
    const bannerSpots = [
      [-4.2, -2.5, 0xff3b5c],
      [1.7, -2.5, 0xffbe3b],
      [-2.5, -4.6, 0x38bdf8],
      [0.6, -4.6, 0xff4b6e],
      [3.9, 0.9, 0x4ade80],
      [0.7, 1.0, 0xff8a2b],
      [4.7, 4.7, 0xff3b5c],
      [7.0, 4.9, 0xffd93d],
      [2.2, 6.7, 0x38bdf8],
      [4.9, 6.7, 0xf472b6],
      [-5.8, 2.2, 0xffbe3b],
      [-0.3, 2.1, 0xff3b5c],
    ];
    for (let i = 0; i < bannerSpots.length; i++) {
      const [bx, bz, col] = bannerSpots[i];
      const bg = new THREE.Group();
      bg.position.set(bx, 0.08, bz);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 1.55, 6), poleMat);
      pole.position.y = 0.77;
      pole.castShadow = true;
      bg.add(pole);

      const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 6), poleMat);
      crossbar.rotation.z = Math.PI / 2;
      crossbar.position.set(0.16, 1.46, 0);
      bg.add(crossbar);

      const clothPivot = new THREE.Group();
      clothPivot.position.set(0.17, 1.44, 0);
      const clothMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: new THREE.Color(col),
        emissiveIntensity: 0.55,
        roughness: 0.45,
        side: THREE.DoubleSide,
      });
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.76), clothMat);
      cloth.position.y = -0.38;
      clothPivot.add(cloth);

      // Decorative white/gold stripe across each banner (pure geometry, zero text!)
      const stripe = new THREE.Mesh(
        new THREE.PlaneGeometry(0.33, 0.14),
        new THREE.MeshBasicMaterial({ color: 0xfff8e6, side: THREE.DoubleSide })
      );
      stripe.position.set(0, -0.36, 0.005);
      clothPivot.add(stripe);

      bg.add(clothPivot);
      festivalGroup.add(bg);
      this.festivalFlags.push({ obj: clothPivot, phase: i * 1.15, axis: 'y' });
    }

    this.root.add(festivalGroup);
    this.festivalPop = this._registerPopObject(festivalGroup, false);
  }

  activateUpperBridge() {
    this._activatePop(this.upperBridgePop);
  }

  activateStoneBridge() {
    this._activatePop(this.stoneBridgePop);
  }

  triggerStationPulse() {
    this.stationPulseT = 0.001;
  }

  // Trigger visual town milestones based on car count
  applyMilestones(carCount) {
    if (carCount >= 8 && !this.grandStationPop.active) {
      this.smallStation.visible = false;
      this._activatePop(this.grandStationPop);
      this.chimneySpots.push({ pos: this.stationChimneyPos, active: true });
    }
    if (carCount >= 16) {
      this.townMilestones.stage16.forEach((p) => this._activatePop(p));
      this.blueChimney.active = true;
      this.yellowChimney.active = true;
    }
    if (carCount >= 20) {
      this.townMilestones.stage20.forEach((p) => this._activatePop(p));
    }
    if (carCount >= 28) {
      this.townMilestones.stage28.forEach((p) => this._activatePop(p));
      this.lavenderChimney.active = true;
      this.pondChimney.active = true;
    }
    if (carCount >= 36) {
      this.townMilestones.stage36.forEach((p) => this._activatePop(p));
      this.streetLampPops.forEach((p) => this._activatePop(p));
    }
    if (carCount >= 50) {
      this._activatePop(this.festivalPop);
    }
  }

  setLightingAtmosphere(duskFactor, nightFactor) {
    // Windows & streetlamps warm glow
    const glowLevel = Math.min(1, duskFactor * 0.55 + nightFactor * 1.0);
    const emissive = 0.08 + glowLevel * 2.15;
    for (let i = 0; i < this.windowMats.length; i++) {
      this.windowMats[i].emissiveIntensity = emissive;
    }
    for (let i = 0; i < this.lampHalos.length; i++) {
      this.lampHalos[i].opacity = glowLevel * 0.82;
    }

    // Water color smoothly shifts: vibrant turquoise-blue day -> golden-amber dusk -> moonlit deep sapphire night
    const cDay = new THREE.Color(0x2f86c2);
    const cDusk = new THREE.Color(0x6b6088);
    const cNight = new THREE.Color(0x132b4f);
    const cFinal = cDay.clone().lerp(cDusk, duskFactor).lerp(cNight, nightFactor);
    this.waterMat.color.copy(cFinal);
    this.waterMat.emissive.setHex(nightFactor > 0.3 ? 0x10284c : 0x0b2642);
    this.waterMat.emissiveIntensity = 0.14 + nightFactor * 0.35;
  }

  setStationChargeRing(charge01, time, isReady = false) {
    if (charge01 <= 0.01) {
      this.chargeRingMat.opacity = 0;
      return;
    }
    this.chargeRingMat.color.setHex(isReady ? 0xff9b36 : 0xffe26a);
    this.chargeRingMat.opacity = isReady
      ? 0.78 + Math.sin(time * 22) * 0.18
      : 0.25 + charge01 * 0.6;
    const s = isReady
      ? 1.48 + Math.sin(time * 20) * 0.12
      : 0.72 + charge01 * 0.72 + Math.sin(time * 14) * 0.04;
    this.chargeRing.scale.set(s, s, 1);
  }

  update(dt, time) {
    // 0. Celebratory launch pulse ring from station
    if (this.stationPulseT > 0) {
      this.stationPulseT += dt * 1.1;
      if (this.stationPulseT >= 1) {
        this.stationPulseT = 0;
        this.pulseRingMat.opacity = 0;
      } else {
        const sc = 1.0 + this.stationPulseT * 4.2;
        this.pulseRing.scale.set(sc, sc, 1);
        this.pulseRingMat.opacity = (1 - this.stationPulseT) * 0.45;
      }
    }

    // 1. Elastic pop-in construction animations
    for (let i = 0; i < this.popObjects.length; i++) {
      const p = this.popObjects[i];
      if (!p.active || p.progress >= 1) continue;
      p.progress = Math.min(1, p.progress + dt * 1.65);
      const t = p.progress;
      // Elastic ease-out overshoot
      const s = t === 1 ? 1 : 1 - Math.pow(2, -9 * t) * Math.cos(t * Math.PI * 2.5);
      p.obj.scale.set(
        p.baseScale.x * Math.max(0.01, s),
        p.baseScale.y * Math.max(0.01, s),
        p.baseScale.z * Math.max(0.01, s)
      );
      if (p.progress >= 1 && !p.firedReady) {
        p.firedReady = true;
        if (p.onReady) p.onReady();
      }
    }

    // 2. Gentle breeze swaying on trees, festival lanterns, and bunting flags
    for (let i = 0; i < this.swayingTrees.length; i++) {
      const tr = this.swayingTrees[i];
      tr.obj.rotation.z = Math.sin(time * 1.4 + tr.phase) * tr.amp;
      tr.obj.rotation.x = Math.cos(time * 1.1 + tr.phase) * tr.amp * 0.6;
    }
    if (this.festivalPop.active) {
      for (let i = 0; i < this.festivalLanterns.length; i++) {
        const fl = this.festivalLanterns[i];
        fl.group.rotation.z = Math.sin(time * 2.1 + fl.phase) * 0.14;
      }
      for (let i = 0; i < this.festivalFlags.length; i++) {
        const fg = this.festivalFlags[i];
        if (fg.axis === 'x') {
          fg.obj.rotation.x = Math.sin(time * 3.2 + fg.phase) * 0.28;
        } else {
          fg.obj.rotation.y = Math.sin(time * 2.8 + fg.phase) * 0.35;
        }
      }
    }

    // 3. Animated water ripples + drifting texture flow + origami paper boat!
    this.waterTime += dt;
    this.textures.water.offset.x = this.waterTime * 0.04;
    this.textures.water.offset.y = -this.waterTime * 0.03;
    const pos = this.waterGeo.attributes.position;
    const base = this.waterBasePos;
    for (let i = 0; i < pos.count; i++) {
      const bx = base[i * 3];
      const bz = base[i * 3 + 2];
      const wave =
        Math.sin(bx * 1.4 + this.waterTime * 2.2) * 0.022 +
        Math.cos(bz * 1.8 - this.waterTime * 1.7) * 0.018;
      pos.setY(i, wave);
    }
    pos.needsUpdate = true;

    // Paper boat gently sailing a slow figure-8 on the pond
    const bt = time * 0.28;
    const bx = -2.85 + Math.sin(bt) * 1.55;
    const bz = 5.25 + Math.sin(bt * 2) * 0.58;
    const dx = Math.cos(bt) * 1.55;
    const dz = Math.cos(bt * 2) * 1.16;
    this.paperBoat.position.set(bx, -0.12 + Math.sin(time * 2.8) * 0.018, bz);
    this.paperBoat.rotation.y = Math.atan2(dx, dz);
    this.paperBoat.rotation.z = Math.sin(time * 2.4) * 0.09;

    // 4. Station & Tower clock hands gently turning & school bell softly chiming
    if (this.clockHands) {
      this.clockHands.group.rotation.z = -time * 0.15;
    }
    for (let i = 0; i < this.towerClockHands.length; i++) {
      this.towerClockHands[i].rotation.z = -time * 0.18;
    }
    if (this.schoolBell) {
      this.schoolBell.rotation.z = Math.sin(time * 3.0) * 0.18;
    }
  }
}
