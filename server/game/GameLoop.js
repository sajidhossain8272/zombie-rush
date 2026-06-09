const RoomManager = require('./RoomManager');
const PlayerManager = require('./PlayerManager');
const { ZombieAI } = require('./ZombieAI');

class GameLoop {
  static update(io) {
    for (const [roomId, room] of RoomManager.rooms.entries()) {
      if (room.state === 'WAITING') {
        // Just wait for host to start the game
      } else if (room.state === 'PLAYING') {
        let allDead = true;
        for (const playerId of room.players) {
          const p = PlayerManager.getPlayer(playerId);
          if (p && !p.isDead) {
            allDead = false;
            break;
          }
        }

        if (allDead && room.players.size > 0) {
          room.state = 'GAMEOVER';
        } else {
          ZombieAI.update(room, PlayerManager.players);

          // Check if all zombies dead to proceed to next wave
          if (room.zombies.size === 0) {
            if (room.waveTimer === 0) {
              room.waveTimer = 30 * 5; // 5 seconds wait at 30tps
            }
            room.waveTimer--;
            
            if (room.waveTimer <= 0) {
              room.wave++;
              ZombieAI.spawnZombies(room, 5 + room.wave * 2);
            }
          }
        }

        const roomState = {
          state: room.state,
          wave: room.wave,
          walls: room.walls,
          players: Array.from(room.players).map(id => {
            const p = PlayerManager.getPlayer(id);
            return p ? {
              id: p.id,
              position: p.position,
              rotation: p.rotation,
              health: p.health,
              kills: p.kills,
              isDead: p.isDead
            } : null;
          }).filter(Boolean),
          zombies: Array.from(room.zombies.values())
        };

        io.to(roomId).emit('gameState', roomState);
      }
    }
  }
}

module.exports = GameLoop;
