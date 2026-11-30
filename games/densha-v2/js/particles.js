import * as THREE from 'three';

/**
 * Pooled GPU-friendly particles & temporal traces:
 * - Wispy soft cotton-like locomotive steam & cottage chimney smoke sprites (rise, drift, expand, dissolve smoothly!)
 * - Drifting colorful flower petals & tree blossoms (flutter down, land on pond -> ripple & float -> dissolve)
 * - Coupling & Celebration golden sparkles / musical shimmers
 * - Night fireflies hovering over the pond & wildflowers
 * - Expanding concentric water ripple rings on the pond!
 */

export class ParticleSystem {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this._initSteamPool(80);
    this._initPetalPool(80);
    this._initSparklePool(110);
    this._initConfettiPool(280);
    this._initRipplePool(20);
    this._initFireflies(26);
  }

  _initSteamPool(maxCount) {
    // Soft translucent billowing cloud sprites (looks like authentic miniature cotton steam!)
    this.steam = [];
    for (let i = 0; i < maxCount; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.steam,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.root.add(sprite);
      this.steam.push({
        sprite,
        mat,
        alive: false,
        age: 0,
        life: 1,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        baseScale: 1,
        rotSpeed: (Math.random() - 0.5) * 0.9,
      });
    }
    this.steamCursor = 0;
  }

  _initPetalPool(maxCount) {
    const geo = new THREE.PlaneGeometry(0.11, 0.08);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    this.petalMesh = new THREE.InstancedMesh(geo, mat, maxCount);
    this.petalMesh.frustumCulled = false;
    this.root.add(this.petalMesh);

    this.petals = [];
    for (let i = 0; i < maxCount; i++) {
      this.petals.push({
        alive: false,
        age: 0,
        life: 1,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        phase: Math.random() * Math.PI * 2,
        landed: false,
        onWater: false,
        color: new THREE.Color(0xff9eb8),
      });
    }
    this.petalCursor = 0;
  }

  _initSparklePool(maxCount) {
    const geo = new THREE.OctahedronGeometry(0.09, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffe47a,
      transparent: true,
      opacity: 0.95,
    });
    this.sparkleMesh = new THREE.InstancedMesh(geo, mat, maxCount);
    this.sparkleMesh.frustumCulled = false;
    this.root.add(this.sparkleMesh);

    this.sparkles = [];
    for (let i = 0; i < maxCount; i++) {
      this.sparkles.push({
        alive: false,
        age: 0,
        life: 1,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        color: new THREE.Color(0xffe47a),
      });
    }
    this.sparkleCursor = 0;
  }

  _initConfettiPool(maxCount) {
    // Vivid, clearly visible celebration confetti strips fluttering over the station & whole town!
    const geo = new THREE.PlaneGeometry(0.24, 0.14);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.96,
    });
    this.confettiMesh = new THREE.InstancedMesh(geo, mat, maxCount);
    this.confettiMesh.frustumCulled = false;
    this.root.add(this.confettiMesh);

    this.confetti = [];
    for (let i = 0; i < maxCount; i++) {
      this.confetti.push({
        alive: false,
        age: 0,
        life: 4.5,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        phase: Math.random() * Math.PI * 2,
        scale: 1,
        landed: false,
        color: new THREE.Color(0xff4b6e),
      });
    }
    this.confettiCursor = 0;
  }

  _initRipplePool(maxCount) {
    const geo = new THREE.RingGeometry(0.175, 0.2, 28);
    geo.rotateX(-Math.PI / 2);
    this.ripples = [];
    for (let i = 0; i < maxCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xdaf2ff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.ripples.push({ mesh, mat, alive: false, age: 0, life: 1.4, scaleMax: 2.2 });
    }
    this.rippleCursor = 0;
  }

  _initFireflies(count) {
    this.fireflies = [];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.glow,
        color: i % 2 === 0 ? 0xffe878 : 0xc8ff88,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      const angle = (i / count) * Math.PI * 2;
      const rad = 2.0 + (i % 5) * 1.9;
      sp.position.set(-2.5 + Math.cos(angle) * rad, 0.7 + (i % 3) * 0.45, 3.2 + Math.sin(angle) * rad * 0.7);
      sp.scale.set(0.32, 0.32, 1);
      this.root.add(sp);
      this.fireflies.push({
        sprite: sp,
        mat,
        home: sp.position.clone(),
        phase: i * 1.37,
      });
    }
  }

  spawnSteam(pos, baseScale = 1.0, tintHex = 0xffffff, upward = 0.75) {
    const p = this.steam[this.steamCursor];
    this.steamCursor = (this.steamCursor + 1) % this.steam.length;
    p.alive = true;
    p.age = 0;
    p.life = 1.5 + Math.random() * 0.9;
    p.pos.copy(pos);
    p.vel.set((Math.random() - 0.5) * 0.25 + 0.16, upward + Math.random() * 0.32, (Math.random() - 0.5) * 0.25);
    p.baseScale = baseScale * 0.85;
    p.mat.color.setHex(tintHex);
    p.mat.rotation = Math.random() * Math.PI * 2;
    p.sprite.visible = true;
  }

  spawnPetal(pos, colorHex = null) {
    const p = this.petals[this.petalCursor];
    this.petalCursor = (this.petalCursor + 1) % this.petals.length;
    const palette = [0xff8ab4, 0xffe066, 0xfff8eb, 0xd49eff, 0xff9f59];
    p.alive = true;
    p.age = 0;
    p.life = 5.5 + Math.random() * 3.0;
    p.pos.copy(pos);
    p.vel.set((Math.random() - 0.5) * 0.45 + 0.15, 0.35 + Math.random() * 0.3, (Math.random() - 0.5) * 0.45);
    p.phase = Math.random() * Math.PI * 2;
    p.landed = false;
    p.onWater = false;
    p.color.setHex(colorHex || palette[Math.floor(Math.random() * palette.length)]);
  }

  spawnSparkleBurst(pos, count = 12, colorHex = 0xffe46b) {
    for (let i = 0; i < count; i++) {
      const p = this.sparkles[this.sparkleCursor];
      this.sparkleCursor = (this.sparkleCursor + 1) % this.sparkles.length;
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 0.8 + Math.random() * 1.4;
      p.alive = true;
      p.age = 0;
      p.life = 0.65 + Math.random() * 0.55;
      p.pos.copy(pos);
      p.vel.set(Math.cos(a) * spd, 1.1 + Math.random() * 1.3, Math.sin(a) * spd);
      p.color.setHex(colorHex);
    }
  }

  spawnConfettiBurst(pos, count = 42, spread = 2.6, upward = 4.6) {
    const palette = [
      0xff3b5c, // festive crimson
      0xffd93d, // bright gold
      0x38bdf8, // sky blue
      0x4ade80, // spring green
      0xf472b6, // sakura pink
      0xff8a2b, // tangerine
      0xc084fc, // lavender
      0xfffdf5, // crisp white
    ];
    for (let i = 0; i < count; i++) {
      const p = this.confetti[this.confettiCursor];
      this.confettiCursor = (this.confettiCursor + 1) % this.confetti.length;
      const a = Math.random() * Math.PI * 2;
      const spd = (0.25 + Math.random() * 0.85) * spread;
      p.alive = true;
      p.age = 0;
      p.life = 4.2 + Math.random() * 2.4;
      p.pos.set(
        pos.x + (Math.random() - 0.5) * 0.8,
        pos.y + Math.random() * 0.5,
        pos.z + (Math.random() - 0.5) * 0.8
      );
      p.vel.set(
        Math.cos(a) * spd,
        upward * (0.55 + Math.random() * 0.65),
        Math.sin(a) * spd
      );
      p.rot.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      p.rotVel.set(
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10
      );
      p.phase = Math.random() * Math.PI * 2;
      p.scale = 0.85 + Math.random() * 0.55;
      p.landed = false;
      p.color.setHex(palette[Math.floor(Math.random() * palette.length)]);
    }
  }

  spawnTownConfettiCelebration() {
    // Big fountain right over the Station + bursts across the entire town!
    this.spawnConfettiBurst(new THREE.Vector3(-1.35, 2.0, -3.1), 76, 3.2, 5.2);
    const townSpots = [
      new THREE.Vector3(2.35, 1.8, 0.55),   // Bakery
      new THREE.Vector3(-5.0, 1.8, -4.6),   // West cottages
      new THREE.Vector3(3.8, 1.8, -4.6),    // East cottages
      new THREE.Vector3(1.2, 2.2, -5.5),    // Schoolhouse
      new THREE.Vector3(-3.0, 1.8, 3.3),    // Pond / Bridge
      new THREE.Vector3(5.6, 2.1, 4.9),     // Clock tower / Park
      new THREE.Vector3(3.5, 1.7, 7.2),     // Foreground crossing
    ];
    for (let i = 0; i < townSpots.length; i++) {
      this.spawnConfettiBurst(townSpots[i], 24, 2.8, 4.4);
    }
  }

  spawnWaterRipple(x, z, scale = 1.0) {
    const r = this.ripples[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % this.ripples.length;
    r.alive = true;
    r.age = 0;
    r.life = 1.4 + Math.random() * 0.5;
    r.scaleMax = 2.6 * scale;
    r.mesh.position.set(x, -0.09, z);
    r.mesh.scale.set(0.2, 1, 0.2);
    r.mesh.visible = true;
  }

  _isOverPond(x, z) {
    const dx = (x + 2.9) / 3.1;
    const dz = (z - 5.1) / 2.05;
    return dx * dx + dz * dz < 1.0;
  }

  update(dt, time, nightFactor) {
    const dummy = new THREE.Object3D();

    // 1. Wispy cotton-like steam & chimney smoke sprites
    for (let i = 0; i < this.steam.length; i++) {
      const p = this.steam[i];
      if (!p.alive) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.alive = false;
        p.sprite.visible = false;
        continue;
      }
      const t = p.age / p.life;
      p.pos.addScaledVector(p.vel, dt);
      p.vel.x += Math.sin(time * 1.3 + i) * 0.1 * dt;
      p.vel.y *= 1 - dt * 0.65;

      const s = p.baseScale * (0.45 + t * 1.55);
      p.sprite.position.copy(p.pos);
      p.sprite.scale.set(s, s, 1);
      p.mat.rotation += p.rotSpeed * dt;
      // Smooth bell fade-in and gentle dissolve to 0
      const alpha = Math.sin(Math.min(1, t * 4.5) * Math.PI * 0.5) * Math.pow(1 - t, 1.35);
      p.mat.opacity = alpha * (0.68 - nightFactor * 0.18);
    }

    // 2. Flower petals & leaves
    for (let i = 0; i < this.petals.length; i++) {
      const p = this.petals[i];
      if (!p.alive) {
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        this.petalMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      p.age += dt;
      if (p.age >= p.life) {
        p.alive = false;
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        this.petalMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const t = p.age / p.life;
      if (!p.landed) {
        p.vel.y -= 0.72 * dt;
        p.vel.y = Math.max(p.vel.y, -0.45);
        p.pos.x += (p.vel.x + Math.sin(time * 3.4 + p.phase) * 0.35) * dt;
        p.pos.y += p.vel.y * dt;
        p.pos.z += (p.vel.z + Math.cos(time * 2.9 + p.phase) * 0.3) * dt;

        const overPond = this._isOverPond(p.pos.x, p.pos.z);
        const groundY = overPond ? -0.1 : 0.09;
        if (p.pos.y <= groundY) {
          p.pos.y = groundY;
          p.landed = true;
          p.onWater = overPond;
          if (overPond) this.spawnWaterRipple(p.pos.x, p.pos.z, 0.55);
        }
      } else if (p.onWater) {
        p.pos.x += 0.14 * dt;
        p.pos.z += Math.sin(time * 1.5 + p.phase) * 0.06 * dt;
      }

      const fade = t > 0.75 ? 1 - (t - 0.75) / 0.25 : 1;
      dummy.position.copy(p.pos);
      if (p.landed) {
        dummy.rotation.set(-Math.PI / 2, p.phase + time * (p.onWater ? 0.4 : 0), 0);
      } else {
        dummy.rotation.set(time * 3 + p.phase, time * 2.5, Math.sin(time * 4 + p.phase));
      }
      dummy.scale.setScalar(Math.max(0.001, fade));
      dummy.updateMatrix();
      this.petalMesh.setMatrixAt(i, dummy.matrix);
      this.petalMesh.setColorAt(i, p.color);
    }
    this.petalMesh.instanceMatrix.needsUpdate = true;
    if (this.petalMesh.instanceColor) this.petalMesh.instanceColor.needsUpdate = true;

    // 3. Golden sparkles & musical shimmers
    for (let i = 0; i < this.sparkles.length; i++) {
      const p = this.sparkles[i];
      if (!p.alive) {
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        this.sparkleMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      p.age += dt;
      if (p.age >= p.life) {
        p.alive = false;
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        this.sparkleMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const t = p.age / p.life;
      p.vel.y -= 2.4 * dt;
      p.pos.addScaledVector(p.vel, dt);
      const s = (1 - t) * (0.9 + Math.sin(t * Math.PI * 5) * 0.25);
      dummy.position.copy(p.pos);
      dummy.rotation.set(time * 6, time * 5, 0);
      dummy.scale.setScalar(Math.max(0.001, s));
      dummy.updateMatrix();
      this.sparkleMesh.setMatrixAt(i, dummy.matrix);
      this.sparkleMesh.setColorAt(i, p.color);
    }
    this.sparkleMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkleMesh.instanceColor) this.sparkleMesh.instanceColor.needsUpdate = true;

    // 3b. Festive tumbling celebration confetti
    for (let i = 0; i < this.confetti.length; i++) {
      const p = this.confetti[i];
      if (!p.alive) {
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        this.confettiMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      p.age += dt;
      if (p.age >= p.life) {
        p.alive = false;
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        this.confettiMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const t = p.age / p.life;
      if (!p.landed) {
        // Air drag + gentle gravity so confetti blooms up fast then flutters slowly down
        p.vel.x *= Math.max(0, 1 - dt * 1.4);
        p.vel.z *= Math.max(0, 1 - dt * 1.4);
        p.vel.y = Math.max(-0.95, p.vel.y - 4.2 * dt);
        p.pos.x += (p.vel.x + Math.sin(time * 4.5 + p.phase) * 0.65) * dt;
        p.pos.y += p.vel.y * dt;
        p.pos.z += (p.vel.z + Math.cos(time * 3.8 + p.phase) * 0.65) * dt;
        p.rot.x += p.rotVel.x * dt;
        p.rot.y += p.rotVel.y * dt;
        p.rot.z += p.rotVel.z * dt;

        const overPond = this._isOverPond(p.pos.x, p.pos.z);
        const groundY = overPond ? -0.09 : 0.11;
        if (p.pos.y <= groundY) {
          p.pos.y = groundY;
          p.landed = true;
          p.rot.set(-Math.PI / 2, p.phase, 0);
        }
      }
      const fade = t > 0.78 ? 1 - (t - 0.78) / 0.22 : 1;
      dummy.position.copy(p.pos);
      dummy.rotation.set(p.rot.x, p.rot.y, p.rot.z);
      dummy.scale.setScalar(Math.max(0.001, p.scale * fade));
      dummy.updateMatrix();
      this.confettiMesh.setMatrixAt(i, dummy.matrix);
      this.confettiMesh.setColorAt(i, p.color);
    }
    this.confettiMesh.instanceMatrix.needsUpdate = true;
    if (this.confettiMesh.instanceColor) this.confettiMesh.instanceColor.needsUpdate = true;

    // 4. Water ripples expanding & fading
    for (let i = 0; i < this.ripples.length; i++) {
      const r = this.ripples[i];
      if (!r.alive) continue;
      r.age += dt;
      if (r.age >= r.life) {
        r.alive = false;
        r.mesh.visible = false;
        continue;
      }
      const t = r.age / r.life;
      const sc = 0.2 + t * r.scaleMax;
      r.mesh.scale.set(sc, 1, sc);
      r.mat.opacity = (1 - t) * 0.3;
    }

    // 5. Night fireflies
    for (let i = 0; i < this.fireflies.length; i++) {
      const f = this.fireflies[i];
      if (nightFactor < 0.15) {
        f.mat.opacity = 0;
        continue;
      }
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.8 + f.phase);
      f.mat.opacity = nightFactor * (0.25 + pulse * 0.72);
      f.sprite.position.set(
        f.home.x + Math.sin(time * 0.8 + f.phase) * 0.7,
        f.home.y + Math.cos(time * 1.2 + f.phase) * 0.35,
        f.home.z + Math.cos(time * 0.7 + f.phase * 1.3) * 0.65
      );
    }
  }
}
