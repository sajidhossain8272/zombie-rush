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
    this.scene.background = new THREE.Color(0x0a0a0f);
    this.scene.fog = new THREE.Fog(0x0a0a0f, 10, 50);

    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.y = 1.6;

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    document.body.appendChild(this.renderer.domElement);

    // Controls
    this.controls = new PointerLockControls(this.camera, document.body);
    
    this.scene.add(this.camera);

    // Environment
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.5);
    dirLight.position.set(-100, 100, 50);
    dirLight.castShadow = true;
    this.scene.add(dirLight);
    
    const ambientLight = new THREE.AmbientLight(0x404040);
    this.scene.add(ambientLight);

    // Textures
    const textureLoader = new THREE.TextureLoader();
    
    const groundTex = textureLoader.load('/assets/ground.png');
    groundTex.wrapS = THREE.RepeatWrapping;
    groundTex.wrapT = THREE.RepeatWrapping;
    groundTex.repeat.set(50, 50);

    const wallTex = textureLoader.load('/assets/wall.png');
    wallTex.wrapS = THREE.RepeatWrapping;
    wallTex.wrapT = THREE.RepeatWrapping;
    wallTex.repeat.set(2, 1);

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
    
    // Shared Geometries and Materials for performance
    this.bloodGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    this.bloodMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    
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
    
    this.walls = [];
    const wallGeo = new THREE.BoxGeometry(2, 4, 10);
    const wallMat = new THREE.MeshStandardMaterial({ 
      map: wallTex,
      roughness: 0.9 
    });
    for (let i = 0; i < 20; i++) {
      let wx, wz;
      do {
        wx = (Math.random() - 0.5) * 80;
        wz = (Math.random() - 0.5) * 80;
      } while (Math.abs(wx) < 5 && Math.abs(wz) < 5); // Keep origin clear

      const wall = new THREE.Mesh(wallGeo, wallMat);
      wall.position.set(wx, 2, wz);
      wall.rotation.y = Math.random() * Math.PI;
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.scene.add(wall);

      wall.geometry.computeBoundingBox();
      wall.updateMatrixWorld();
      this.walls.push(new THREE.Box3().setFromObject(wall));
    }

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
          // Chroma key white (threshold)
          if (color.r > 0.8 && color.g > 0.8 && color.b > 0.8) discard;
          gl_FragColor = color;
        }
      `,
      transparent: true,
      depthTest: false
    });
    
    this.gunMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), gunMat);
    // Align closer to center
    this.gunMesh.position.set(0.15, -0.2, -0.6);
    this.camera.add(this.gunMesh);
    
    // Muzzle Flash
    this.muzzleFlash = new THREE.PointLight(0xffaa00, 0, 15);
    this.muzzleFlash.position.set(0.15, -0.1, -1.0);
    this.camera.add(this.muzzleFlash);

    this.recoilTimer = 0;

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  setupInputs() {
    const onKeyDown = (event) => {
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
          if (this.camera.position.y <= 1.6) {
            this.velocity.y += 12;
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

    document.addEventListener('mousedown', (event) => {
      if (this.state === 'PLAYING' && this.controls.isLocked && event.button === 0) {
        this.isShooting = true;
      }
    });

    document.addEventListener('mouseup', (event) => {
      if (event.button === 0) {
        this.isShooting = false;
      }
    });
  }

  lockPointer() {
    this.controls.lock();
  }

  unlockPointer() {
    this.controls.unlock();
  }

  shoot() {
    if (this.state !== 'PLAYING' || !this.controls.isLocked) return;

    // Screen shake
    this.camera.position.y += 0.05;
    setTimeout(() => {
      this.camera.position.y -= 0.05;
    }, 50);

    // Gun animation and audio
    this.recoilTimer = 0.1; // 100ms recoil
    this.muzzleFlash.intensity = 2; // Trigger flash
    this.audio.playGunshot();

    // Raycast with spread
    const spreadX = (Math.random() - 0.5) * 0.05;
    const spreadY = (Math.random() - 0.5) * 0.05;
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(spreadX, spreadY), this.camera);

    const intersects = raycaster.intersectObjects(Array.from(this.zombies.values()));

    if (intersects.length > 0) {
      const hitObject = intersects[0].object;
      const hitId = hitObject.userData.id;
      this.network.sendShoot(hitId);
      
      // Hit particles
      this.spawnBlood(intersects[0].point);
    } else {
      this.network.sendShoot(null);
    }
  }

  spawnBlood(position) {
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(this.bloodGeo, this.bloodMat);
      p.position.copy(position);
      this.scene.add(p);
      
      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 0.2,
        Math.random() * 0.2,
        (Math.random() - 0.5) * 0.2
      );
      
      let life = 30;
      const animateParticle = () => {
        life--;
        p.position.add(velocity);
        velocity.y -= 0.01; // gravity
        if (life > 0) {
          requestAnimationFrame(animateParticle);
        } else {
          this.scene.remove(p);
        }
      };
      animateParticle();
    }
  }
  
  playShootEffect(playerId) {
    // Other player shot (visual/audio)
  }

  removeZombie(id) {
    if (this.zombies.has(id)) {
      const z = this.zombies.get(id);
      this.scene.remove(z);
      this.zombies.delete(id);
    }
  }

  updateState(serverState) {
    if (serverState.state === 'PLAYING' && this.state !== 'PLAYING') {
      this.state = 'PLAYING';
      this.ui.startGame();
    } else if (serverState.state === 'GAMEOVER' && this.state !== 'GAMEOVER') {
      this.state = 'GAMEOVER';
      this.ui.showGameOver(0, serverState.wave); // Need to pass actual kills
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
          // Simple interpolation could go here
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
      mesh.position.set(zData.position.x, zData.position.y + 1.2, zData.position.z); // Adjust height
      // We don't need to rotate billbaords since they always face camera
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
    
    // Clamp delta to prevent physics explosions when tabbing out or waiting in lobby
    if (delta > 0.1) delta = 0.1;

    if (this.controls.isLocked === true && this.state === 'PLAYING') {
      const onGround = this.camera.position.y <= 1.6;
      const friction = onGround ? 10.0 : 2.0;

      this.velocity.x -= this.velocity.x * friction * delta;
      this.velocity.z -= this.velocity.z * friction * delta;
      this.velocity.y -= 9.8 * 12.0 * delta; // Adjusted gravity mass from 20.0 to 12.0

      this.direction.z = Number(this.moveState.forward) - Number(this.moveState.backward);
      this.direction.x = Number(this.moveState.right) - Number(this.moveState.left);
      this.direction.normalize(); 

      const speed = this.moveState.sprint ? 80.0 : 40.0;

      if (this.moveState.forward || this.moveState.backward) this.velocity.z -= this.direction.z * speed * delta;
      if (this.moveState.left || this.moveState.right) this.velocity.x -= this.direction.x * speed * delta;

      const oldPos = this.camera.position.clone();
      this.controls.moveRight(-this.velocity.x * delta);
      this.controls.moveForward(-this.velocity.z * delta);

      // Wall Collision
      const playerBox = new THREE.Box3(
        new THREE.Vector3(this.camera.position.x - 0.3, this.camera.position.y - 1.5, this.camera.position.z - 0.3),
        new THREE.Vector3(this.camera.position.x + 0.3, this.camera.position.y + 0.3, this.camera.position.z + 0.3)
      );
      
      for (const wallBox of this.walls) {
        if (playerBox.intersectsBox(wallBox)) {
          this.camera.position.copy(oldPos);
          this.velocity.x = 0;
          this.velocity.z = 0;
          break;
        }
      }

      this.camera.position.y += (this.velocity.y * delta); 

      if (this.camera.position.y < 1.6) {
        this.velocity.y = 0;
        this.camera.position.y = 1.6;
      }
      
      // Recoil animation
      if (this.recoilTimer > 0) {
        this.recoilTimer -= delta;
        this.gunMesh.position.set(0.15, -0.15, -0.55); // move back and up
        this.gunMesh.rotation.z = 0.05; // slight twist
      } else {
        // base position
        this.gunMesh.position.set(0.15, -0.2, -0.6);
        this.gunMesh.rotation.z = 0;
        // breathing bob
        if (onGround && (Math.abs(this.velocity.x) > 1 || Math.abs(this.velocity.z) > 1)) {
           this.gunMesh.position.y = -0.2 + Math.sin(time * 0.01) * 0.015;
           this.gunMesh.position.x = 0.15 + Math.cos(time * 0.005) * 0.015;
        }
      }

      // Shooting logic
      if (this.isShooting && this.fireCooldown <= 0) {
        this.shoot();
        this.fireCooldown = 0.12; // 120ms fire rate
      }
      if (this.fireCooldown > 0) this.fireCooldown -= delta;
      
      // Muzzle flash decay
      if (this.muzzleFlash.intensity > 0) {
        this.muzzleFlash.intensity -= delta * 20;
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

    this.renderer.render(this.scene, this.camera);
  }
}
