export class UI {
  constructor(game) {
    this.game = game;
    
    this.layer = document.getElementById('ui-layer');
    this.lobby = document.getElementById('lobby');
    this.waitingRoom = document.getElementById('waiting-room');
    this.hud = document.getElementById('hud');
    this.gameOver = document.getElementById('game-over');
    
    this.errorMsg = document.getElementById('lobby-error');
    this.roomCodeDisplay = document.getElementById('display-room-code');
    this.playersCount = document.getElementById('players-count');
    this.playerList = document.getElementById('player-list');
    this.btnReady = document.getElementById('btn-ready');
    this.btnStartGame = document.getElementById('btn-start-game');
    
    this.healthBar = document.getElementById('health-bar');
    this.healthText = document.getElementById('health-text');
    this.ammoCount = document.getElementById('ammo-count');
    this.totalAmmoCount = document.getElementById('total-ammo-count');
    this.killsCount = document.getElementById('kills-count');
    this.waveCount = document.getElementById('wave-count');
    
    this.hitMarker = document.getElementById('hit-marker');
    this.damageOverlay = document.getElementById('damage-overlay');
    
    this.finalKills = document.getElementById('final-kills');
    this.finalWave = document.getElementById('final-wave');
    
    this.setupListeners();
  }

  setupListeners() {
    document.getElementById('btn-play-now').addEventListener('click', () => {
      this.game.network.playNow();
    });

    document.getElementById('btn-create-room').addEventListener('click', () => {
      this.game.network.createRoom();
    });

    document.getElementById('btn-join-room').addEventListener('click', () => {
      const code = document.getElementById('input-room-code').value.trim();
      if (code) {
        this.game.network.joinRoom(code);
      } else {
        this.showError('Enter a valid room code');
      }
    });

    this.btnReady.addEventListener('click', () => {
      this.game.network.toggleReady();
    });

    this.btnStartGame.addEventListener('click', () => {
      this.game.network.startGame();
    });

    document.getElementById('btn-return-lobby').addEventListener('click', () => {
      location.reload();
    });
  }

  showError(msg) {
    this.errorMsg.textContent = msg;
    setTimeout(() => { this.errorMsg.textContent = ''; }, 3000);
  }

  showWaitingRoom(roomId, isHost) {
    this.lobby.classList.add('hidden');
    this.waitingRoom.classList.remove('hidden');
    this.roomCodeDisplay.textContent = roomId;
    
    if (isHost) {
      this.btnStartGame.classList.remove('hidden');
    } else {
      this.btnStartGame.classList.add('hidden');
    }
  }

  updateLobby(players, hostId) {
    this.playersCount.textContent = players.length;
    this.playerList.innerHTML = '';
    
    let allReady = true;
    
    players.forEach(p => {
      const li = document.createElement('li');
      
      let nameText = p.id === this.game.network.socket.id ? 'You' : `Player ${p.id.substring(0,4)}`;
      if (p.id === hostId) nameText += ' (Host)';
      
      const statusText = p.isReady ? '<span class="status-ready">READY</span>' : '<span class="status-not-ready">NOT READY</span>';
      
      li.innerHTML = `<span>${nameText}</span> ${statusText}`;
      this.playerList.appendChild(li);
      
      if (!p.isReady) allReady = false;
      
      if (p.id === this.game.network.socket.id) {
        this.btnReady.textContent = p.isReady ? 'Unready' : 'Ready Up';
      }
    });

    // Host can start if everyone is ready and there's at least 1 player (or maybe 2, let's allow solo for testing)
    if (players.length > 0 && allReady) {
      this.btnStartGame.disabled = false;
    } else {
      this.btnStartGame.disabled = true;
    }
  }

  startGame() {
    this.waitingRoom.classList.add('hidden');
    this.lobby.classList.add('hidden');
    this.hud.classList.remove('hidden');
    this.game.lockPointer();
  }

  updateHUD(health, kills, wave) {
    this.healthBar.style.width = `${Math.max(0, health)}%`;
    this.healthText.textContent = `${health} HP`;
    this.killsCount.textContent = kills;
    this.waveCount.textContent = wave;
    
    if (health < 30) {
      this.healthBar.style.background = 'linear-gradient(90deg, #ff0000, #ff0000)';
    } else {
      this.healthBar.style.background = 'linear-gradient(90deg, #ff2a2a, #ff7b00)';
    }
  }

  updatePlayersCount(count) {
    this.playersCount.textContent = count;
  }

  showHitMarker() {
    this.hitMarker.classList.remove('show');
    // Force reflow
    void this.hitMarker.offsetWidth;
    this.hitMarker.classList.add('show');
  }

  showDamageOverlay() {
    this.damageOverlay.classList.add('active');
    setTimeout(() => {
      this.damageOverlay.classList.remove('active');
    }, 100);
  }

  showGameOver(kills, wave) {
    this.hud.classList.add('hidden');
    this.game.unlockPointer();
    this.gameOver.classList.remove('hidden');
    this.finalKills.textContent = kills;
    this.finalWave.textContent = wave;
  }

  updateAmmo(ammo, totalAmmo) {
    if (this.ammoCount && this.totalAmmoCount) {
      this.ammoCount.textContent = ammo;
      this.totalAmmoCount.textContent = totalAmmo === Infinity ? '∞' : totalAmmo;
    }
  }
}
