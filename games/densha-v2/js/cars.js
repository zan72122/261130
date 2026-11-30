import * as THREE from 'three';

// Vibrant enamel model paint palette inspired by concept-densha-v2.webp
const ENAMEL_PALETTE = [
  0x2268b8, // cobalt blue
  0xebb722, // canary yellow
  0x2d8b4a, // emerald green
  0x7c44aa, // royal purple
  0xe87424, // tangerine orange
  0x1f827c, // deep teal
  0xcf2f2c, // crimson red
  0x4ea2d6, // sky blue
  0xe86684, // coral pink
  0x4f7a38, // moss green
  0xd95638, // vermilion
  0x8b5a3c, // warm chestnut
];

const SHARED = {};

function getShared() {
  if (SHARED.ready) return SHARED;
  SHARED.wheelGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.05, 14);
  SHARED.wheelGeo.rotateZ(Math.PI / 2);
  SHARED.hubGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.06, 10);
  SHARED.hubGeo.rotateZ(Math.PI / 2);
  SHARED.axleGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.56, 8);
  SHARED.axleGeo.rotateZ(Math.PI / 2);
  SHARED.chassisGeo = new THREE.BoxGeometry(0.56, 0.08, 1.04);
  SHARED.couplerGeo = new THREE.BoxGeometry(0.12, 0.055, 0.14);
  SHARED.bufferGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.06, 8);
  SHARED.bufferGeo.rotateX(Math.PI / 2);

  SHARED.chassisMat = new THREE.MeshStandardMaterial({ color: 0x26282c, roughness: 0.65, metalness: 0.45 });
  SHARED.wheelMat = new THREE.MeshStandardMaterial({ color: 0x3b3f47, roughness: 0.35, metalness: 0.78 });
  SHARED.brassMat = new THREE.MeshStandardMaterial({ color: 0xebb93d, roughness: 0.25, metalness: 0.85 });
  SHARED.darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.82, metalness: 0.05 });
  SHARED.lightWoodMat = new THREE.MeshStandardMaterial({ color: 0xc2935e, roughness: 0.78, metalness: 0.04 });
  SHARED.roofDarkMat = new THREE.MeshStandardMaterial({ color: 0x383e46, roughness: 0.62, metalness: 0.25 });
  SHARED.roofCreamMat = new THREE.MeshStandardMaterial({ color: 0xebe1cc, roughness: 0.58, metalness: 0.08 });
  SHARED.coalMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.95, metalness: 0.1 });
  SHARED.whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8f5ec, roughness: 0.45, metalness: 0.05 });
  SHARED.blackMat = new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.42, metalness: 0.35 });

  SHARED.ready = true;
  return SHARED;
}

function makeEnamelMat(color) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.34,
    metalness: 0.12,
  });
}

function makeWindowMat() {
  return new THREE.MeshStandardMaterial({
    color: 0x455a70,
    emissive: new THREE.Color(0xffbe55),
    emissiveIntensity: 0.08,
    roughness: 0.18,
    metalness: 0.4,
  });
}

// Build base undercarriage + spinning wheels + buffers
function addUndercarriage(group, wheelsOut, length = 1.04) {
  const s = getShared();
  const chassis = new THREE.Mesh(
    length === 1.04 ? s.chassisGeo : new THREE.BoxGeometry(0.56, 0.08, length),
    s.chassisMat
  );
  chassis.position.y = 0.18;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  const zOff = length * 0.31;
  for (const z of [-zOff, zOff]) {
    const axle = new THREE.Mesh(s.axleGeo, s.chassisMat);
    axle.position.set(0, 0.125, z);
    group.add(axle);

    for (const x of [-0.275, 0.275]) {
      const wGroup = new THREE.Group();
      wGroup.position.set(x, 0.125, z);
      const wheel = new THREE.Mesh(s.wheelGeo, s.wheelMat);
      wheel.castShadow = true;
      wGroup.add(wheel);
      const hub = new THREE.Mesh(s.hubGeo, s.brassMat);
      wGroup.add(hub);
      group.add(wGroup);
      wheelsOut.push(wGroup);
    }
  }

  // Front & rear couplers
  for (const dir of [-1, 1]) {
    const cpl = new THREE.Mesh(s.couplerGeo, s.chassisMat);
    cpl.position.set(0, 0.17, dir * (length * 0.5 + 0.06));
    group.add(cpl);
    for (const bx of [-0.17, 0.17]) {
      const buf = new THREE.Mesh(s.bufferGeo, s.chassisMat);
      buf.position.set(bx, 0.18, dir * (length * 0.5 + 0.03));
      group.add(buf);
    }
  }
}

// Build cute miniature 3D animal figure
function buildMiniAnimal(species) {
  const g = new THREE.Group();
  const eyeMat = getShared().blackMat;
  const eyeGeo = new THREE.SphereGeometry(0.018, 6, 6);

  if (species === 'giraffe') {
    const coat = new THREE.MeshStandardMaterial({ color: 0xf0be46, roughness: 0.55 });
    const spot = new THREE.MeshStandardMaterial({ color: 0x8f4f1f, roughness: 0.65 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.26), coat);
    body.position.y = 0.22;
    body.castShadow = true;
    g.add(body);
    // 4 legs
    const legGeo = new THREE.CylinderGeometry(0.024, 0.02, 0.22, 6);
    for (const lx of [-0.055, 0.055]) {
      for (const lz of [-0.09, 0.09]) {
        const leg = new THREE.Mesh(legGeo, coat);
        leg.position.set(lx, 0.11, lz);
        g.add(leg);
      }
    }
    // Long neck + head
    const neckPivot = new THREE.Group();
    neckPivot.position.set(0, 0.28, 0.09);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.052, 0.44, 8), coat);
    neck.position.set(0, 0.2, 0.03);
    neck.rotation.x = 0.14;
    neck.castShadow = true;
    neckPivot.add(neck);
    // Spots on neck
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), spot);
      sp.position.set(i % 2 === 0 ? 0.03 : -0.03, 0.1 + i * 0.11, 0.04);
      neckPivot.add(sp);
    }
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.085, 0.14), coat);
    head.position.set(0, 0.42, 0.08);
    neckPivot.add(head);
    // Ossicones (cute horns)
    for (const hx of [-0.028, 0.028]) {
      const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.06, 6), spot);
      horn.position.set(hx, 0.48, 0.06);
      neckPivot.add(horn);
    }
    for (const ex of [-0.046, 0.046]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(ex, 0.43, 0.11);
      neckPivot.add(eye);
    }
    g.add(neckPivot);
    g.userData.animPart = neckPivot;
    return g;
  }

  if (species === 'elephant') {
    const grey = new THREE.MeshStandardMaterial({ color: 0x8ea4b8, roughness: 0.62 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), grey);
    body.scale.set(0.95, 0.9, 1.2);
    body.position.y = 0.22;
    body.castShadow = true;
    g.add(body);
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.28, 0.15);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), grey);
    headPivot.add(head);
    for (const ex of [-0.14, 0.14]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), grey);
      ear.scale.set(0.35, 1.0, 0.9);
      ear.position.set(ex, 0.01, -0.02);
      headPivot.add(ear);
    }
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.02, 0.22, 8), grey);
    trunk.position.set(0, -0.04, 0.13);
    trunk.rotation.x = -0.65;
    headPivot.add(trunk);
    for (const ex of [-0.06, 0.06]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(ex, 0.03, 0.11);
      headPivot.add(eye);
    }
    g.add(headPivot);
    g.userData.animPart = headPivot;
    return g;
  }

  // Cute sitting animal (bear, bunny, panda, cat, fox, penguin) for windows or open decks
  const styles = {
    bear: { body: 0xa66b3a, ear: 0x8a5328, earScale: [1, 1, 0.6] },
    bunny: { body: 0xfbf5ea, ear: 0xf4b6c2, earScale: [0.65, 2.3, 0.55] },
    panda: { body: 0xfafafa, ear: 0x1f2024, earScale: [1.05, 1.05, 0.6] },
    fox: { body: 0xe6722a, ear: 0xf7e8d4, earScale: [0.75, 1.5, 0.6] },
    cat: { body: 0xf2c06b, ear: 0xe09b3d, earScale: [0.7, 1.4, 0.6] },
    penguin: { body: 0x2a3950, ear: 0xf0a629, earScale: [0.5, 0.5, 0.5] },
  };
  const st = styles[species] || styles.bear;
  const bodyMat = new THREE.MeshStandardMaterial({ color: st.body, roughness: 0.6 });
  const earMat = new THREE.MeshStandardMaterial({ color: st.ear, roughness: 0.6 });

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), bodyMat);
  head.position.y = 0.14;
  head.castShadow = true;
  g.add(head);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), bodyMat);
  torso.position.y = 0.04;
  g.add(torso);

  if (species === 'penguin') {
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 6), earMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.13, 0.095);
    g.add(beak);
  } else {
    for (const ex of [-0.06, 0.06]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), earMat);
      ear.scale.set(...st.earScale);
      ear.position.set(ex, 0.22 + (species === 'bunny' ? 0.05 : 0), 0);
      g.add(ear);
    }
  }
  for (const ex of [-0.036, 0.036]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(ex, 0.155, 0.076);
    g.add(eye);
  }
  g.userData.animPart = g;
  return g;
}

/**
 * Create the iconic crimson-red & black Steam Locomotive (Car 0)
 */
export function createLocomotive(glowTexture, beamTexture) {
  const s = getShared();
  const root = new THREE.Group();
  const wheels = [];
  const windows = [];
  const animals = [];

  addUndercarriage(root, wheels, 1.24);

  const crimsonMat = makeEnamelMat(0xc82622);
  const redTrimMat = makeEnamelMat(0xe03a32);

  // Cylindrical black boiler
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.72, 16), s.blackMat);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 0.45, 0.2);
  boiler.castShadow = true;
  root.add(boiler);

  // Red boiler jacket stripes & brass bands
  const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.248, 0.248, 0.42, 16), crimsonMat);
  jacket.rotation.x = Math.PI / 2;
  jacket.position.set(0, 0.45, 0.12);
  root.add(jacket);

  for (const bz of [-0.05, 0.12, 0.3, 0.48]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.248, 0.015, 8, 18), s.brassMat);
    band.position.set(0, 0.45, bz);
    root.add(band);
  }

  // Smokestack (chimney)
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.068, 0.28, 12), s.blackMat);
  chimney.position.set(0, 0.74, 0.42);
  chimney.castShadow = true;
  root.add(chimney);
  const chimneyRim = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.02, 8, 14), s.brassMat);
  chimneyRim.rotation.x = Math.PI / 2;
  chimneyRim.position.set(0, 0.87, 0.42);
  root.add(chimneyRim);

  // Brass steam dome
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), s.brassMat);
  dome.position.set(0, 0.68, 0.12);
  root.add(dome);

  // Engineer cab (red with curved dark roof)
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.5, 0.44), crimsonMat);
  cab.position.set(0, 0.48, -0.34);
  cab.castShadow = true;
  root.add(cab);

  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.06, 0.52), s.roofDarkMat);
  cabRoof.position.set(0, 0.75, -0.34);
  cabRoof.castShadow = true;
  root.add(cabRoof);

  // Glowing cab side windows
  const winMat = makeWindowMat();
  windows.push(winMat);
  for (const wx of [-0.295, 0.295]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.2, 0.22), winMat);
    win.position.set(wx, 0.54, -0.34);
    root.add(win);
  }

  // Front cowcatcher (red angled wedge)
  const catcher = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.26, 4), redTrimMat);
  catcher.rotation.y = Math.PI / 4;
  catcher.rotation.x = Math.PI / 2;
  catcher.scale.set(1.15, 1, 0.5);
  catcher.position.set(0, 0.17, 0.68);
  root.add(catcher);

  // Brass side driving rods
  const sideRods = [];
  for (const sx of [-0.315, 0.315]) {
    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.036, 0.66), s.brassMat);
    rod.position.set(sx, 0.14, 0.05);
    root.add(rod);
    sideRods.push(rod);
  }

  // Front brass headlamp + glowing lens + volumetric night headlight beam cone!
  const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.1, 12), s.brassMat);
  lampHousing.rotation.x = Math.PI / 2;
  lampHousing.position.set(0, 0.52, 0.59);
  root.add(lampHousing);

  const lampLensMat = new THREE.MeshStandardMaterial({
    color: 0xfff8d8,
    emissive: new THREE.Color(0xffdf88),
    emissiveIntensity: 0.7,
  });
  const lampLens = new THREE.Mesh(new THREE.CircleGeometry(0.058, 12), lampLensMat);
  lampLens.position.set(0, 0.52, 0.645);
  root.add(lampLens);

  // Translucent soft-fading light cone ahead of the locomotive (zero hard cutoff!)
  const beamGeo = new THREE.ConeGeometry(0.92, 3.8, 20, 1, true);
  beamGeo.translate(0, -1.9, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    map: beamTexture || null,
    color: 0xffe49c,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.set(0, 0.48, 0.64);
  beam.rotation.x = 0.08;
  root.add(beam);

  // Warm glow sprite on headlamp
  const lampSpriteMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: 0xffe6a0,
    transparent: true,
    opacity: 0.25,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lampSprite = new THREE.Sprite(lampSpriteMat);
  lampSprite.position.set(0, 0.52, 0.67);
  lampSprite.scale.set(0.65, 0.65, 1);
  root.add(lampSprite);

  return {
    type: 'locomotive',
    root,
    wheels,
    windows,
    animals,
    sideRods,
    headlight: { lampLensMat, beamMat, lampSpriteMat },
    chimneyLocal: new THREE.Vector3(0, 0.9, 0.42),
    spawnAnim: 1,
    bounceVel: 0,
  };
}

/**
 * Create matching Coal Tender (Car 1)
 */
export function createTender() {
  const s = getShared();
  const root = new THREE.Group();
  const wheels = [];
  addUndercarriage(root, wheels, 0.92);

  const crimsonMat = makeEnamelMat(0xc42622);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.36, 0.86), crimsonMat);
  body.position.set(0, 0.39, 0);
  body.castShadow = true;
  root.add(body);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, 0.9), s.blackMat);
  trim.position.set(0, 0.57, 0);
  root.add(trim);

  // Sculpted coal mound
  for (let i = 0; i < 8; i++) {
    const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11 + (i % 3) * 0.03, 0), s.coalMat);
    lump.position.set(
      ((i % 3) - 1) * 0.13,
      0.57 + (i % 2) * 0.06,
      (Math.floor(i / 3) - 1) * 0.22
    );
    root.add(lump);
  }

  return {
    type: 'tender',
    root,
    wheels,
    windows: [],
    animals: [],
    spawnAnim: 1,
    bounceVel: 0,
  };
}

// Curated diverse sequence so every tap feels surprising and joyful!
const CAR_RECIPE_ORDER = [
  { kind: 'passenger', color: 0x2268b8, animal: 'bear' },
  { kind: 'giraffe', color: 0x3b7a3c },
  { kind: 'flower', color: 0xc9642c },
  { kind: 'passenger', color: 0xebb722, animal: 'bunny' },
  { kind: 'piano', color: 0x453226 },
  { kind: 'passenger', color: 0x2d8b4a, animal: 'cat' },
  { kind: 'cake', color: 0xf29eb4 },
  { kind: 'passenger', color: 0xcf2f2c, animal: 'fox' },
  { kind: 'elephant', color: 0x2c837c },
  { kind: 'cargo', color: 0x7a808a },
  { kind: 'dome', color: 0x7c44aa, animal: 'panda' },
  { kind: 'passenger', color: 0xe87424, animal: 'penguin' },
  { kind: 'gifts', color: 0xd93b58 },
  { kind: 'doubledecker', color: 0x1f827c, animal: 'bear' },
  { kind: 'carousel', color: 0xebb722 },
  { kind: 'bell', color: 0xcf2f2c },
  { kind: 'harvest', color: 0x5c8434 },
  { kind: 'caboose', color: 0xd94832 },
];

export function createTrainCar(carIndex, glowTexture) {
  const s = getShared();
  const root = new THREE.Group();
  const wheels = [];
  const windows = [];
  const animals = [];
  let spinPart = null;
  let bellPart = null;
  let specialKind = 'passenger';

  // Pick recipe: first cycle gives curated iconic variety, later cycles shift colors & animals!
  const cycle = Math.floor(carIndex / CAR_RECIPE_ORDER.length);
  const baseRecipe = CAR_RECIPE_ORDER[carIndex % CAR_RECIPE_ORDER.length];
  const color =
    cycle === 0
      ? baseRecipe.color
      : ENAMEL_PALETTE[(carIndex * 5 + cycle * 3) % ENAMEL_PALETTE.length];
  const animalSpeciesPool = ['bear', 'bunny', 'panda', 'fox', 'cat', 'penguin'];
  const animalSpecies =
    baseRecipe.animal || animalSpeciesPool[(carIndex + cycle) % animalSpeciesPool.length];
  const kind = baseRecipe.kind;
  specialKind = kind;

  addUndercarriage(root, wheels, 1.04);
  const bodyMat = makeEnamelMat(color);

  if (kind === 'passenger' || kind === 'doubledecker' || kind === 'dome') {
    const isDouble = kind === 'doubledecker';
    const isDome = kind === 'dome';
    const bodyH = isDouble ? 0.56 : 0.42;

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, bodyH, 0.98), bodyMat);
    body.position.y = 0.22 + bodyH * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);

    // Cream horizontal pinstripe band
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.572, 0.055, 0.99), s.roofCreamMat);
    stripe.position.y = 0.32;
    root.add(stripe);

    // Roof
    if (isDome) {
      const roofBase = new THREE.Mesh(new THREE.BoxGeometry(0.59, 0.06, 1.02), s.roofCreamMat);
      roofBase.position.y = 0.22 + bodyH + 0.02;
      root.add(roofBase);

      const glassMat = new THREE.MeshStandardMaterial({
        color: 0xa8dcf2,
        emissive: new THREE.Color(0xffd078),
        emissiveIntensity: 0.12,
        roughness: 0.12,
        metalness: 0.2,
        transparent: true,
        opacity: 0.72,
      });
      windows.push(glassMat);
      const domeMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.62, 12, 1, false, 0, Math.PI), glassMat);
      domeMesh.rotation.z = Math.PI / 2;
      domeMesh.rotation.y = Math.PI / 2;
      domeMesh.position.y = 0.22 + bodyH + 0.04;
      root.add(domeMesh);
    } else {
      const roof = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.295, 1.02, 10, 1, false, 0, Math.PI),
        carIndex % 2 === 0 ? s.roofCreamMat : s.roofDarkMat
      );
      roof.rotation.z = Math.PI / 2;
      roof.rotation.y = Math.PI / 2;
      roof.scale.set(1.0, 0.36, 1.0);
      roof.position.y = 0.22 + bodyH;
      roof.castShadow = true;
      root.add(roof);
    }

    // Glowing side windows (rows x 3 windows per side)
    const winMat = makeWindowMat();
    windows.push(winMat);
    const rows = isDouble ? [0.39, 0.62] : [0.46];
    for (const wy of rows) {
      for (const wz of [-0.3, 0, 0.3]) {
        for (const wx of [-0.286, 0.286]) {
          const wMesh = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.2), winMat);
          wMesh.position.set(wx, wy, wz);
          root.add(wMesh);
        }
      }
    }

    // Cute animal passenger peeking out from center window / dome!
    const ani = buildMiniAnimal(animalSpecies);
    if (isDome) {
      ani.position.set(0, 0.62, 0);
      ani.scale.setScalar(1.05);
    } else {
      const side = carIndex % 2 === 0 ? 1 : -1;
      ani.position.set(side * 0.27, 0.38, 0);
      ani.rotation.y = side * (Math.PI / 2);
      ani.scale.setScalar(0.85);
    }
    root.add(ani);
    animals.push(ani);
  } else if (kind === 'giraffe' || kind === 'elephant') {
    // Open safari flatbed with wooden railings (iconic from concept-densha-v2.webp!)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 1.0), bodyMat);
    deck.position.y = 0.25;
    deck.castShadow = true;
    root.add(deck);

    // Wooden fence rails
    const postGeo = new THREE.BoxGeometry(0.04, 0.24, 0.04);
    for (const px of [-0.26, 0.26]) {
      for (const pz of [-0.45, -0.15, 0.15, 0.45]) {
        const post = new THREE.Mesh(postGeo, s.lightWoodMat);
        post.position.set(px, 0.4, pz);
        root.add(post);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.94), s.lightWoodMat);
      rail.position.set(px, 0.48, 0);
      root.add(rail);
    }

    if (kind === 'giraffe') {
      for (const gz of [-0.22, 0.22]) {
        const gMesh = buildMiniAnimal('giraffe');
        gMesh.position.set(gz > 0 ? 0.04 : -0.04, 0.3, gz);
        gMesh.rotation.y = gz > 0 ? 0.35 : -0.45;
        root.add(gMesh);
        animals.push(gMesh);
      }
    } else {
      const eMesh = buildMiniAnimal('elephant');
      eMesh.position.set(0, 0.29, -0.02);
      eMesh.scale.setScalar(1.18);
      root.add(eMesh);
      animals.push(eMesh);
    }
  } else if (kind === 'flower') {
    // Iconic Flower Garden Car overflowing with colorful miniature flowers!
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.98), bodyMat);
    box.position.y = 0.33;
    box.castShadow = true;
    root.add(box);

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3a8030, roughness: 0.78 });
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), leafMat);
    mound.scale.set(0.95, 0.65, 1.45);
    mound.position.y = 0.48;
    root.add(mound);

    const flowerColors = [0xff5d8f, 0xffd63a, 0xffffff, 0xc77dff, 0xff8533, 0x56cfe1];
    const flGeo = new THREE.DodecahedronGeometry(0.075, 0);
    for (let i = 0; i < 20; i++) {
      const fm = new THREE.MeshStandardMaterial({
        color: flowerColors[i % flowerColors.length],
        emissive: new THREE.Color(flowerColors[i % flowerColors.length]),
        emissiveIntensity: 0.12,
        roughness: 0.5,
      });
      const fl = new THREE.Mesh(flGeo, fm);
      const a = (i / 20) * Math.PI * 2 * 2.3;
      const r = 0.1 + (i % 4) * 0.055;
      fl.position.set(
        Math.cos(a) * r,
        0.54 + Math.sin((i / 20) * Math.PI) * 0.16,
        ((i / 19) - 0.5) * 0.78
      );
      root.add(fl);
    }
  } else if (kind === 'piano') {
    // Open concert parlor car with miniature black grand piano + warm brass lamp!
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 1.0), s.darkWoodMat);
    deck.position.y = 0.26;
    deck.castShadow = true;
    root.add(deck);

    // Brass corner pillars + open canopy roof (matching concept-densha-v2.webp open parlor car!)
    const postGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.44, 6);
    for (const px of [-0.25, 0.25]) {
      for (const pz of [-0.42, 0.42]) {
        const p = new THREE.Mesh(postGeo, s.brassMat);
        p.position.set(px, 0.52, pz);
        root.add(p);
      }
    }
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.96), s.roofCreamMat);
    canopy.position.y = 0.75;
    canopy.castShadow = true;
    root.add(canopy);

    // Grand piano body
    const pianoBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.42), s.blackMat);
    pianoBody.position.set(-0.02, 0.44, 0.04);
    pianoBody.castShadow = true;
    root.add(pianoBody);
    // Open piano lid
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.022, 0.36), s.blackMat);
    lid.position.set(0.02, 0.58, 0.04);
    lid.rotation.z = -0.45;
    root.add(lid);
    // White ivory keyboard
    const keys = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.1), s.whiteMat);
    keys.position.set(-0.02, 0.45, -0.18);
    root.add(keys);

    // Warm parlor lamp
    const lampMat = makeWindowMat();
    windows.push(lampMat);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), lampMat);
    lamp.position.set(0.16, 0.56, -0.28);
    root.add(lamp);
  } else if (kind === 'cake') {
    // Festive strawberry shortcake wagon!
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.98), bodyMat);
    deck.position.y = 0.3;
    deck.castShadow = true;
    root.add(deck);

    const frosting = new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.42 });
    const berry = new THREE.MeshStandardMaterial({ color: 0xe62e45, roughness: 0.32 });
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.18, 14), frosting);
    tier1.position.y = 0.47;
    tier1.castShadow = true;
    root.add(tier1);
    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.14, 14), frosting);
    tier2.position.y = 0.62;
    root.add(tier2);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), berry);
      st.position.set(Math.cos(a) * 0.12, 0.71, Math.sin(a) * 0.12);
      root.add(st);
    }
    const candleMat = makeWindowMat();
    windows.push(candleMat);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), candleMat);
    flame.position.y = 0.78;
    root.add(flame);
  } else if (kind === 'cargo' || kind === 'harvest' || kind === 'gifts') {
    // Boxcar / Open Crate / Gift / Harvest wagon
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.98), bodyMat);
    wall.position.y = 0.34;
    wall.castShadow = true;
    root.add(wall);

    if (kind === 'cargo') {
      const crateGeo = new THREE.BoxGeometry(0.22, 0.22, 0.24);
      for (const [cx, cy, cz] of [
        [-0.12, 0.52, -0.26],
        [0.12, 0.52, -0.24],
        [0.0, 0.54, 0.05],
        [-0.1, 0.52, 0.3],
        [0.12, 0.52, 0.28],
      ]) {
        const cr = new THREE.Mesh(crateGeo, s.lightWoodMat);
        cr.position.set(cx, cy, cz);
        cr.rotation.y = cx * 0.8;
        cr.castShadow = true;
        root.add(cr);
      }
    } else if (kind === 'gifts') {
      const giftColors = [0xff4d6d, 0xffd166, 0x06d6a0, 0x118ab2, 0xc77dff];
      for (let i = 0; i < 5; i++) {
        const gm = makeEnamelMat(giftColors[i]);
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), gm);
        box.position.set(
          (i % 2 === 0 ? -0.11 : 0.11),
          i < 3 ? 0.5 : 0.68,
          (i - 2) * 0.19
        );
        box.rotation.y = i * 0.4;
        box.castShadow = true;
        root.add(box);
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.21, 0.04), s.brassMat);
        box.add(rib);
      }
    } else {
      // Harvest apples, oranges & pumpkins
      const fruitColors = [0xff7b1c, 0xe8312a, 0xf2c922, 0x62b832];
      const fGeo = new THREE.SphereGeometry(0.11, 8, 8);
      for (let i = 0; i < 7; i++) {
        const fm = makeEnamelMat(fruitColors[i % fruitColors.length]);
        const fr = new THREE.Mesh(fGeo, fm);
        fr.scale.set(1.1, 0.85, 1.1);
        fr.position.set((i % 2 === 0 ? -0.11 : 0.11), 0.52 + (i % 3 === 0 ? 0.08 : 0), (i - 3) * 0.12);
        root.add(fr);
      }
    }
  } else if (kind === 'carousel') {
    // Whimsical miniature spinning parasol carousel car!
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 1.0), bodyMat);
    deck.position.y = 0.29;
    deck.castShadow = true;
    root.add(deck);

    const spinner = new THREE.Group();
    spinner.position.set(0, 0.36, 0);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.48, 8), s.brassMat);
    pole.position.y = 0.24;
    spinner.add(pole);

    const coneColors = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0x6a4c93, 0xff924c];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const seat = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), makeEnamelMat(coneColors[i]));
      seat.position.set(Math.cos(a) * 0.18, 0.14, Math.sin(a) * 0.18);
      spinner.add(seat);
    }
    const umbrella = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.18, 8), makeEnamelMat(0xe84855));
    umbrella.position.y = 0.5;
    umbrella.castShadow = true;
    spinner.add(umbrella);
    root.add(spinner);
    spinPart = spinner;
  } else if (kind === 'bell') {
    // Bright Express Bell Car with swinging brass roof bell!
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.96), bodyMat);
    body.position.y = 0.4;
    body.castShadow = true;
    root.add(body);
    const winMat = makeWindowMat();
    windows.push(winMat);
    for (const wx of [-0.285, 0.285]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.44), winMat);
      w.position.set(wx, 0.44, 0);
      root.add(w);
    }
    const bellPivot = new THREE.Group();
    bellPivot.position.set(0, 0.72, 0);
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.18, 12), s.brassMat);
    bell.position.y = -0.07;
    bellPivot.add(bell);
    root.add(bellPivot);
    bellPart = bellPivot;
  } else {
    // Classic Wooden Cupola Caboose with warm glowing tail lantern!
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.84), bodyMat);
    body.position.y = 0.41;
    body.castShadow = true;
    root.add(body);

    const cupola = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.36), bodyMat);
    cupola.position.y = 0.68;
    cupola.castShadow = true;
    root.add(cupola);

    const cRoof = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.045, 0.42), s.roofDarkMat);
    cRoof.position.y = 0.8;
    root.add(cRoof);

    const winMat = makeWindowMat();
    windows.push(winMat);
    for (const wx of [-0.285, 0.285]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.15, 0.22), winMat);
      w.position.set(wx, 0.44, 0);
      root.add(w);
    }

    // Rear brass lantern
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xff6b4a,
      emissive: new THREE.Color(0xff5226),
      emissiveIntensity: 0.9,
    });
    windows.push(lanternMat);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), lanternMat);
    lantern.position.set(0, 0.46, -0.46);
    root.add(lantern);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture,
        color: 0xff7043,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.set(0, 0.46, -0.49);
    halo.scale.set(0.42, 0.42, 1);
    root.add(halo);
  }

  return {
    type: specialKind,
    root,
    wheels,
    windows,
    animals,
    spinPart,
    bellPart,
    spawnAnim: 0,
    bounceVel: 0,
    waveTimer: 0,
    color,
  };
}
