class Player {
  constructor(id, socket) {
    this.id = id;
    this.socket = socket;
    this.roomId = null;
    this.position = { x: 0, y: 1, z: 0 };
    this.rotation = { x: 0, y: 0, z: 0 };
    this.health = 100;
    this.kills = 0;
    this.isDead = false;
    this.isReady = false;
  }
}

class PlayerManager {
  constructor() {
    this.players = new Map();
  }

  createPlayer(socket) {
    const player = new Player(socket.id, socket);
    this.players.set(socket.id, player);
    return player;
  }

  getPlayer(socketId) {
    return this.players.get(socketId);
  }

  removePlayer(socketId) {
    this.players.delete(socketId);
  }
}

module.exports = new PlayerManager();
