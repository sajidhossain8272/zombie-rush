import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import { AudioEngine } from './AudioEngine.js';
import { Network } from './Network.js';
import { UI } from './UI.js';

export class Game {
  constructor() {
    this.ui = new UI(this);
    this.network = new Network(this);
    
    this.state = 'LOBBY'; 
    
    this.players = new Map();
    this.zombies = new Map();
    
    this.moveState = { forward: false, backward: false, left: false, right: false, sprint: false };
    
    this.velocity = new THREE.Vector3();
    this.isShooting = false;
    this.fireCooldown = 0;
    this.audio = new AudioEngine();

    // Weapon Ammo state
    this.ammo = 30;
    this.maxAmmo = 30;
    this.totalAmmo = Infinity; // Infinite reserve ammo — reload still required
    this.isReloading = false;
    this.reloadTimer = 0;

    // ADS (Aim Down Sights) states
    this.isAiming = false;
    this.hipfirePos = new THREE.Vector3(0.15, -0.2, -0.6);
    this.adsPos = new THREE.Vector3(0.0, -0.14, -0.45);
    this.currentGunPos = new THREE.Vector3().copy(this.hipfirePos);
    
    this.recoilOffset = new THREE.Vector3(0, 0, 0);
    this.recoilRotation = 0;
    this.recoilTimer = 0;
    this.recoilPitch = 0; // accumulated upward recoil pitch (radians)

    // Physics States
    this.isGrounded = true;
    this.landingDip = 0;
    this.footstepTimer = 0.55;

    // Arrays for effects
    this.tracers = [];
    this.particles = [];
    this.wallMeshes = [];
    this.walls = [];

    this.initThree();
    this.setupInputs();
    this.direction = new THREE.Vector3();
    
    this.prevTime = performance.now();
    
    this.myPlayerId = null;
    this.myHealth = 100;
    
    this.animate();
  }

  initThree() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050508);
    this.scene.fog = new THREE.Fog(0x050508, 10, 45);

    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.y = 1.6;

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.appendChild(this.renderer.domElement);

    // Controls
    this.controls = new PointerLockControls(this.camera, document.body);
    this.scene.add(this.camera);

    // Lighting
    const dirLight = new THREE.DirectionalLight(0x223344, 0.4);
    dirLight.position.set(-50, 80, 50);
    dirLight.castShadow = true;
    this.scene.add(dirLight);
    
    const ambientLight = new THREE.AmbientLight(0x11111a);
    this.scene.add(ambientLight);

    // Player Flashlight SpotLight
    this.flashlight = new THREE.SpotLight(0xffffff, 4.0, 45, Math.PI / 5, 0.6, 1);
    this.flashlight.castShadow = true;
    this.flashlight.shadow.mapSize.width = 1024;
    this.flashlight.shadow.mapSize.height = 1024;
    this.flashlight.shadow.camera.near = 0.1;
    this.flashlight.shadow.camera.far = 45;
    this.flashlight.shadow.bias = -0.001;
    this.camera.add(this.flashlight);

    this.flashlightTarget = new THREE.Object3D();
    this.flashlightTarget.position.set(0, 0, -10);
    this.camera.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Textures
    const textureLoader = new THREE.TextureLoader();
    
    const groundTex = textureLoader.load('/assets/ground.png');
    groundTex.wrapS = THREE.RepeatWrapping;
    groundTex.wrapT = THREE.RepeatWrapping;
    groundTex.repeat.set(50, 50);

    this.zombieTex = textureLoader.load('/assets/zombie.png');

    const floorGeometry = new THREE.PlaneGeometry(1000, 1000);
    const floorMaterial = new THREE.MeshStandardMaterial({ 
      map: groundTex,
      roughness: 0.8,
      metalness: 0.2
    });
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    
    // Shared Geometries and Materials
    this.bloodGeo = new THREE.BoxGeometry(0.15, 0.15, 0.15);
    this.bloodMat = new THREE.MeshBasicMaterial({ color: 0xaa0000 });
    
    this.playerGeo = new THREE.CylinderGeometry(0.5, 0.5, 2, 8);
    this.playerMat = new THREE.MeshStandardMaterial({ color: 0x00ff00 });

    this.zombieGeo = new THREE.PlaneGeometry(1.2, 2.4);
    this.zombieMat = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: this.zombieTex }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 mvPosition = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          mvPosition.xy += position.xy;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D map;
        varying vec2 vUv;
        void main() {
          vec4 color = texture2D(map, vUv);
          float maxRB = max(color.r, color.b);
          if(color.g > 0.4 && color.g > maxRB * 1.1) discard;
          gl_FragColor = color;
        }
      `,
      transparent: true,
      side: THREE.DoubleSide
    });

    // Gun mesh attached to camera
    const gunTex = textureLoader.load('/assets/ak47_hands.png');
    const gunMat = new THREE.ShaderMaterial({
      uniforms: { map: { value: gunTex } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D map;
        varying vec2 vUv;
        void main() {
          vec4 color = texture2D(map, vUv);
          if (color.r > 0.8 && color.g > 0.8 && color.b > 0.8) discard;
          gl_FragColor = color;
        }
      `,
      transparent: true,
      depthTest: false
    });
    
    this.gunMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), gunMat);
    this.gunMesh.position.copy(this.hipfirePos);
    this.camera.add(this.gunMesh);
    
    // Muzzle Flash
    this.muzzleFlash = new THREE.PointLight(0xffaa00, 0, 15);
    this.muzzleFlash.position.set(0.15, -0.1, -1.0);
    this.camera.add(this.muzzleFlash);

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  buildWalls(wallsData) {
    // Clear old walls
    this.wallMeshes.forEach(w => this.scene.remove(w));
    this.walls = [];
    this.wallMeshes = [];

    const textureLoader = new THREE.TextureLoader();
    const wallTex = textureLoader.load('/assets/wall.png');
    wallTex.wrapS = THREE.RepeatWrapping;
    wallTex.wrapT = THREE.RepeatWrapping;
    wallTex.repeat.set(2, 1);

    const wallGeo = new THREE.BoxGeometry(2, 4, 10);
    const wallMat = new THREE.MeshStandardMaterial({ 
      map: wallTex,
      roughness: 0.9 
    });

    wallsData.forEach(w => {
      const wall = new THREE.Mesh(wallGeo, wallMat);
      wall.position.set(w.x, w.y, w.z);
      wall.rotation.y = w.rotationY;
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.scene.add(wall);

      wall.geometry.computeBoundingBox();
      wall.updateMatrixWorld();
      this.walls.push(new THREE.Box3().setFromObject(wall));
      this.wallMeshes.push(wall);
    });
  }

  setupInputs() {
    const onKeyDown = (event) => {
      if (this.state !== 'PLAYING' || !this.controls.isLocked) return;

      switch (event.code) {
        case 'ArrowUp':
        case 'KeyW': this.moveState.forward = true; break;
        case 'ArrowLeft':
        case 'KeyA': this.moveState.left = true; break;
        case 'ArrowDown':
        case 'KeyS': this.moveState.backward = true; break;
        case 'ArrowRight':
        case 'KeyD': this.moveState.right = true; break;
        case 'ShiftLeft': this.moveState.sprint = true; break;
        case 'Space':
          if (this.isGrounded) {
            this.velocity.y = 8.0; // Realistic jump height velocity
            this.isGrounded = false;
            this.audio.playJump();
          }
          break;
        case 'KeyR':
          if (this.ammo < this.maxAmmo && this.totalAmmo > 0 && !this.isReloading) {
            this.startReload();
          }
          break;
      }
    };

    const onKeyUp = (event) => {
      switch (event.code) {
        case 'ArrowUp':
        case 'KeyW': this.moveState.forward = false; break;
        case 'ArrowLeft':
        case 'KeyA': this.moveState.left = false; break;
        case 'ArrowDown':
        case 'KeyS': this.moveState.backward = false; break;
        case 'ArrowRight':
        case 'KeyD': this.moveState.right = false; break;
        case 'ShiftLeft': this.moveState.sprint = false; break;
      }
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    
    document.addEventListener('click', (event) => {
      if (this.state === 'PLAYING' && !this.controls.isLocked) {
        this.controls.lock();
      }
    });

    document.addEventListener('contextmenu', (event) => {
      if (this.state === 'PLAYING' && this.controls.isLocked) {
        event.preventDefault();
      }
    });

    document.addEventListener('mousedown', (event) => {
      if (this.state === 'PLAYING' && this.controls.isLocked) {
        if (event.button === 0) {
          this.isShooting = true;
        } else if (event.button === 2) {
          this.isAiming = true;
          this.audio.playADS(true);
        }
      }
    });

    document.addEventListener('mouseup', (event) => {
      if (event.button === 0) {
        this.isShooting = false;
      } else if (event.button === 2) {
        this.isAiming = false;
        this.audio.playADS(false);
      }
    });
  }

  lockPointer() {
    this.controls.lock();
  }

  unlockPointer() {
    this.controls.unlock();
  }

  startReload() {
    this.isReloading = true;
    this.reloadTimer = 1.3; // 1.3 seconds reload time
    this.audio.playReload();
  }

  shoot() {
    if (this.state !== 'PLAYING' || !this.controls.isLocked || this.isReloading) return;

    if (this.ammo <= 0) {
      this.audio.playDryFire();
      this.fireCooldown = 0.3; // click delay
      if (this.totalAmmo > 0) {
        this.startReload();
      }
      return;
    }

    this.ammo--;
    this.ui.updateAmmo(this.ammo, this.totalAmmo);

    // Camera recoil kickback (stored separately, NOT written to camera.rotation)
    const recoilMult = this.isAiming ? 0.35 : 1.0;
    this.recoilPitch += 0.018 * recoilMult;

    // Recoil offset variables for gun animation LERP
    this.recoilOffset.z += 0.06 * recoilMult;
    this.recoilOffset.y += 0.02 * recoilMult;
    this.recoilRotation += 0.03 * recoilMult;

    // Trigger muzzle flash light intensity
    this.muzzleFlash.intensity = 3.5;
    
    // Spawn muzzle smoke particles
    this.spawnMuzzleSmoke();

    this.audio.playGunshot();

    // Raycast with spread (ADS reduces spread significantly)
    const spreadMult = this.isAiming ? 0.15 : 1.0;
    const spreadX = (Math.random() - 0.5) * 0.035 * spreadMult;
    const spreadY = (Math.random() - 0.5) * 0.035 * spreadMult;
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(spreadX, spreadY), this.camera);

    const targets = [...Array.from(this.zombies.values()), ...this.wallMeshes];
    const intersects = raycaster.intersectObjects(targets);

    // Muzzle position in camera local space
    const muzzleLocal = new THREE.Vector3(this.isAiming ? 0.0 : 0.1, -0.15, -0.5);
    const muzzleWorld = muzzleLocal.clone().applyMatrix4(this.camera.matrixWorld);
    let hitPoint;

    if (intersects.length > 0) {
      const hitObject = intersects[0].object;
      hitPoint = intersects[0].point;
      
      const isZombie = hitObject.userData && hitObject.userData.id !== undefined;
      
      if (isZombie) {
        const hitId = hitObject.userData.id;
        this.network.sendShoot(hitId);
        
        // Spawn blood splash at hit position
        this.spawnBlood(hitPoint);
        this.audio.playZombieHurt();
      } else {
        this.network.sendShoot(null);
        // Hit wall/floor: Spawn sparks bouncing off collision point
        const normal = intersects[0].face ? intersects[0].face.normal.clone() : null;
        if (normal && intersects[0].object) {
          normal.applyQuaternion(intersects[0].object.quaternion); // world space normal
        }
        this.spawnSparks(hitPoint, normal);
      }
    } else {
      this.network.sendShoot(null);
      // Project into air if missed
      const forwardDir = new THREE.Vector3(spreadX, spreadY, -0.5).normalize();
      forwardDir.applyQuaternion(this.camera.quaternion);
      hitPoint = muzzleWorld.clone().add(forwardDir.multiplyScalar(45));
    }

    this.spawnTracer(muzzleWorld, hitPoint);
  }

  spawnMuzzleSmoke() {
    const smokeGeo = new THREE.BoxGeometry(0.04, 0.04, 0.04);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0xbbbbbb,
      transparent: true,
      opacity: 0.45
    });

    const muzzleLocal = new THREE.Vector3(this.isAiming ? 0.0 : 0.1, -0.15, -0.5);
    const muzzleWorld = muzzleLocal.clone().applyMatrix4(this.camera.matrixWorld);

    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(smokeGeo, smokeMat);
      p.position.copy(muzzleWorld);
      this.scene.add(p);

      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 0.02,
        Math.random() * 0.03 + 0.01,
        (Math.random() - 0.5) * 0.02
      );

      this.particles.push({
        mesh: p,
        velocity: velocity,
        life: 18,
        maxLife: 18,
        decay: () => {
          p.scale.multiplyScalar(1.04);
          return false;
        },
        dispose: () => {
          smokeGeo.dispose();
          smokeMat.dispose();
        }
      });
    }
  }

  spawnSparks(position, normal) {
    const sparkGeo = new THREE.BoxGeometry(0.03, 0.03, 0.03);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffdd88 });

    for (let i = 0; i < 7; i++) {
      const p = new THREE.Mesh(sparkGeo, sparkMat);
      p.position.copy(position);
      this.scene.add(p);

      const speed = 0.06 + Math.random() * 0.06;
      let velocity;
      if (normal) {
        velocity = normal.clone().multiplyScalar(speed).add(new THREE.Vector3(
          (Math.random() - 0.5) * 0.06,
          (Math.random() - 0.5) * 0.06,
          (Math.random() - 0.5) * 0.06
        ));
      } else {
        velocity = new THREE.Vector3(
          (Math.random() - 0.5) * 0.12,
          Math.random() * 0.12,
          (Math.random() - 0.5) * 0.12
        );
      }

      this.particles.push({
        mesh: p,
        velocity: velocity,
        life: 20,
        maxLife: 20,
        decay: () => {
          velocity.y -= 0.005; // gravity
          return false;
        },
        dispose: () => {
          sparkGeo.dispose();
          sparkMat.dispose();
        }
      });
    }
  }

  spawnTracer(start, end) {
    const points = [start, end];
    const tracerGeo = new THREE.BufferGeometry().setFromPoints(points);
    const tracerMat = new THREE.LineBasicMaterial({
      color: 0xffbb55,
      transparent: true,
      opacity: 0.95
    });
    const tracer = new THREE.Line(tracerGeo, tracerMat);
    this.scene.add(tracer);

    this.tracers.push({
      mesh: tracer,
      life: 0.08,
      maxLife: 0.08
    });
  }

  spawnBloodSplat(x, z) {
    const size = 0.2 + Math.random() * 0.25;
    const splatGeo = new THREE.PlaneGeometry(size, size);
    const splatMat = new THREE.MeshBasicMaterial({
      color: 0x770000,
      transparent: true,
      opacity: 0.85,
      depthWrite: false
    });
    const splat = new THREE.Mesh(splatGeo, splatMat);
    splat.rotation.x = -Math.PI / 2;
    splat.position.set(x, 0.01 + Math.random() * 0.001, z);
    this.scene.add(splat);

    // Remove blood stains after 15 seconds
    setTimeout(() => {
      let fadeLife = 10;
      const fade = () => {
        fadeLife--;
        splat.material.opacity = (fadeLife / 10) * 0.85;
        if (fadeLife > 0) {
          setTimeout(fade, 100);
        } else {
          this.scene.remove(splat);
          splatGeo.dispose();
          splatMat.dispose();
        }
      };
      fade();
    }, 15000);
  }

  spawnBlood(position) {
    for (let i = 0; i < 9; i++) {
      const p = new THREE.Mesh(this.bloodGeo, this.bloodMat);
      p.position.copy(position);
      this.scene.add(p);

      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 0.15,
        Math.random() * 0.15 + 0.05,
        (Math.random() - 0.5) * 0.15
      );

      this.particles.push({
        mesh: p,
        velocity: velocity,
        life: 25,
        maxLife: 25,
        decay: () => {
          velocity.y -= 0.008; // gravity
          if (p.position.y <= 0.025) {
            this.spawnBloodSplat(p.position.x, p.position.z);
            return true; // remove particle
          }
          return false;
        },
        dispose: () => {
          // Shared geometry, no need to dispose
        }
      });
    }
  }

  playLandingEffect(fallVelocity) {
    const intensity = Math.min(Math.abs(fallVelocity) / 10, 1.0);
    this.landingDip = 0.16 * intensity;
    this.audio.playLanding(intensity);
  }

  playShootEffect(playerId) {
    if (this.players.has(playerId)) {
      this.audio.playGunshot();
    }
  }

  removeZombie(id) {
    if (this.zombies.has(id)) {
      const z = this.zombies.get(id);
      this.scene.remove(z);
      this.zombies.delete(id);
    }
  }

  updateState(serverState) {
    if (serverState.state === 'PLAYING') {
      if (this.state !== 'PLAYING') {
        this.state = 'PLAYING';
        this.ui.startGame();
        this.ui.updateAmmo(this.ammo, this.totalAmmo);
      }
      // Load synchronized walls once when server provides them
      if (this.walls.length === 0 && serverState.walls && serverState.walls.length > 0) {
        this.buildWalls(serverState.walls);
      }
    } else if (serverState.state === 'GAMEOVER' && this.state !== 'GAMEOVER') {
      this.state = 'GAMEOVER';
      this.ui.showGameOver(0, serverState.wave);
    }

    if (this.state === 'LOBBY' || this.state === 'WAITING') {
      this.ui.updatePlayersCount(serverState.players.length);
      return;
    }

    // Update players
    const currentPlayers = new Set();
    serverState.players.forEach(pData => {
      currentPlayers.add(pData.id);
      
      if (pData.id === this.network.socket.id) {
        // Me
        this.myPlayerId = pData.id;
        if (pData.health < this.myHealth) {
          this.ui.showDamageOverlay();
          this.audio.playPlayerHurt();
        }
        this.myHealth = pData.health;
        this.ui.updateHUD(pData.health, pData.kills, serverState.wave);
        
        if (this.state === 'GAMEOVER') {
          this.ui.showGameOver(pData.kills, serverState.wave);
        }
      } else {
        // Other player
        if (!this.players.has(pData.id)) {
          const mesh = new THREE.Mesh(this.playerGeo, this.playerMat);
          mesh.castShadow = true;
          this.scene.add(mesh);
          this.players.set(pData.id, mesh);
        }
        
        const mesh = this.players.get(pData.id);
        if (pData.isDead) {
          mesh.rotation.x = -Math.PI / 2;
          mesh.position.y = 0.5;
        } else {
          mesh.position.set(pData.position.x, pData.position.y, pData.position.z);
          mesh.rotation.y = pData.rotation.y;
        }
      }
    });

    // Remove disconnected players
    for (const id of this.players.keys()) {
      if (!currentPlayers.has(id)) {
        this.scene.remove(this.players.get(id));
        this.players.delete(id);
      }
    }

    // Update zombies
    const currentZombies = new Set();
    serverState.zombies.forEach(zData => {
      currentZombies.add(zData.id);
      
      if (!this.zombies.has(zData.id)) {
        const mesh = new THREE.Mesh(this.zombieGeo, this.zombieMat);
        mesh.userData.id = zData.id;
        this.scene.add(mesh);
        this.zombies.set(zData.id, mesh);
      }
      
      const mesh = this.zombies.get(zData.id);
      mesh.position.set(zData.position.x, zData.position.y + 1.2, zData.position.z);
    });

    // Remove dead zombies
    for (const id of this.zombies.keys()) {
      if (!currentZombies.has(id)) {
        this.removeZombie(id);
      }
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const time = performance.now();
    let delta = (time - this.prevTime) / 1000;
    this.prevTime = time;
    
    // Clamp delta to prevent physics explosions
    if (delta > 0.1) delta = 0.1;

    if (this.controls.isLocked === true && this.state === 'PLAYING') {
      const onGround = this.camera.position.y <= 1.6;
      const friction = onGround ? 10.0 : 2.0;

      // Handle reload timers
      if (this.isReloading) {
        this.reloadTimer -= delta;
        if (this.reloadTimer <= 0) {
          this.ammo = this.maxAmmo; // Refill magazine fully
          // totalAmmo stays Infinity — no subtraction needed
          this.isReloading = false;
          this.ui.updateAmmo(this.ammo, this.totalAmmo);
        }
      }

      // Smoothly interpolate Camera FOV (Zoom ADS)
      const targetFOV = this.isAiming ? 53 : 75;
      if (this.camera.fov !== targetFOV) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFOV, 12 * delta);
        this.camera.updateProjectionMatrix();
      }

      this.velocity.x -= this.velocity.x * friction * delta;
      this.velocity.z -= this.velocity.z * friction * delta;
      this.velocity.y -= 9.8 * 12.0 * delta; 

      this.direction.z = Number(this.moveState.forward) - Number(this.moveState.backward);
      this.direction.x = Number(this.moveState.right) - Number(this.moveState.left);
      this.direction.normalize(); 

      // Speed configuration: Sprinting vs aiming vs walking
      let speed = 40.0;
      if (this.isAiming) {
        speed = 18.0; // slow down when aiming
      } else if (this.moveState.sprint) {
        speed = 75.0;
      }

      if (this.moveState.forward || this.moveState.backward) this.velocity.z -= this.direction.z * speed * delta;
      if (this.moveState.left || this.moveState.right) this.velocity.x -= this.direction.x * speed * delta;

      // Custom Bounding Box retrieval
      const getPlayerBox = (pos) => {
        return new THREE.Box3(
          new THREE.Vector3(pos.x - 0.35, pos.y - 1.5, pos.z - 0.35),
          new THREE.Vector3(pos.x + 0.35, pos.y + 0.3, pos.z + 0.35)
        );
      };

      // sliding wall collision: Resolve X and Z independently
      const posBeforeX = this.camera.position.clone();
      this.controls.moveRight(-this.velocity.x * delta);
      let collidedX = false;
      let playerBox = getPlayerBox(this.camera.position);
      for (const wallBox of this.walls) {
        if (playerBox.intersectsBox(wallBox)) {
          collidedX = true;
          break;
        }
      }
      if (collidedX) {
        this.camera.position.copy(posBeforeX);
        this.velocity.x = 0;
      }

      const posBeforeZ = this.camera.position.clone();
      this.controls.moveForward(-this.velocity.z * delta);
      let collidedZ = false;
      playerBox = getPlayerBox(this.camera.position);
      for (const wallBox of this.walls) {
        if (playerBox.intersectsBox(wallBox)) {
          collidedZ = true;
          break;
        }
      }
      if (collidedZ) {
        this.camera.position.copy(posBeforeZ);
        this.velocity.z = 0;
      }

      // Apply vertical gravity
      this.camera.position.y += (this.velocity.y * delta); 

      // Ground landing checks
      if (this.camera.position.y < 1.6) {
        if (!this.isGrounded) {
          this.isGrounded = true;
          this.playLandingEffect(this.velocity.y);
        }
        this.velocity.y = 0;
        this.camera.position.y = 1.6;
      }

      // Decay landing dip effect
      if (this.landingDip > 0) {
        this.landingDip -= delta * 0.75;
        if (this.landingDip < 0) this.landingDip = 0;
      }

      // Footstep audio triggers
      if (onGround && (Math.abs(this.velocity.x) > 0.8 || Math.abs(this.velocity.z) > 0.8)) {
        this.footstepTimer -= delta;
        if (this.footstepTimer <= 0) {
          const isSprint = this.moveState.sprint && !this.isAiming;
          this.audio.playFootstep(isSprint);
          this.footstepTimer = isSprint ? 0.32 : 0.58;
        }
      }

      // Weapon mesh centering LERP (Hipfire -> ADS)
      let targetGunPos = this.isAiming ? this.adsPos : this.hipfirePos;
      if (this.isReloading) {
        // Reload animation: Gun moves down then back up
        const progress = this.reloadTimer / 1.3; // 1 -> 0
        const dropY = -0.7;
        const currentY = Math.sin(progress * Math.PI) * (dropY - this.hipfirePos.y) + this.hipfirePos.y;
        targetGunPos = new THREE.Vector3(this.hipfirePos.x, currentY, this.hipfirePos.z);
      }
      this.currentGunPos.lerp(targetGunPos, 14 * delta);

      // Decay weapon shooting recoils
      this.recoilOffset.lerp(new THREE.Vector3(0, 0, 0), 10 * delta);
      this.recoilRotation = THREE.MathUtils.lerp(this.recoilRotation, 0, 10 * delta);

      // Decay recoil pitch back to zero smoothly (never write to camera.rotation directly)
      this.recoilPitch = THREE.MathUtils.lerp(this.recoilPitch, 0, 10 * delta);

      // Weapon movement bobbing
      let bobX = 0;
      let bobY = 0;
      if (onGround && (Math.abs(this.velocity.x) > 0.8 || Math.abs(this.velocity.z) > 0.8)) {
        const speedFactor = this.moveState.sprint ? 0.016 : 0.01;
        bobX = Math.cos(time * speedFactor) * 0.014;
        bobY = Math.sin(time * speedFactor * 2) * 0.014;
        
        if (this.isAiming) {
          bobX *= 0.15;
          bobY *= 0.15;
        }
      }

      // Update gun mesh positions with bobs and offsets
      this.gunMesh.position.copy(this.currentGunPos).add(new THREE.Vector3(
        bobX,
        bobY + this.recoilOffset.y,
        this.recoilOffset.z
      ));
      this.gunMesh.rotation.z = this.recoilRotation;

      // Shooting trigger logic
      if (this.isShooting && this.fireCooldown <= 0) {
        this.shoot();
        this.fireCooldown = 0.125; // ~8 rounds per second
      }
      if (this.fireCooldown > 0) this.fireCooldown -= delta;
      
      // Muzzle flash decay
      if (this.muzzleFlash.intensity > 0) {
        this.muzzleFlash.intensity -= delta * 30;
      }
      
      if (this.myHealth > 0) {
        // Send state to server
        const pos = this.camera.position;
        const euler = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
        
        this.network.sendMove(
          { x: pos.x, y: pos.y, z: pos.z },
          { y: euler.y }
        );
      }
    }

    // Process tracers decay
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= delta;
      t.mesh.material.opacity = Math.max(0, t.life / t.maxLife);
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        t.mesh.geometry.dispose();
        t.mesh.material.dispose();
        this.tracers.splice(i, 1);
      }
    }

    // Process visual particles decay
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life--;
      
      let shouldRemove = false;
      if (p.decay) {
        shouldRemove = p.decay();
      }

      p.mesh.position.add(p.velocity);
      p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);

      if (p.life <= 0 || shouldRemove) {
        this.scene.remove(p.mesh);
        if (p.dispose) p.dispose();
        this.particles.splice(i, 1);
      }
    }

    // Apply vertical landingDip + recoilPitch offsets temporarily for rendering
    const originalY = this.camera.position.y;
    this.camera.position.y -= this.landingDip;

    // Apply recoil pitch as a temporary quaternion offset (does not corrupt PointerLockControls)
    const recoilQuat = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(1, 0, 0), // local pitch axis
      -this.recoilPitch
    );
    const originalQuat = this.camera.quaternion.clone();
    this.camera.quaternion.multiply(recoilQuat);

    this.renderer.render(this.scene, this.camera);

    this.camera.quaternion.copy(originalQuat);
    this.camera.position.y = originalY;
  }
}
