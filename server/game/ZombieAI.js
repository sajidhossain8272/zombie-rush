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

function resolveZombieWallCollision(zombie, wall, r = 0.5) {
  const dx = zombie.position.x - wall.x;
  const dz = zombie.position.z - wall.z;
  
  // Rotate relative position to wall's local space
  const cos = Math.cos(-wall.rotationY);
  const sin = Math.sin(-wall.rotationY);
  const localX = dx * cos - dz * sin;
  const localZ = dx * sin + dz * cos;
  
  const halfW = wall.width / 2;
  const halfD = wall.depth / 2;
  
  // Find closest point on local AABB
  const closestX = Math.max(-halfW, Math.min(localX, halfW));
  const closestZ = Math.max(-halfD, Math.min(localZ, halfD));
  
  const distX = localX - closestX;
  const distZ = localZ - closestZ;
  const distSq = distX * distX + distZ * distZ;
  
  if (distSq < r * r) {
    const dist = Math.sqrt(distSq);
    let pushX = 0;
    let pushZ = 0;
    
    if (dist > 0.0001) {
      // Push out of the wall
      const overlap = r - dist;
      pushX = (distX / dist) * overlap;
      pushZ = (distZ / dist) * overlap;
    } else {
      // Zombie is exactly at the closest point, push along the shallowest axis
      const overlapX = halfW - Math.abs(localX) + r;
      const overlapZ = halfD - Math.abs(localZ) + r;
      if (overlapX < overlapZ) {
        pushX = Math.sign(localX) * overlapX;
      } else {
        pushZ = Math.sign(localZ) * overlapZ;
      }
    }
    
    // Rotate push vector back to world space
    const cosW = Math.cos(wall.rotationY);
    const sinW = Math.sin(wall.rotationY);
    const worldPushX = pushX * cosW - pushZ * sinW;
    const worldPushZ = pushX * sinW + pushZ * cosW;
    
    zombie.position.x += worldPushX;
    zombie.position.z += worldPushZ;
    return true;
  }
  return false;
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

      // Resolve zombie-wall collisions
      if (room.walls) {
        for (const wall of room.walls) {
          resolveZombieWallCollision(zombie, wall, 0.6); // zombie radius = 0.6
        }
      }

      // Resolve zombie-zombie collisions to prevent bunching up
      for (const [id2, zombie2] of room.zombies.entries()) {
        if (id !== id2) {
          const dx = zombie.position.x - zombie2.position.x;
          const dz = zombie.position.z - zombie2.position.z;
          const distSq = dx * dx + dz * dz;
          const minDist = 1.0; // zombie diameter-ish limit
          if (distSq < minDist * minDist && distSq > 0.0001) {
            const dist = Math.sqrt(distSq);
            const overlap = minDist - dist;
            const pushX = (dx / dist) * overlap * 0.5;
            const pushZ = (dz / dist) * overlap * 0.5;
            
            zombie.position.x += pushX;
            zombie.position.z += pushZ;
            zombie2.position.x -= pushX;
            zombie2.position.z -= pushZ;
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
