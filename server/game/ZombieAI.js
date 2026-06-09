const SPAWN_RADIUS = 30;

class Zombie {
  constructor(id, x, z, wave) {
    this.id = id;
    this.position = { x, y: 1, z };
    this.rotation = { y: 0 };
    this.health = 50 + (wave * 10);
    this.speed = 0.05 + (wave * 0.005);
    this.damage = 10;
    this.attackCooldown = 0;
  }
}

class ZombieAI {
  static spawnZombies(room, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const x = Math.cos(angle) * SPAWN_RADIUS;
      const z = Math.sin(angle) * SPAWN_RADIUS;
      
      room.zombieIdCounter++;
      const zombie = new Zombie(room.zombieIdCounter, x, z, room.wave);
      room.zombies.set(zombie.id, zombie);
    }
  }

  static update(room, playersMap) {
    // Basic AI: Move towards nearest player
    const playersInRoom = Array.from(room.players).map(id => playersMap.get(id)).filter(p => p && !p.isDead);
    
    if (playersInRoom.length === 0) return;

    for (const [id, zombie] of room.zombies.entries()) {
      let nearestPlayer = null;
      let minDistance = Infinity;

      for (const player of playersInRoom) {
        const dx = player.position.x - zombie.position.x;
        const dz = player.position.z - zombie.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        
        if (dist < minDistance) {
          minDistance = dist;
          nearestPlayer = player;
        }
      }

      if (nearestPlayer) {
        // Move towards nearest player
        if (minDistance > 1.5) { // Stop slightly before the player
          const dx = nearestPlayer.position.x - zombie.position.x;
          const dz = nearestPlayer.position.z - zombie.position.z;
          const dirX = dx / minDistance;
          const dirZ = dz / minDistance;
          
          zombie.position.x += dirX * zombie.speed;
          zombie.position.z += dirZ * zombie.speed;
          
          // Rotation
          zombie.rotation.y = Math.atan2(dirX, dirZ);
        } else {
          // Attack player
          if (zombie.attackCooldown <= 0) {
            nearestPlayer.health -= zombie.damage;
            zombie.attackCooldown = 30; // ~1 second at 30 ticks
            if (nearestPlayer.health <= 0) {
              nearestPlayer.health = 0;
              nearestPlayer.isDead = true;
            }
          }
        }
      }

      if (zombie.attackCooldown > 0) {
        zombie.attackCooldown--;
      }
    }
  }
}

module.exports = { ZombieAI, Zombie };
