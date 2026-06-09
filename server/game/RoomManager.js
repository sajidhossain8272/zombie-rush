const { v4: uuidv4 } = require('uuid');

class Room {
  constructor(id, hostId = null) {
    this.id = id;
    this.hostId = hostId;
    this.players = new Set(); // Set of socket ids
    this.zombies = new Map(); // zombieId -> zombie info
    this.state = 'WAITING'; // WAITING, PLAYING, GAMEOVER
    this.wave = 0;
    this.zombieIdCounter = 0;
    this.waveTimer = 0;
    this.walls = [];
  }
}

class RoomManager {
  constructor() {
    this.rooms = new Map();
  }

  createRoom(hostId) {
    const id = Math.random().toString(36).substring(2, 6).toUpperCase();
    const room = new Room(id, hostId);
    this.rooms.set(id, room);
    return room;
  }

  getRoom(id) {
    return this.rooms.get(id);
  }

  removeRoom(id) {
    this.rooms.delete(id);
  }
}

module.exports = new RoomManager();
