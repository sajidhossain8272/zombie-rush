import { io } from 'socket.io-client';

export class Network {
  constructor(game) {
    this.game = game;
    const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3000';
    this.socket = io(SERVER_URL, {
      transports: ['websocket'],
    });
    
    this.setupListeners();
  }

  setupListeners() {
    this.socket.on('connect', () => {
      console.log('Connected to server');
    });

    this.socket.on('roomJoined', (data) => {
      this.game.ui.showWaitingRoom(data.roomId, data.isHost);
    });

    this.socket.on('errorMsg', (msg) => {
      this.game.ui.showError(msg);
    });

    this.socket.on('lobbyUpdate', (data) => {
      this.game.ui.updateLobby(data.players, data.hostId);
    });

    this.socket.on('gameState', (state) => {
      this.game.updateState(state);
    });

    this.socket.on('zombieKilled', (data) => {
      if (data.killerId === this.socket.id) {
        this.game.ui.showHitMarker();
      }
      this.game.removeZombie(data.zombieId);
    });
    
    this.socket.on('playerShot', (data) => {
      if (data.playerId !== this.socket.id) {
        this.game.playShootEffect(data.playerId);
      }
    });
  }

  playNow() {
    this.socket.emit('playNow');
  }

  createRoom() {
    this.socket.emit('createRoom');
  }

  joinRoom(roomId) {
    this.socket.emit('joinRoom', roomId);
  }

  toggleReady() {
    this.socket.emit('toggleReady');
  }

  startGame() {
    this.socket.emit('startGame');
  }

  sendMove(position, rotation) {
    this.socket.emit('playerMove', { position, rotation });
  }

  sendShoot(hitId) {
    this.socket.emit('playerShoot', { hitId });
  }
}
