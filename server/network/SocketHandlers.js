const RoomManager = require('../game/RoomManager');
const PlayerManager = require('../game/PlayerManager');
const { ZombieAI } = require('../game/ZombieAI');

function broadcastLobbyUpdate(room, io) {
  if (!room) return;
  const players = Array.from(room.players).map(id => {
    const p = PlayerManager.getPlayer(id);
    return { id: p.id, isReady: p.isReady };
  });
  io.to(room.id).emit('lobbyUpdate', { players, hostId: room.hostId });
}

class SocketHandlers {
  static handleConnection(socket, io) {
    const player = PlayerManager.createPlayer(socket);

    socket.on('playNow', () => {
      // Find an available waiting room
      let foundRoom = null;
      for (const room of RoomManager.rooms.values()) {
        if (room.state === 'WAITING' && room.players.size < 4) {
          foundRoom = room;
          break;
        }
      }

      if (!foundRoom) {
        foundRoom = RoomManager.createRoom(socket.id);
      }

      socket.join(foundRoom.id);
      player.roomId = foundRoom.id;
      foundRoom.players.add(socket.id);
      
      const isHost = foundRoom.hostId === socket.id;
      socket.emit('roomJoined', { roomId: foundRoom.id, isHost });
      broadcastLobbyUpdate(foundRoom, io);
    });

    socket.on('createRoom', () => {
      const room = RoomManager.createRoom(socket.id);
      socket.join(room.id);
      player.roomId = room.id;
      room.players.add(socket.id);
      socket.emit('roomJoined', { roomId: room.id, isHost: true });
      broadcastLobbyUpdate(room, io);
    });

    socket.on('joinRoom', (roomId) => {
      const room = RoomManager.getRoom(roomId.toUpperCase());
      if (room && room.state === 'WAITING' && room.players.size < 4) {
        socket.join(room.id);
        player.roomId = room.id;
        room.players.add(socket.id);
        socket.emit('roomJoined', { roomId: room.id, isHost: false });
        broadcastLobbyUpdate(room, io);
      } else {
        socket.emit('errorMsg', room ? 'Room full or already started' : 'Room not found');
      }
    });

    socket.on('toggleReady', () => {
      if (!player.roomId) return;
      const room = RoomManager.getRoom(player.roomId);
      if (room && room.state === 'WAITING') {
        player.isReady = !player.isReady;
        broadcastLobbyUpdate(room, io);
      }
    });

    socket.on('startGame', () => {
      if (!player.roomId) return;
      const room = RoomManager.getRoom(player.roomId);
      if (room && room.state === 'WAITING' && room.hostId === socket.id) {
        // Check if all players are ready
        let allReady = true;
        for (const pid of room.players) {
          const p = PlayerManager.getPlayer(pid);
          if (p && !p.isReady) allReady = false;
        }

        if (allReady && room.players.size > 0) {
          room.state = 'PLAYING';
          room.wave = 1;
          
          // Generate synchronized walls on the server
          room.walls = [];
          for (let i = 0; i < 20; i++) {
            let wx, wz;
            do {
              wx = (Math.random() - 0.5) * 80;
              wz = (Math.random() - 0.5) * 80;
            } while (Math.abs(wx) < 10 && Math.abs(wz) < 10); // Keep origin clear

            room.walls.push({
              x: wx,
              y: 2,
              z: wz,
              rotationY: Math.random() * Math.PI,
              width: 2,
              height: 4,
              depth: 10
            });
          }

          ZombieAI.spawnZombies(room, 5);
        }
      }
    });

    socket.on('playerMove', (data) => {
      if (!player.isDead) {
        player.position = data.position;
        player.rotation = data.rotation;
      }
    });

    socket.on('playerShoot', (data) => {
      if (player.isDead || !player.roomId) return;
      const room = RoomManager.getRoom(player.roomId);
      if (!room) return;

      if (data.hitId && room.zombies.has(data.hitId)) {
        const zombie = room.zombies.get(data.hitId);
        
        const dx = player.position.x - zombie.position.x;
        const dy = player.position.y - zombie.position.y;
        const dz = player.position.z - zombie.position.z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

        if (dist < 100) { 
          zombie.health -= 35;

          if (zombie.health <= 0) {
            room.zombies.delete(zombie.id);
            player.kills++;
            io.to(room.id).emit('zombieKilled', { zombieId: zombie.id, killerId: player.id });
          }
        }
      }
      
      // Broadcast shooting event so others can play sound/animation
      socket.to(room.id).emit('playerShot', { playerId: player.id });
    });

    socket.on('disconnect', () => {
      if (player.roomId) {
        const room = RoomManager.getRoom(player.roomId);
        if (room) {
          room.players.delete(socket.id);
          
          if (room.players.size === 0) {
            RoomManager.removeRoom(room.id);
          } else {
            if (room.hostId === socket.id) {
              // Assign new host
              room.hostId = Array.from(room.players)[0];
            }
            if (room.state === 'WAITING') {
              broadcastLobbyUpdate(room, io);
            }
          }
        }
      }
      PlayerManager.removePlayer(socket.id);
    });
  }
}

module.exports = SocketHandlers;
