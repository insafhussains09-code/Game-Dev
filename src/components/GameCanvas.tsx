import React, { useEffect, useRef, useState } from 'react';
import { Player, Enemy, Bullet, Obstacle, PowerUp, Particle, LevelConfig, GameState, Boss, WeaponId, UpgradeId, MutationType, EnemyType, PowerUpType, Weapon } from '../types';
import { sound } from '../utils/sound';
import HUD from './HUD';

// Arena Dimensions
const ARENA_WIDTH = 1800;
const ARENA_HEIGHT = 1200;

const LEVEL_CONFIGS: Record<number, LevelConfig> = {
  1: {
    id: 1,
    name: 'Sector-9 Neon Slums',
    targetScore: 1200,
    themeColor: '#06b6d4', // Cyan
    backgroundColor: '#020617',
    bossName: 'Cyber-Mech Reaper',
    spawnRate: 2500,
    maxEnemies: 12,
    obstacleCount: 7,
  },
  2: {
    id: 2,
    name: 'Asimov Tech Corporate Tower',
    targetScore: 2000,
    themeColor: '#a855f7', // Purple
    backgroundColor: '#090514',
    bossName: 'Neural Core Abomination',
    spawnRate: 2000,
    maxEnemies: 16,
    obstacleCount: 9,
  },
  3: {
    id: 3,
    name: 'The Cyber-Core Void',
    targetScore: 3000,
    themeColor: '#f43f5e', // Rose/Red
    backgroundColor: '#0c0205',
    bossName: 'V0ID Singularity Core',
    spawnRate: 1500,
    maxEnemies: 20,
    obstacleCount: 12,
  },
};

interface GameCanvasProps {
  characterClass: string;
  startingWeaponId: string;
  playerRef: React.MutableRefObject<Player>;
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  onLevelComplete: () => void;
  onGameOver: () => void;
}

export default function GameCanvas({
  characterClass,
  startingWeaponId,
  playerRef,
  gameState,
  setGameState,
  onLevelComplete,
  onGameOver,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Lists of active entities
  const enemiesRef = useRef<Enemy[]>([]);
  const bossRef = useRef<Boss | null>(null);
  const bulletsRef = useRef<Bullet[]>([]);
  const obstaclesRef = useRef<Obstacle[]>([]);
  const powerUpsRef = useRef<PowerUp[]>([]);
  const particlesRef = useRef<Particle[]>([]);

  // Input States
  const keysPressed = useRef<Record<string, boolean>>({});
  const mousePos = useRef({ x: 0, y: 0 });
  const isMouseDown = useRef(false);
  const lastShotTime = useRef(0);

  // Camera State
  const cameraRef = useRef({ x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 });

  // State triggers for HUD
  const [enemiesCount, setEnemiesCount] = useState(0);
  const [hudPlayer, setHudPlayer] = useState<Player>({ ...playerRef.current });
  const [hudBoss, setHudBoss] = useState<Boss | null>(null);

  // Level config reference
  const currentLevelConfig = LEVEL_CONFIGS[gameState.currentLevel] || LEVEL_CONFIGS[1];

  // Helper: Create unique ID
  const generateId = () => Math.random().toString(36).substring(2, 9);

  // Spawn visual notifications on the canvas
  const [screenAlert, setScreenAlert] = useState<string | null>(null);
  const triggerScreenAlert = (msg: string) => {
    setScreenAlert(msg);
    setTimeout(() => {
      setScreenAlert(null);
    }, 2000);
  };

  // 1. INITIALIZE ENVIRONMENT & PLAYER STATS
  useEffect(() => {
    // Reset Entity lists
    enemiesRef.current = [];
    bossRef.current = null;
    bulletsRef.current = [];
    powerUpsRef.current = [];
    particlesRef.current = [];
    setHudBoss(null);

    // Position player near center
    const player = playerRef.current;
    player.x = ARENA_WIDTH / 2;
    player.y = ARENA_HEIGHT / 2 + 100;
    player.angle = 0;
    player.dashCooldown = 0;
    player.hp = player.maxHp;
    player.shield = player.maxShield;

    // Replenish ammo partially upon entering a new level
    (Object.values(player.weapons) as Weapon[]).forEach((w) => {
      if (w.ammoCap !== -1) {
        w.currentAmmo = Math.min(w.ammoCap, Math.max(w.currentAmmo, Math.floor(w.ammoCap * 0.45)));
      }
    });

    // Build Obstacles
    obstaclesRef.current = generateObstacles(currentLevelConfig.obstacleCount);

    // Trigger starting notification
    triggerScreenAlert(`INFILTRATED SECTOR ${gameState.currentLevel}: CLEAR SECTOR`);

    // Reset Keys
    keysPressed.current = {};
    isMouseDown.current = false;

    // Track active mouse listeners
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      keysPressed.current[key] = true;

      // Weapon selection shortcuts (1-5 keys)
      if (['1', '2', '3', '4', '5'].includes(key)) {
        const weaponIds: WeaponId[] = ['pistol', 'shotgun', 'laser', 'rocket', 'lightning'];
        const targetW = weaponIds[parseInt(key) - 1];
        if (targetW && player.weapons[targetW]) {
          player.activeWeaponId = targetW;
          sound.playShoot('laser'); // click sound
        }
      }

      // Quick switch key (Q & E)
      if (key === 'q' || key === 'e') {
        const weaponIds: WeaponId[] = ['pistol', 'shotgun', 'laser', 'rocket', 'lightning'];
        const curIdx = weaponIds.indexOf(player.activeWeaponId);
        let nextIdx = key === 'e' ? curIdx + 1 : curIdx - 1;
        if (nextIdx >= weaponIds.length) nextIdx = 0;
        if (nextIdx < 0) nextIdx = weaponIds.length - 1;
        player.activeWeaponId = weaponIds[nextIdx];
        sound.playShoot('laser');
      }

      // Space / Shift to Dash
      if ((key === ' ' || key === 'shift') && player.hp > 0) {
        triggerPlayerDash();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current[e.key.toLowerCase()] = false;
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      // Mouse coordinate accounting for canvas scale and translated camera offsets
      const scaleX = canvasRef.current.width / rect.width;
      const scaleY = canvasRef.current.height / rect.height;

      const clientX = (e.clientX - rect.left) * scaleX;
      const clientY = (e.clientY - rect.top) * scaleY;

      mousePos.current = {
        x: clientX + cameraRef.current.x - canvasRef.current.width / 2,
        y: clientY + cameraRef.current.y - canvasRef.current.height / 2,
      };
    };

    const handleMouseDown = () => {
      isMouseDown.current = true;
    };

    const handleMouseUp = () => {
      isMouseDown.current = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [gameState.currentLevel]);

  // 2. GENERATE DESTRUCTIBLE COVER & BLOCKS
  const generateObstacles = (count: number): Obstacle[] => {
    const list: Obstacle[] = [];
    const minD = 200;

    // Standard pre-defined templates for cover shapes
    const templates = [
      { rows: 4, cols: 4, cellW: 16, cellH: 16, name: 'Guard Box', metalChance: 0.15 },
      { rows: 2, cols: 10, cellW: 16, cellH: 16, name: 'Horizontal Wall', metalChance: 0.2 },
      { rows: 8, cols: 2, cellW: 16, cellH: 16, name: 'Vertical Column', metalChance: 0.25 },
      { rows: 3, cols: 5, cellW: 16, cellH: 16, name: 'Fortified Crates', metalChance: 0.1 },
    ];

    for (let i = 0; i < count; i++) {
      // Pick random location away from the center (where player spawns)
      let x = 0;
      let y = 0;
      let valid = false;

      while (!valid) {
        x = 150 + Math.random() * (ARENA_WIDTH - 300);
        y = 150 + Math.random() * (ARENA_HEIGHT - 300);

        // Distance from center
        const dx = x - ARENA_WIDTH / 2;
        const dy = y - ARENA_HEIGHT / 2;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > minD) {
          // Check overlaps with other obstacles
          let overlap = false;
          for (const obs of list) {
            const odx = x - obs.x;
            const ody = y - obs.y;
            if (Math.sqrt(odx * odx + ody * ody) < 180) {
              overlap = true;
              break;
            }
          }
          if (!overlap) valid = true;
        }
      }

      const temp = templates[Math.floor(Math.random() * templates.length)];
      const cellHp = 50 + gameState.currentLevel * 15;
      const isMetal = Math.random() < temp.metalChance;

      const cells = [];
      for (let r = 0; r < temp.rows; r++) {
        for (let c = 0; c < temp.cols; c++) {
          cells.push({
            row: r,
            col: c,
            hp: isMetal ? cellHp * 2 : cellHp,
            maxHp: isMetal ? cellHp * 2 : cellHp,
          });
        }
      }

      list.push({
        id: generateId(),
        x,
        y,
        width: temp.cols * temp.cellW,
        height: temp.rows * temp.cellH,
        rows: temp.rows,
        cols: temp.cols,
        cellWidth: temp.cellW,
        cellHeight: temp.cellH,
        cells,
        color: isMetal ? '#475569' : '#78716c', // Metal (slate) or Concrete (stone)
        isMetal,
      });
    }

    return list;
  };

  // 3. THRUSTER DASH ACTIVATION
  const triggerPlayerDash = () => {
    const player = playerRef.current;
    const now = Date.now();
    
    // Cooldown modified by upgrades
    const baseCooldown = 2200;
    const cooldownReduction = 1 - (player.upgrades['dash_thruster'] || 0) * 0.15;
    const finalCooldown = baseCooldown * cooldownReduction;

    if (now - player.lastDashTime >= finalCooldown) {
      player.lastDashTime = now;
      player.dashCooldown = finalCooldown;

      // Direction of movement
      let dx = 0;
      let dy = 0;
      if (keysPressed.current['w'] || keysPressed.current['arrowup']) dy = -1;
      if (keysPressed.current['s'] || keysPressed.current['arrowdown']) dy = 1;
      if (keysPressed.current['a'] || keysPressed.current['arrowleft']) dx = -1;
      if (keysPressed.current['d'] || keysPressed.current['arrowright']) dx = 1;

      // If no movement keys pressed, dash in player facing direction
      if (dx === 0 && dy === 0) {
        dx = Math.cos(player.angle);
        dy = Math.sin(player.angle);
      }

      // Normalize
      const length = Math.sqrt(dx * dx + dy * dy);
      const dashDist = 130;
      if (length > 0) {
        const vx = (dx / length) * dashDist;
        const vy = (dy / length) * dashDist;

        // Perform spatial blink/dash
        const targetX = Math.max(40, Math.min(ARENA_WIDTH - 40, player.x + vx));
        const targetY = Math.max(40, Math.min(ARENA_HEIGHT - 40, player.y + vy));

        // Spawn beautiful thruster trail particles
        for (let j = 0; j < 15; j++) {
          const ratio = j / 15;
          const px = player.x + vx * ratio;
          const py = player.y + vy * ratio;
          particlesRef.current.push({
            id: generateId(),
            x: px + (Math.random() * 10 - 5),
            y: py + (Math.random() * 10 - 5),
            vx: Math.random() * 2 - 1,
            vy: Math.random() * 2 - 1,
            radius: 2 + Math.random() * 3,
            color: 'rgba(6, 182, 212, 0.7)',
            alpha: 1,
            decay: 0.04,
            type: 'neon',
          });
        }

        player.x = targetX;
        player.y = targetY;

        sound.playDash();
      }
    }
  };

  // 4. DISCHARGE WEAPON AMMUNITION
  const triggerPlayerShoot = () => {
    const player = playerRef.current;
    if (player.hp <= 0) return;

    const now = Date.now();
    const weapon = player.weapons[player.activeWeaponId];

    // Speed fire rates modified by upgrades & powerups
    const coolingLvl = player.upgrades['weapon_cooling'] || 0;
    const cooldownMod = 1 - coolingLvl * 0.1;
    const overchargeActive = gameState.activePowerups.overcharge > 0;
    const finalRate = weapon.fireRate * cooldownMod * (overchargeActive ? 0.4 : 1);

    if (now - lastShotTime.current >= finalRate) {
      // Check Ammo limits
      if (weapon.ammoCap !== -1 && weapon.currentAmmo <= 0) {
        sound.playShoot('laser'); // small empty click
        lastShotTime.current = now;
        return;
      }

      // Deduct ammo
      if (weapon.ammoCap !== -1) {
        weapon.currentAmmo--;
      }

      lastShotTime.current = now;
      sound.playShoot(weapon.id);

      // Weapon damage booster upgrades
      const dmgLvl = player.upgrades['damage_mod'] || 0;
      const damageMult = 1 + dmgLvl * 0.15 + (gameState.activePowerups.damage_boost > 0 ? 1.0 : 0);
      const finalDamage = weapon.damage * damageMult;

      // Facing vector
      const dx = mousePos.current.x - player.x;
      const dy = mousePos.current.y - player.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const vx = dist > 0 ? dx / dist : 1;
      const vy = dist > 0 ? dy / dist : 0;

      // Projectile configurations
      switch (weapon.id) {
        case 'pistol': {
          bulletsRef.current.push({
            id: generateId(),
            x: player.x + vx * 20,
            y: player.y + vy * 20,
            vx: vx * weapon.speed,
            vy: vy * weapon.speed,
            radius: 4,
            damage: finalDamage,
            color: '#10b981', // green plasma
            isPlayer: true,
            pierces: false,
            isRocket: false,
            isLightning: false,
          });
          break;
        }
        case 'shotgun': {
          // Spread burst (5 projectiles)
          const spreadAngles = [-0.18, -0.09, 0, 0.09, 0.18];
          spreadAngles.forEach((angleOffset) => {
            const cos = Math.cos(angleOffset);
            const sin = Math.sin(angleOffset);
            const svx = vx * cos - vy * sin;
            const svy = vx * sin + vy * cos;

            bulletsRef.current.push({
              id: generateId(),
              x: player.x + svx * 20,
              y: player.y + svy * 20,
              vx: svx * (weapon.speed * (0.85 + Math.random() * 0.25)),
              vy: svy * (weapon.speed * (0.85 + Math.random() * 0.25)),
              radius: 3,
              damage: finalDamage * 0.9,
              color: '#f97316', // orange flames
              isPlayer: true,
              pierces: false,
              isRocket: false,
              isLightning: false,
            });
          });
          break;
        }
        case 'laser': {
          // Instant continuous-like thin beam or long bullet strip
          bulletsRef.current.push({
            id: generateId(),
            x: player.x + vx * 20,
            y: player.y + vy * 20,
            vx: vx * weapon.speed,
            vy: vy * weapon.speed,
            radius: 2.5,
            damage: finalDamage,
            color: '#06b6d4', // cyan laser trace
            isPlayer: true,
            pierces: true, // pierces walls and targets
            isRocket: false,
            isLightning: false,
          });
          break;
        }
        case 'rocket': {
          bulletsRef.current.push({
            id: generateId(),
            x: player.x + vx * 20,
            y: player.y + vy * 20,
            vx: vx * weapon.speed,
            vy: vy * weapon.speed,
            radius: 6,
            damage: finalDamage,
            color: '#ef4444', // heavy red rocket warhead
            isPlayer: true,
            pierces: false,
            isRocket: true,
            isLightning: false,
            angle: Math.atan2(vy, vx),
          });
          break;
        }
        case 'lightning': {
          bulletsRef.current.push({
            id: generateId(),
            x: player.x + vx * 20,
            y: player.y + vy * 20,
            vx: vx * weapon.speed,
            vy: vy * weapon.speed,
            radius: 3,
            damage: finalDamage,
            color: '#a855f7', // violet lightning plasma
            isPlayer: true,
            pierces: true,
            isRocket: false,
            isLightning: true,
          });
          break;
        }
      }

      // Add muzzle recoil particles
      for (let m = 0; m < 4; m++) {
        particlesRef.current.push({
          id: generateId(),
          x: player.x + vx * 22,
          y: player.y + vy * 22,
          vx: vx * 3 + (Math.random() * 2 - 1),
          vy: vy * 3 + (Math.random() * 2 - 1),
          radius: 2 + Math.random() * 3,
          color: weapon.color,
          alpha: 1,
          decay: 0.08,
          type: 'spark',
        });
      }
    }
  };

  // 5. ENEMY MUTATIONS LOGIC
  const triggerEnemyMutation = (enemy: Enemy) => {
    enemy.isMutated = true;
    
    // Choose a distinct cyberpunk bio-mutation trait
    const mutations: MutationType[] = ['berserk_speed', 'bio_spikes', 'plasma_shield', 'toxin_trail', 'splitter'];
    enemy.mutationType = mutations[Math.floor(Math.random() * mutations.length)];
    
    // Play sound and particle burst
    sound.playMutation();
    triggerScreenAlert(`⚠️ THREAT EVOLUTION: ENEMY MUTATED -> ${enemy.mutationType.replace('_', ' ').toUpperCase()}`);

    // Adjust specific mutation statistics
    if (enemy.mutationType === 'berserk_speed') {
      enemy.speed *= 1.7;
    }
    if (enemy.mutationType === 'plasma_shield') {
      enemy.hp += 30; // boost bulk
    }

    // Spawn green toxin aura or spike sparks
    for (let j = 0; j < 12; j++) {
      particlesRef.current.push({
        id: generateId(),
        x: enemy.x,
        y: enemy.y,
        vx: (Math.random() * 6 - 3),
        vy: (Math.random() * 6 - 3),
        radius: 3 + Math.random() * 4,
        color: '#22c55e', // mutated toxin green
        alpha: 1,
        decay: 0.03,
        type: 'green_toxin',
      });
    }
  };

  // 6. DETONATE ROCKET OR GRENADE EXPLOSION
  const triggerExplosion = (ex: number, ey: number, isPlayerBullet: boolean) => {
    sound.playExplosion();

    // Damage calculations in radius
    const radius = 100;
    const baseExplosionDamage = 120 + gameState.currentLevel * 10;

    // 1. Damage Destructible Cells in Radius
    obstaclesRef.current.forEach((obs) => {
      obs.cells.forEach((cell) => {
        // Absolute cell center
        const cx = obs.x + cell.col * obs.cellWidth + obs.cellWidth / 2;
        const cy = obs.y + cell.row * obs.cellHeight + obs.cellHeight / 2;

        const dx = cx - ex;
        const dy = cy - ey;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist <= radius) {
          // Damage cell based on proximity
          const falloff = 1 - dist / radius;
          const damage = Math.floor(baseExplosionDamage * falloff * 1.5);
          cell.hp -= damage;
        }
      });

      // Filter out broken cells
      obs.cells = obs.cells.filter((cell) => {
        if (cell.hp <= 0) {
          // Spawn debris particles
          for (let d = 0; d < 3; d++) {
            particlesRef.current.push({
              id: generateId(),
              x: obs.x + cell.col * obs.cellWidth + obs.cellWidth / 2,
              y: obs.y + cell.row * obs.cellHeight + obs.cellHeight / 2,
              vx: (Math.random() * 4 - 2),
              vy: (Math.random() * 4 - 2),
              radius: 1 + Math.random() * 3,
              color: obs.color,
              alpha: 1,
              decay: 0.03,
              type: 'debris',
            });
          }
          return false;
        }
        return true;
      });
    });

    // 2. Damage Enemies in Radius
    enemiesRef.current.forEach((e) => {
      const dx = e.x - ex;
      const dy = e.y - ey;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist <= radius) {
        const falloff = 1 - dist / radius;
        const dmg = Math.floor(baseExplosionDamage * falloff);
        e.hp -= dmg;

        // Trigger mutation check
        if (e.hp > 0 && e.hp <= e.maxHp / 2 && !e.isMutated) {
          triggerEnemyMutation(e);
        }
      }
    });

    // 3. Damage Boss in Radius
    const boss = bossRef.current;
    if (boss) {
      // Find closest point on boss AABB box
      const cx = Math.max(boss.x - boss.width / 2, Math.min(ex, boss.x + boss.width / 2));
      const cy = Math.max(boss.y - boss.height / 2, Math.min(ey, boss.y + boss.height / 2));
      const dx = cx - ex;
      const dy = cy - ey;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist <= radius) {
        const falloff = 1 - dist / radius;
        const dmg = Math.floor(baseExplosionDamage * falloff);
        if (boss.shield > 0) {
          boss.shield -= dmg * 0.8;
          if (boss.shield < 0) {
            boss.hp += boss.shield;
            boss.shield = 0;
          }
        } else {
          boss.hp -= dmg;
        }
      }
    }

    // 4. Damage Player if caught in crossfire
    const player = playerRef.current;
    const pdx = player.x - ex;
    const pdy = player.y - ey;
    const pdist = Math.sqrt(pdx * pdx + pdy * pdy);
    if (pdist <= radius) {
      const falloff = 1 - pdist / radius;
      const dmg = Math.floor(baseExplosionDamage * falloff * 0.4); // slightly reduced self damage
      damagePlayer(dmg);
    }

    // Spawn massive fiery smoke particles
    // 1. Core flash
    particlesRef.current.push({
      id: generateId(),
      x: ex,
      y: ey,
      vx: 0,
      vy: 0,
      radius: 35,
      color: 'rgba(251, 146, 60, 0.8)', // bright orange halo
      alpha: 1,
      decay: 0.05,
      growth: 3,
      type: 'shield_pop',
    });

    // 2. Smoke plumes
    for (let s = 0; s < 25; s++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 5;
      particlesRef.current.push({
        id: generateId(),
        x: ex,
        y: ey,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 6 + Math.random() * 10,
        color: Math.random() < 0.6 ? '#fdba74' : '#ef4444', // orange and red soot
        alpha: 0.9,
        decay: 0.02 + Math.random() * 0.02,
        type: 'smoke',
      });
    }
  };

  // 7. DEAL INFLICTED DAMAGE TO THE PLAYER
  const damagePlayer = (amount: number) => {
    const player = playerRef.current;
    if (player.hp <= 0) return;

    sound.playHurt();

    // Damage shield first
    if (player.shield > 0) {
      player.shield -= amount;
      if (player.shield < 0) {
        player.hp += player.shield; // overflow
        player.shield = 0;
      }
      // Shield hit sparks
      for (let s = 0; s < 6; s++) {
        particlesRef.current.push({
          id: generateId(),
          x: player.x,
          y: player.y,
          vx: Math.random() * 4 - 2,
          vy: Math.random() * 4 - 2,
          radius: 2 + Math.random() * 2,
          color: '#22d3ee', // cyber cyan shield spark
          alpha: 1,
          decay: 0.05,
          type: 'spark',
        });
      }
    } else {
      player.hp -= amount;
      // Blood spill particles
      for (let b = 0; b < 6; b++) {
        particlesRef.current.push({
          id: generateId(),
          x: player.x,
          y: player.y,
          vx: Math.random() * 3 - 1.5,
          vy: Math.random() * 3 - 1.5,
          radius: 2 + Math.random() * 3,
          color: '#ef4444', // red cyber-blood
          alpha: 1,
          decay: 0.04,
          type: 'blood',
        });
      }
    }

    if (player.hp <= 0) {
      player.hp = 0;
      sound.playExplosion();
      onGameOver();
    }
  };

  // 8. SPAWN LEVEL BOSS
  const spawnBoss = () => {
    sound.playBossScream();
    setGameState((prev) => ({ ...prev, bossActive: true }));
    triggerScreenAlert(`⚠️ COMMAND ALERT: BOSS SIGNATURE DEPLOYED ⚠️`);

    const hpMultiplier = 400 + gameState.currentLevel * 250;
    bossRef.current = {
      name: currentLevelConfig.bossName,
      x: ARENA_WIDTH / 2,
      y: 180,
      width: 110,
      height: 110,
      vx: 2,
      vy: 0.2,
      hp: hpMultiplier,
      maxHp: hpMultiplier,
      shield: hpMultiplier * 0.4,
      maxShield: hpMultiplier * 0.4,
      phase: 1,
      maxPhase: 3,
      shootCooldown: 1200,
      lastAttackTime: 0,
      state: 'idle',
      stateTimer: 0,
      color: currentLevelConfig.themeColor,
      summonCooldown: 0,
    };
  };

  // 9. RECURRING CORE GAME LOOP
  useEffect(() => {
    let animationFrameId: number;
    let lastTime = performance.now();
    let enemySpawnTimer = 0;

    const gameLoop = (time: number) => {
      const dt = time - lastTime;
      lastTime = time;

      if (gameState.screen === 'playing') {
        updateGame(dt);
        drawGame();

        // Increment timers
        setGameState((prev) => {
          const nextTime = prev.timeElapsed + dt;

          // Powerup timers decrement
          const nextDmg = Math.max(0, prev.activePowerups.damage_boost - dt);
          const nextOver = Math.max(0, prev.activePowerups.overcharge - dt);

          // Handle automatic spawn timings
          enemySpawnTimer += dt;
          if (enemySpawnTimer >= currentLevelConfig.spawnRate) {
            enemySpawnTimer = 0;
            // Spawn drones if boss is not active or under limit
            if (
              enemiesRef.current.length < currentLevelConfig.maxEnemies &&
              !bossRef.current &&
              prev.score < currentLevelConfig.targetScore
            ) {
              spawnEnemy();
            }
          }

          // Trigger Boss threshold check
          if (!bossRef.current && !prev.bossActive && prev.score >= currentLevelConfig.targetScore) {
            spawnBoss();
          }

          return {
            ...prev,
            timeElapsed: nextTime,
            activePowerups: {
              damage_boost: nextDmg,
              overcharge: nextOver,
            },
          };
        });
      }

      animationFrameId = requestAnimationFrame(gameLoop);
    };

    animationFrameId = requestAnimationFrame(gameLoop);
    return () => cancelAnimationFrame(animationFrameId);
  }, [gameState.screen, gameState.currentLevel]);

  // 10. SPAWN STANDARD CYBER ENEMY
  const spawnEnemy = () => {
    const player = playerRef.current;
    
    // Pick coordinates slightly outside camera bounds or in random quadrant
    const angle = Math.random() * Math.PI * 2;
    const distance = 400 + Math.random() * 200;
    let ex = player.x + Math.cos(angle) * distance;
    let ey = player.y + Math.sin(angle) * distance;

    // Clamp inside arena
    ex = Math.max(60, Math.min(ARENA_WIDTH - 60, ex));
    ey = Math.max(60, Math.min(ARENA_HEIGHT - 60, ey));

    const enemyTypes: EnemyType[] = ['drone', 'soldier', 'brute', 'crawler'];
    const weights = [0.4, 0.3, 0.15, 0.15]; // drone & soldier are most common
    let type: EnemyType = 'drone';

    // weighted roll
    const r = Math.random();
    if (r < weights[0]) type = 'drone';
    else if (r < weights[0] + weights[1]) type = 'soldier';
    else if (r < weights[0] + weights[1] + weights[2]) type = 'brute';
    else type = 'crawler';

    let hp = 40 + gameState.currentLevel * 15;
    let speed = 1.3 + Math.random() * 0.8;
    let radius = 15;
    let shootCooldown = 1500 + Math.random() * 1000;
    let color = '#38bdf8'; // light cyan
    let creditsValue = 25;
    let scoreValue = 100;

    if (type === 'soldier') {
      hp = 60 + gameState.currentLevel * 20;
      speed = 1.1 + Math.random() * 0.4;
      radius = 18;
      shootCooldown = 2000;
      color = '#f43f5e'; // rose/red
      creditsValue = 40;
      scoreValue = 150;
    } else if (type === 'brute') {
      hp = 140 + gameState.currentLevel * 45;
      speed = 0.7 + Math.random() * 0.3;
      radius = 28;
      shootCooldown = 3000;
      color = '#eab308'; // orange/amber
      creditsValue = 90;
      scoreValue = 300;
    } else if (type === 'crawler') {
      hp = 30 + gameState.currentLevel * 10;
      speed = 1.9 + Math.random() * 0.7;
      radius = 12;
      shootCooldown = 9999999; // melee only
      color = '#a855f7'; // violet
      creditsValue = 20;
      scoreValue = 80;
    }

    enemiesRef.current.push({
      id: generateId(),
      type,
      x: ex,
      y: ey,
      radius,
      vx: 0,
      vy: 0,
      hp,
      maxHp: hp,
      speed,
      angle: 0,
      color,
      isMutated: false,
      mutationType: 'none',
      scoreValue,
      creditsValue,
      lastShot: 0,
      shootCooldown,
    });
  };

  // 11. RECURRING UPDATE TICK ENGINE
  const updateGame = (dt: number) => {
    const player = playerRef.current;
    if (player.hp <= 0) return;

    // A. Passive Nanite Regeneration Implant
    const regenLvl = player.upgrades['nanite_repair'] || 0;
    if (regenLvl > 0) {
      player.hp = Math.min(player.maxHp, player.hp + (regenLvl * 1.5) * (dt / 1000));
    }

    // B. Player Movement Inputs
    let dx = 0;
    let dy = 0;
    if (keysPressed.current['w'] || keysPressed.current['arrowup']) dy = -1;
    if (keysPressed.current['s'] || keysPressed.current['arrowdown']) dy = 1;
    if (keysPressed.current['a'] || keysPressed.current['arrowleft']) dx = -1;
    if (keysPressed.current['d'] || keysPressed.current['arrowright']) dx = 1;

    // Diagonal Speed Normalization
    const speedLvl = player.upgrades['speed_mod'] || 0;
    const finalSpeed = player.speed * (1 + speedLvl * 0.1) * (dt * 0.08);

    if (dx !== 0 || dy !== 0) {
      const length = Math.sqrt(dx * dx + dy * dy);
      const ndx = (dx / length) * finalSpeed;
      const ndy = (dy / length) * finalSpeed;

      // Handle simple slider terrain slide (Separated X and Y for sliding physics against obstacles)
      const nextX = player.x + ndx;
      const nextY = player.y + ndy;

      // Check Obstacles collision (Slide X)
      player.x = nextX;
      if (checkWallOverlaps(player.x, player.y, player.radius)) {
        player.x -= ndx; // rollback
      }

      // Slide Y
      player.y = nextY;
      if (checkWallOverlaps(player.x, player.y, player.radius)) {
        player.y -= ndy; // rollback
      }

      // Bound clamp
      player.x = Math.max(player.radius + 10, Math.min(ARENA_WIDTH - player.radius - 10, player.x));
      player.y = Math.max(player.radius + 10, Math.min(ARENA_HEIGHT - player.radius - 10, player.y));
    }

    // Player angle points to crosshair
    player.angle = Math.atan2(mousePos.current.y - player.y, mousePos.current.x - player.x);

    // Continuous weapon discharge trigger
    if (isMouseDown.current) {
      triggerPlayerShoot();
    }

    // Update Projectiles (Bullets)
    bulletsRef.current = bulletsRef.current.filter((b) => {
      b.x += b.vx * (dt * 0.06);
      b.y += b.vy * (dt * 0.06);

      // Arena boundaries removal
      if (b.x < 0 || b.x > ARENA_WIDTH || b.y < 0 || b.y > ARENA_HEIGHT) {
        return false;
      }

      // Collision with environment cover blocks
      let hitCover = false;
      for (const obs of obstaclesRef.current) {
        // Bullet AABB intersection
        const bxRel = b.x - obs.x;
        const byRel = b.y - obs.y;

        if (bxRel >= 0 && bxRel <= obs.width && byRel >= 0 && byRel <= obs.height) {
          // Identify precise grid row/column cell
          const col = Math.floor(bxRel / obs.cellWidth);
          const row = Math.floor(byRel / obs.cellHeight);

          const cell = obs.cells.find((c) => c.row === row && c.col === col);
          if (cell) {
            cell.hp -= b.damage;
            hitCover = true;

            // Trigger rocket payload
            if (b.isRocket) {
              triggerExplosion(b.x, b.y, b.isPlayer);
            } else {
              // Standard hit debris spark
              for (let s = 0; s < 4; s++) {
                particlesRef.current.push({
                  id: generateId(),
                  x: b.x,
                  y: b.y,
                  vx: (Math.random() * 4 - 2),
                  vy: (Math.random() * 4 - 2),
                  radius: 1.5 + Math.random() * 2,
                  color: obs.color,
                  alpha: 1,
                  decay: 0.06,
                  type: 'debris',
                });
              }
            }

            // Deduct cover HP and clear it
            obs.cells = obs.cells.filter((c) => {
              if (c.hp <= 0) {
                // Break debris sparks
                for (let j = 0; j < 3; j++) {
                  particlesRef.current.push({
                    id: generateId(),
                    x: obs.x + c.col * obs.cellWidth + obs.cellWidth/2,
                    y: obs.y + c.row * obs.cellHeight + obs.cellHeight/2,
                    vx: Math.random() * 3 - 1.5,
                    vy: Math.random() * 3 - 1.5,
                    radius: 2,
                    color: obs.color,
                    alpha: 1,
                    decay: 0.05,
                    type: 'debris',
                  });
                }
                return false;
              }
              return true;
            });

            break; // Bullet breaks on cover
          }
        }
      }

      if (hitCover && !b.pierces) return false;

      // Collisions with Enemies
      if (b.isPlayer) {
        for (const enemy of enemiesRef.current) {
          const dx = enemy.x - b.x;
          const dy = enemy.y - b.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < enemy.radius) {
            // Apply Damage
            enemy.hp -= b.damage;
            sound.playEnemyHurt();

            // Spawn splat/spark particles
            const sparkColor = enemy.isMutated ? '#22c55e' : enemy.color;
            for (let s = 0; s < 5; s++) {
              particlesRef.current.push({
                id: generateId(),
                x: b.x,
                y: b.y,
                vx: Math.random() * 4 - 2,
                vy: Math.random() * 4 - 2,
                radius: 1.5 + Math.random() * 2.5,
                color: sparkColor,
                alpha: 1,
                decay: 0.05,
                type: 'blood',
              });
            }

            // MUTATION CHECK: Mutate standard mobs if they drop below half HP
            if (enemy.hp > 0 && enemy.hp <= enemy.maxHp / 2 && !enemy.isMutated) {
              triggerEnemyMutation(enemy);
            }

            // Rocket detonation triggers
            if (b.isRocket) {
              triggerExplosion(b.x, b.y, true);
            }

            // Lightning Gun arc triggers chaining logic
            if (b.isLightning) {
              triggerLightningArcs(enemy, b.damage * 0.4);
            }

            if (!b.pierces) return false; // destroy standard bullet
          }
        }

        // Collision with Boss
        const boss = bossRef.current;
        if (boss) {
          const dx = boss.x - b.x;
          const dy = boss.y - b.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          // Check circular hits for simplicity
          if (dist < boss.width / 2) {
            sound.playEnemyHurt();
            // Damage shields first
            if (boss.shield > 0) {
              boss.shield -= b.damage;
              // Cyan shield spark
              for (let s = 0; s < 5; s++) {
                particlesRef.current.push({
                  id: generateId(),
                  x: b.x,
                  y: b.y,
                  vx: Math.random() * 4 - 2,
                  vy: Math.random() * 4 - 2,
                  radius: 2,
                  color: '#06b6d4',
                  alpha: 1,
                  decay: 0.04,
                  type: 'spark',
                });
              }
              if (boss.shield < 0) {
                boss.hp += boss.shield;
                boss.shield = 0;
              }
            } else {
              boss.hp -= b.damage;
              // Orange core sparks
              for (let s = 0; s < 5; s++) {
                particlesRef.current.push({
                  id: generateId(),
                  x: b.x,
                  y: b.y,
                  vx: Math.random() * 4 - 2,
                  vy: Math.random() * 4 - 2,
                  radius: 2.5,
                  color: '#fdba74',
                  alpha: 1,
                  decay: 0.04,
                  type: 'debris',
                });
              }
            }

            if (b.isRocket) {
              triggerExplosion(b.x, b.y, true);
            }

            if (!b.pierces) return false;
          }
        }
      } else {
        // Enemy bullets collides with Player
        const dx = player.x - b.x;
        const dy = player.y - b.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < player.radius) {
          damagePlayer(b.damage);
          return false;
        }
      }

      return true;
    });

    // Update Enemies (Standard Mobs)
    enemiesRef.current = enemiesRef.current.filter((e) => {
      // Direct path vector to player
      const dx = player.x - e.x;
      const dy = player.y - e.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      e.angle = Math.atan2(dy, dx);

      // Melee and AI Movements
      let targetVx = 0;
      let targetVy = 0;

      if (dist > 15) {
        targetVx = (dx / dist) * e.speed;
        targetVy = (dy / dist) * e.speed;
      }

      // Linear interpolation velocity
      e.vx += (targetVx - e.vx) * 0.1;
      e.vy += (targetVy - e.vy) * 0.1;

      // Handle simple obstacle bounds colliding (Avoid walking through cover blocks)
      const nextEx = e.x + e.vx * (dt * 0.05);
      const nextEy = e.y + e.vy * (dt * 0.05);

      e.x = nextEx;
      if (checkWallOverlaps(e.x, e.y, e.radius)) {
        e.x -= e.vx * (dt * 0.05); // rebound
      }

      e.y = nextEy;
      if (checkWallOverlaps(e.x, e.y, e.radius)) {
        e.y -= e.vy * (dt * 0.05); // rebound
      }

      // Passive MUTATION toxin ticks
      if (e.isMutated && e.mutationType === 'toxin_trail') {
        if (Math.random() < 0.04) {
          particlesRef.current.push({
            id: generateId(),
            x: e.x,
            y: e.y,
            vx: Math.random() * 2 - 1,
            vy: Math.random() * 2 - 1,
            radius: 3 + Math.random() * 4,
            color: 'rgba(34, 197, 94, 0.5)', // glowing radioactive green slime
            alpha: 0.8,
            decay: 0.02,
            type: 'green_toxin',
          });
        }
      }

      // Weapon discharging AI behavior
      if (e.type !== 'crawler') {
        const timeNow = Date.now();
        if (timeNow - e.lastShot >= e.shootCooldown && dist < 450) {
          e.lastShot = timeNow;
          
          // Mutant fire modifiers
          const bulletColor = e.isMutated ? '#22c55e' : e.color;
          const bulletDmg = (12 + gameState.currentLevel * 3) * (e.isMutated ? 1.5 : 1);

          if (e.isMutated && e.mutationType === 'bio_spikes') {
            // Shoot 4-way cross spikes
            const crossDir = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
            crossDir.forEach((ang) => {
              bulletsRef.current.push({
                id: generateId(),
                x: e.x + Math.cos(ang) * 16,
                y: e.y + Math.sin(ang) * 16,
                vx: Math.cos(ang) * 6,
                vy: Math.sin(ang) * 6,
                radius: 3.5,
                damage: bulletDmg * 0.8,
                color: '#22c55e',
                isPlayer: false,
                pierces: false,
                isRocket: false,
                isLightning: false,
              });
            });
          } else {
            // Standard straight shot pointing at player
            const bvx = (dx / dist) * 7;
            const bvy = (dy / dist) * 7;
            bulletsRef.current.push({
              id: generateId(),
              x: e.x + (dx / dist) * 18,
              y: e.y + (dy / dist) * 18,
              vx: bvx,
              vy: bvy,
              radius: 4,
              damage: bulletDmg,
              color: bulletColor,
              isPlayer: false,
              pierces: false,
              isRocket: false,
              isLightning: false,
            });
          }
        }
      }

      // Check melee impact collision with Player
      if (dist < player.radius + e.radius) {
        const meleeDmg = (0.2 + gameState.currentLevel * 0.08) * dt;
        damagePlayer(meleeDmg);
      }

      // Death protocols
      if (e.hp <= 0) {
        sound.playExplosion();

        // SPLITTER MUTATION protocol: spawn 2 smaller clones
        if (e.isMutated && e.mutationType === 'splitter') {
          spawnMiniCrawlers(e.x, e.y);
        }

        // Grant score and drop credits
        setGameState((prev) => ({
          ...prev,
          score: prev.score + e.scoreValue,
          credits: prev.credits + e.creditsValue,
        }));
        player.credits += e.creditsValue;

        // Visual rewards notifications floating up
        particlesRef.current.push({
          id: generateId(),
          x: e.x,
          y: e.y - 10,
          vx: 0,
          vy: -1.2,
          radius: 12,
          color: '#eab308',
          alpha: 1.0,
          decay: 0.02,
          type: 'neon',
        });

        // 18% Chance to deploy support crate items
        if (Math.random() < 0.18) {
          spawnPowerUp(e.x, e.y);
        }

        // Death blood spill particles
        for (let b = 0; b < 12; b++) {
          particlesRef.current.push({
            id: generateId(),
            x: e.x,
            y: e.y,
            vx: (Math.random() * 4 - 2),
            vy: (Math.random() * 4 - 2),
            radius: 2 + Math.random() * 3,
            color: e.isMutated ? '#22c55e' : '#ef4444',
            alpha: 1,
            decay: 0.03,
            type: 'blood',
          });
        }

        return false;
      }

      return true;
    });

    // Update Boss Protocols
    const boss = bossRef.current;
    if (boss) {
      boss.stateTimer += dt;
      boss.summonCooldown -= dt;

      // Handle simple hovering bounds movement
      boss.x += boss.vx * (dt * 0.04);
      boss.y += boss.vy * (dt * 0.04);

      if (boss.x - boss.width / 2 < 100 || boss.x + boss.width / 2 > ARENA_WIDTH - 100) {
        boss.vx *= -1; // bounce
      }
      if (boss.y - boss.height / 2 < 80 || boss.y + boss.height / 2 > 350) {
        boss.vy *= -1;
      }

      // Simple AI state transitions (every 3.5 seconds)
      if (boss.stateTimer >= 3500) {
        boss.stateTimer = 0;
        const states: ('idle' | 'charging' | 'barrage' | 'laser' | 'shielded' | 'summoning')[] = [
          'barrage', 'laser', 'shielded', 'summoning', 'charging'
        ];
        boss.state = states[Math.floor(Math.random() * states.length)];
        
        // Spawn notifications on HUD
        triggerScreenAlert(`BOSS ATTACK PROFILE: ${boss.state.toUpperCase()}`);

        // State action setups
        if (boss.state === 'shielded') {
          boss.shield = boss.maxShield * 0.7; // recharge shield core
          sound.playPowerup();
        }
      }

      // Execute attack patterns based on state
      const timeNow = Date.now();
      if (timeNow - boss.lastAttackTime >= boss.shootCooldown) {
        boss.lastAttackTime = timeNow;

        const dx = player.x - boss.x;
        const dy = player.y - boss.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (boss.state === 'barrage') {
          // Fire spiral wave pattern
          const shotCount = 12 + gameState.currentLevel * 4;
          for (let s = 0; s < shotCount; s++) {
            const angle = (s / shotCount) * Math.PI * 2 + (timeNow * 0.002);
            bulletsRef.current.push({
              id: generateId(),
              x: boss.x + Math.cos(angle) * 35,
              y: boss.y + Math.sin(angle) * 35,
              vx: Math.cos(angle) * 5.5,
              vy: Math.sin(angle) * 5.5,
              radius: 4.5,
              damage: 15 + gameState.currentLevel * 3,
              color: boss.color,
              isPlayer: false,
              pierces: false,
              isRocket: false,
              isLightning: false,
            });
          }
        } else if (boss.state === 'laser') {
          // Sweeping focused plasma beam target
          const bvx = (dx / dist) * 11;
          const bvy = (dy / dist) * 11;
          bulletsRef.current.push({
            id: generateId(),
            x: boss.x,
            y: boss.y,
            vx: bvx,
            vy: bvy,
            radius: 5,
            damage: 25 + gameState.currentLevel * 4,
            color: '#a855f7', // violet piercing laser strip
            isPlayer: false,
            pierces: true,
            isRocket: false,
            isLightning: false,
          });
        } else if (boss.state === 'charging') {
          // Charge thrusters directly at player
          boss.vx = (dx / dist) * 5;
          boss.vy = (dy / dist) * 5;
          boss.shootCooldown = 600; // rapid firing close up
          
          // Fire single rocket towards player
          bulletsRef.current.push({
            id: generateId(),
            x: boss.x,
            y: boss.y,
            vx: (dx / dist) * 8,
            vy: (dy / dist) * 8,
            radius: 6,
            damage: 22,
            color: '#ef4444',
            isPlayer: false,
            pierces: false,
            isRocket: true,
            isLightning: false,
          });
        } else {
          // Standard tracking fire
          boss.shootCooldown = 1200;
          const bvx = (dx / dist) * 7.5;
          const bvy = (dy / dist) * 7.5;
          bulletsRef.current.push({
            id: generateId(),
            x: boss.x,
            y: boss.y,
            vx: bvx,
            vy: bvy,
            radius: 4,
            damage: 14 + gameState.currentLevel * 2,
            color: boss.color,
            isPlayer: false,
            pierces: false,
            isRocket: false,
            isLightning: false,
          });
        }
      }

      // Summon drone minions if enabled
      if (boss.state === 'summoning' && boss.summonCooldown <= 0) {
        boss.summonCooldown = 5000;
        spawnBossMinion(boss.x - 60, boss.y);
        spawnBossMinion(boss.x + 60, boss.y);
      }

      // Update local React state triggers to re-draw HUD
      setHudBoss({ ...boss });

      // Boss death check
      if (boss.hp <= 0) {
        sound.playExplosion();
        triggerScreenAlert(`🏆 SECTOR PURIFIED! BOSS ELIMINATED 🏆`);

        // Spawn beautiful glowing explosive fireworks particles
        for (let j = 0; j < 50; j++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 2 + Math.random() * 8;
          particlesRef.current.push({
            id: generateId(),
            x: boss.x,
            y: boss.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            radius: 3 + Math.random() * 5,
            color: Math.random() < 0.5 ? '#f59e0b' : '#3b82f6',
            alpha: 1.0,
            decay: 0.015,
            type: 'shield_pop',
          });
        }

        // Grant massive credit and score rewards
        setGameState((prev) => ({
          ...prev,
          score: prev.score + 1500,
          credits: prev.credits + 450,
        }));
        player.credits += 450;

        bossRef.current = null;
        setHudBoss(null);

        // Advance sector level victory
        setTimeout(() => {
          onLevelComplete();
        }, 1800);
      }
    }

    // Update floating items (Powerups)
    powerUpsRef.current = powerUpsRef.current.filter((p) => {
      // Pulse scale oscillation animation
      p.pulseTimer += dt * 0.01;

      // check player magnet capture collision
      const dx = player.x - p.x;
      const dy = player.y - p.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < player.radius + p.radius) {
        sound.playPowerup();

        // Apply distinct powerup benefits
        if (p.type === 'heal') {
          player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.35);
          triggerScreenAlert('+ NANO REPAIR PACK INJECTED +');
        } else if (p.type === 'shield') {
          player.shield = Math.min(player.maxShield, player.shield + player.maxShield * 0.5);
          triggerScreenAlert('+ SHIELD GRID RECHARGED +');
        } else if (p.type === 'damage_boost') {
          setGameState((prev) => ({
            ...prev,
            activePowerups: { ...prev.activePowerups, damage_boost: prev.activePowerups.damage_boost + 8000 },
          }));
          triggerScreenAlert('⚡ OVERCLOCK AMMUNITION: DAMAGE MULTIPLIER x2.0 ⚡');
        } else if (p.type === 'overcharge') {
          setGameState((prev) => ({
            ...prev,
            activePowerups: { ...prev.activePowerups, overcharge: prev.activePowerups.overcharge + 6000 },
          }));
          triggerScreenAlert('⚡ HEAT DISCHARGE SPEED x2.5 ⚡');
        } else if (p.type === 'credits') {
          const creds = 100 + gameState.currentLevel * 30;
          setGameState((prev) => ({ ...prev, credits: prev.credits + creds }));
          player.credits += creds;
          triggerScreenAlert(`+ CREDITS CAPTURED: C$ ${creds} +`);
        } else if (p.type === 'emp') {
          triggerScreenAlert('💥 EMP PULSE ENGAGED: FIELD CLEARED 💥');
          triggerEmpBlast();
        }

        return false;
      }

      return true;
    });

    // Update Visual effects (Particles)
    particlesRef.current = particlesRef.current.filter((p) => {
      p.x += p.vx * (dt * 0.05);
      p.y += p.vy * (dt * 0.05);
      p.alpha -= p.decay * (dt * 0.06);

      if (p.growth) {
        p.radius += p.growth * (dt * 0.05);
      }

      return p.alpha > 0;
    });

    // Sync HUD displays
    setEnemiesCount(enemiesRef.current.length);
    setHudPlayer({ ...player });
  };

  // 12. SPECIAL LIGHTNING AMMO ARCING PHYSICS
  const triggerLightningArcs = (originEnemy: Enemy, arcDamage: number) => {
    let currentSource = originEnemy;
    const maxArcs = 3;
    const hitHistory = new Set<string>([originEnemy.id]);

    for (let i = 0; i < maxArcs; i++) {
      // Find nearest un-arced close target
      let nearest: Enemy | null = null;
      let minDist = 220; // chaining search radius

      enemiesRef.current.forEach((other) => {
        if (!hitHistory.has(other.id)) {
          const dx = other.x - currentSource.x;
          const dy = other.y - currentSource.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < minDist) {
            minDist = dist;
            nearest = other;
          }
        }
      });

      if (nearest) {
        const target: Enemy = nearest;
        target.hp -= arcDamage;
        hitHistory.add(target.id);

        // Spawn visual arcing sparks in-between
        const segmentCount = 6;
        let lastArcX = currentSource.x;
        let lastArcY = currentSource.y;

        for (let s = 1; s <= segmentCount; s++) {
          const ratio = s / segmentCount;
          const targetX = currentSource.x + (target.x - currentSource.x) * ratio;
          const targetY = currentSource.y + (target.y - currentSource.y) * ratio;

          // jagged offset
          const ox = targetX + (Math.random() * 24 - 12);
          const oy = targetY + (Math.random() * 24 - 12);

          particlesRef.current.push({
            id: generateId(),
            x: lastArcX,
            y: lastArcY,
            vx: (ox - lastArcX) * 0.5,
            vy: (oy - lastArcY) * 0.5,
            radius: 2,
            color: '#c084fc', // purple arc spark
            alpha: 1,
            decay: 0.12,
            type: 'lightning_arc',
          });

          lastArcX = ox;
          lastArcY = oy;
        }

        currentSource = target;
      } else {
        break;
      }
    }
  };

  // 13. MELEE MECH SPAWNER FOR BOSS ENCOUNTERS
  const spawnBossMinion = (mx: number, my: number) => {
    enemiesRef.current.push({
      id: generateId(),
      type: 'drone',
      x: mx,
      y: my,
      radius: 12,
      vx: Math.random() * 2 - 1,
      vy: Math.random() * 2 - 1,
      hp: 30 + gameState.currentLevel * 10,
      maxHp: 30 + gameState.currentLevel * 10,
      speed: 1.8,
      angle: 0,
      color: '#38bdf8',
      isMutated: false,
      mutationType: 'none',
      scoreValue: 60,
      creditsValue: 15,
      lastShot: 0,
      shootCooldown: 1500,
    });
  };

  // 14. SPLIT MUTATION ACTION (SPAWNS SMALL PARASITES)
  const spawnMiniCrawlers = (mx: number, my: number) => {
    for (let i = 0; i < 2; i++) {
      enemiesRef.current.push({
        id: generateId(),
        type: 'crawler',
        x: mx + (i === 0 ? -15 : 15),
        y: my + 10,
        radius: 8,
        vx: i === 0 ? -2 : 2,
        vy: -1,
        hp: 15,
        maxHp: 15,
        speed: 2.4,
        angle: 0,
        color: '#c084fc',
        isMutated: false,
        mutationType: 'none',
        scoreValue: 40,
        creditsValue: 10,
        lastShot: 0,
        shootCooldown: 9999999, // melee only
      });
    }
  };

  // 15. POWERUP CRATES BUILDER
  const spawnPowerUp = (px: number, py: number) => {
    const pool: PowerUpType[] = ['heal', 'shield', 'damage_boost', 'overcharge', 'credits', 'emp'];
    const weights = [0.25, 0.25, 0.15, 0.15, 0.12, 0.08]; // EMP and Overcharge are rare

    let type: PowerUpType = 'heal';
    const r = Math.random();
    let sum = 0;
    for (let i = 0; i < pool.length; i++) {
      sum += weights[i];
      if (r < sum) {
        type = pool[i];
        break;
      }
    }

    powerUpsRef.current.push({
      id: generateId(),
      x: px,
      y: py,
      type,
      radius: 12,
      pulseTimer: 0,
    });
  };

  // 16. TRIGGER SCREEN CLEARING EMP BLAST
  const triggerEmpBlast = () => {
    sound.playExplosion();

    // Kill all standard enemies and clear bullets
    enemiesRef.current.forEach((e) => {
      e.hp -= 200; // deal massive damage
    });
    bulletsRef.current = []; // wipe bullets

    // Damage Boss slightly
    const boss = bossRef.current;
    if (boss) {
      boss.hp -= 150;
    }

    // Spawn huge expanding flash wave across screen
    particlesRef.current.push({
      id: generateId(),
      x: playerRef.current.x,
      y: playerRef.current.y,
      vx: 0,
      vy: 0,
      radius: 40,
      color: 'rgba(56, 189, 248, 0.6)', // cyan blast radius wave
      alpha: 1.0,
      decay: 0.03,
      growth: 15,
      type: 'shield_pop',
    });
  };

  // 17. MATH COLLIDER CHECKERS against environmental structures
  const checkWallOverlaps = (cx: number, cy: number, r: number): boolean => {
    for (const obs of obstaclesRef.current) {
      // Find closest point on cover rectangle bounds
      const closestX = Math.max(obs.x, Math.min(cx, obs.x + obs.width));
      const closestY = Math.max(obs.y, Math.min(cy, obs.y + obs.height));

      const dx = cx - closestX;
      const dy = cy - closestY;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < r) {
        // Confirm there is an active/healthy cover cell at this collision spot
        const localX = closestX - obs.x;
        const localY = closestY - obs.y;

        const col = Math.min(obs.cols - 1, Math.max(0, Math.floor(localX / obs.cellWidth)));
        const row = Math.min(obs.rows - 1, Math.max(0, Math.floor(localY / obs.cellHeight)));

        const cell = obs.cells.find((c) => c.row === row && c.col === col);
        if (cell && cell.hp > 0) {
          return true;
        }
      }
    }
    return false;
  };

  // Simple slide boundary detector
  const checkWallOverlapsAABB = (x: number, y: number, w: number, h: number): boolean => {
    for (const obs of obstaclesRef.current) {
      if (
        x + w / 2 > obs.x &&
        x - w / 2 < obs.x + obs.width &&
        y + h / 2 > obs.y &&
        y - h / 2 < obs.y + obs.height
      ) {
        return true;
      }
    }
    return false;
  };

  // 18. RENDERING ENGINE (CANVAS 2D)
  const drawGame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const player = playerRef.current;

    // A. Dynamic Viewport Camera lerping
    const targetCamX = player.x;
    const targetCamY = player.y;

    cameraRef.current.x += (targetCamX - cameraRef.current.x) * 0.12;
    cameraRef.current.y += (targetCamY - cameraRef.current.y) * 0.12;

    // Clamp camera within limits so we don't scroll past the map borders
    cameraRef.current.x = Math.max(canvas.width / 2, Math.min(ARENA_WIDTH - canvas.width / 2, cameraRef.current.x));
    cameraRef.current.y = Math.max(canvas.height / 2, Math.min(ARENA_HEIGHT - canvas.height / 2, cameraRef.current.y));

    // Clear Canvas with dystopian tone background
    ctx.fillStyle = currentLevelConfig.backgroundColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // B. Save Context & Translate view to Camera Position
    ctx.save();
    ctx.translate(canvas.width / 2 - cameraRef.current.x, canvas.height / 2 - cameraRef.current.y);

    // Draw Floor Grid floor accents
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.05)';
    ctx.lineWidth = 1;
    const gridSize = 50;
    for (let x = 0; x < ARENA_WIDTH; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, ARENA_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y < ARENA_HEIGHT; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(ARENA_WIDTH, y);
      ctx.stroke();
    }

    // Draw Outer Arena Boundaries Alert Ring
    ctx.strokeStyle = `${currentLevelConfig.themeColor}33`;
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, ARENA_WIDTH - 20, ARENA_HEIGHT - 20);

    // Draw Destructible Cover Obstacles
    obstaclesRef.current.forEach((obs) => {
      ctx.fillStyle = obs.color;
      obs.cells.forEach((cell) => {
        const cellX = obs.x + cell.col * obs.cellWidth;
        const cellY = obs.y + cell.row * obs.cellHeight;

        // Draw individual tile boxes
        ctx.fillRect(cellX + 0.5, cellY + 0.5, obs.cellWidth - 1, obs.cellHeight - 1);

        // Draw wear and cracks if damaged
        const hpPct = cell.hp / cell.maxHp;
        if (hpPct < 0.7) {
          ctx.strokeStyle = 'rgba(0,0,0,0.3)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cellX + 2, cellY + 2);
          ctx.lineTo(cellX + obs.cellWidth - 2, cellY + obs.cellHeight - 2);
          ctx.stroke();
        }
        if (hpPct < 0.4) {
          ctx.strokeStyle = 'rgba(0,0,0,0.4)';
          ctx.beginPath();
          ctx.moveTo(cellX + obs.cellWidth - 2, cellY + 2);
          ctx.lineTo(cellX + 2, cellY + obs.cellHeight - 2);
          ctx.stroke();
        }
      });

      // Draw metallic high-lights
      if (obs.isMetal) {
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.lineWidth = 2;
        ctx.strokeRect(obs.x, obs.y, obs.width, obs.height);
      }
    });

    // Draw Power-Up items
    powerUpsRef.current.forEach((p) => {
      const radiusOsc = p.radius + Math.sin(p.pulseTimer) * 2.5;

      // Outer glow circle
      const gradient = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, radiusOsc + 4);
      let powerColor = '#10b981'; // default green
      if (p.type === 'shield') powerColor = '#06b6d4';
      if (p.type === 'damage_boost') powerColor = '#ef4444';
      if (p.type === 'overcharge') powerColor = '#f59e0b';
      if (p.type === 'credits') powerColor = '#eab308';
      if (p.type === 'emp') powerColor = '#a855f7';

      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(0.4, powerColor);
      gradient.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radiusOsc + 5, 0, Math.PI * 2);
      ctx.fill();

      // Core box drawing
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = powerColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.rect(p.x - 5, p.y - 5, 10, 10);
      ctx.fill();
      ctx.stroke();
    });

    // Draw Projectiles (Bullets)
    bulletsRef.current.forEach((b) => {
      ctx.save();
      ctx.translate(b.x, b.y);

      // Rocket drawing
      if (b.isRocket && b.angle !== undefined) {
        ctx.rotate(b.angle);
        // Smoke tail effect
        if (Math.random() < 0.3) {
          particlesRef.current.push({
            id: generateId(),
            x: b.x,
            y: b.y,
            vx: -Math.cos(b.angle) * 1.5,
            vy: -Math.sin(b.angle) * 1.5,
            radius: 2 + Math.random() * 3,
            color: '#94a3b8',
            alpha: 0.6,
            decay: 0.05,
            type: 'smoke',
          });
        }

        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.rect(-8, -4, 16, 8); // capsule body
        ctx.fill();
        ctx.stroke();

        // Tip capsule
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(8, 0, 4, -Math.PI / 2, Math.PI / 2);
        ctx.fill();
      } else {
        // Standard high speed laser strips or energy bullets
        ctx.fillStyle = b.color;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    });

    // Draw Enemies (Standard Cyber Mobs)
    enemiesRef.current.forEach((e) => {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle);

      // Mutated visual pulse glow
      if (e.isMutated) {
        ctx.shadowColor = '#22c55e';
        ctx.shadowBlur = 12;

        // Draw spikes sprouting
        if (e.mutationType === 'bio_spikes') {
          ctx.strokeStyle = '#22c55e';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-e.radius, -e.radius);
          ctx.lineTo(-e.radius - 8, -e.radius - 8);
          ctx.moveTo(e.radius, -e.radius);
          ctx.lineTo(e.radius + 8, -e.radius - 8);
          ctx.stroke();
        }
      }

      // Draw Drone shape
      if (e.type === 'drone') {
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = e.isMutated ? '#22c55e' : e.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Glowing scanning wing engines
        ctx.fillStyle = e.isMutated ? '#22c55e' : e.color;
        ctx.fillRect(-e.radius - 4, -2, 3, 4);
        ctx.fillRect(e.radius + 1, -2, 3, 4);

        // Core scanning light
        ctx.beginPath();
        ctx.arc(4, 0, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'soldier') {
        // Humanoid cyber soldier armor helmet
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = e.isMutated ? '#22c55e' : e.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Eye glowing visor line
        ctx.strokeStyle = e.isMutated ? '#22c55e' : e.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(3, -5);
        ctx.lineTo(10, 0);
        ctx.lineTo(3, 5);
        ctx.stroke();
      } else if (e.type === 'brute') {
        // Enormous fortified bio-mech
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = e.isMutated ? '#22c55e' : e.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Heavy shoulder pauldrons
        ctx.fillStyle = '#334155';
        ctx.fillRect(-8, -e.radius - 3, 16, 5);
        ctx.fillRect(-8, e.radius - 2, 16, 5);

        // Cybernetic visual scanner
        ctx.fillStyle = e.isMutated ? '#22c55e' : e.color;
        ctx.fillRect(8, -4, 6, 8);
      } else {
        // Crawler bugs
        ctx.fillStyle = '#1e1b4b';
        ctx.strokeStyle = e.isMutated ? '#22c55e' : e.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        // Hexagonal body
        ctx.moveTo(e.radius, 0);
        ctx.lineTo(0, e.radius * 0.8);
        ctx.lineTo(-e.radius, 0);
        ctx.lineTo(0, -e.radius * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Small moving bug legs
        ctx.strokeStyle = e.isMutated ? '#22c55e' : e.color;
        ctx.lineWidth = 1.5;
        const wiggle = Math.sin(Date.now() * 0.015) * 4;
        ctx.beginPath();
        ctx.moveTo(-5, -e.radius);
        ctx.lineTo(-8, -e.radius - 4 + wiggle);
        ctx.moveTo(5, -e.radius);
        ctx.lineTo(8, -e.radius - 4 - wiggle);
        ctx.stroke();
      }

      // Draw local cyber protective plasma shields
      if (e.isMutated && e.mutationType === 'plasma_shield') {
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.4)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 8, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();

      // Enemy Health status line (Floating overhead)
      const healthPct = e.hp / e.maxHp;
      if (healthPct < 1.0) {
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(e.x - 15, e.y - e.radius - 12, 30, 4);

        ctx.fillStyle = e.isMutated ? '#22c55e' : '#ef4444';
        ctx.fillRect(e.x - 15, e.y - e.radius - 12, 30 * healthPct, 4);
      }
    });

    // Draw Boss Tank Core (Giant mech abomination)
    const boss = bossRef.current;
    if (boss) {
      ctx.save();
      ctx.translate(boss.x, boss.y);

      // Pulsing boss body parts
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = boss.color;
      ctx.lineWidth = 5;

      ctx.beginPath();
      ctx.rect(-boss.width / 2, -boss.height / 2, boss.width, boss.height);
      ctx.fill();
      ctx.stroke();

      // Rotating massive center core laser lens
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Firing laser light charging visual effect
      if (boss.state === 'laser' || boss.state === 'barrage') {
        const chargingScale = 12 + Math.sin(Date.now() * 0.02) * 8;
        ctx.fillStyle = 'rgba(239, 68, 68, 0.6)';
        ctx.beginPath();
        ctx.arc(0, 0, chargingScale, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rotating protective treads/wings
      ctx.fillStyle = '#334155';
      ctx.fillRect(-boss.width / 2 - 12, -40, 12, 80); // Left Tread
      ctx.fillRect(boss.width / 2, -40, 12, 80);  // Right Tread

      ctx.restore();
    }

    // Draw Particles (Flashes, scrap, blood mist)
    particlesRef.current.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    });

    // Draw Cyborg Mercenary Player
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);

    // Dynamic glowing thruster exhausts
    if (keysPressed.current['w'] || keysPressed.current['s'] || keysPressed.current['a'] || keysPressed.current['d']) {
      const exhaustLen = 10 + Math.random() * 12;
      const gradient = ctx.createLinearGradient(-15, 0, -15 - exhaustLen, 0);
      gradient.addColorStop(0, '#06b6d4');
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(-15 - exhaustLen, -4, exhaustLen, 8);
    }

    // Heavy cybernetic metal core body
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#06b6d4'; // cyan energy frame
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Secondary armored plating (Mercenary Vest)
    ctx.fillStyle = '#475569';
    ctx.fillRect(-8, -12, 12, 24);

    // Glowing electronic red/cyan cybernetic eye visor lens
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(6, -4, 3, 0, Math.PI * 2);
    ctx.fill();

    // Render Equipped Weapon Barrel (Points pointing at crosshair cursor)
    const activeW: Weapon = player.weapons[player.activeWeaponId];
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = activeW.color;
    ctx.lineWidth = 1.5;

    // Draw different weapon barrel shapes
    if (player.activeWeaponId === 'shotgun') {
      ctx.fillRect(10, -5, 18, 10); // wide double barrel
    } else if (player.activeWeaponId === 'rocket') {
      ctx.fillRect(8, -6, 22, 12);  // fat rocket tube
    } else if (player.activeWeaponId === 'laser') {
      ctx.fillRect(10, -3, 24, 6);   // long sleek rail barrel
    } else {
      ctx.fillRect(10, -3, 14, 6);   // standard hand cannon barrel
    }

    ctx.restore();

    // Restore full default translation canvas coordinate state
    ctx.restore();

    // C. Scanlines Retro Arcade Shader Filter (Overlay on top of absolute canvas)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
    for (let y = 0; y < canvas.height; y += 4) {
      ctx.fillRect(0, y, canvas.width, 1);
    }
  };

  return (
    <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
      
      {/* 2D HTML5 Canvas Target */}
      <canvas
        ref={canvasRef}
        width={960}
        height={600}
        className="block bg-zinc-950 border border-zinc-700 shadow-2xl max-w-full aspect-video cursor-crosshair"
        id="cyber-game-canvas"
      />

      {/* Screen Warning Flash Alerts Overlay */}
      {screenAlert && (
        <div className="absolute top-[35%] left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none select-none z-30 font-mono text-center">
          <div className="bg-zinc-950 border border-cyan-400 px-6 py-3 shadow-2xl animate-pulse backdrop-blur-md">
            <p className="text-cyan-400 font-black text-xs tracking-widest leading-none uppercase">{screenAlert}</p>
          </div>
        </div>
      )}

      {/* Cybernetic Telemetry HUD */}
      <HUD
        player={hudPlayer}
        gameState={gameState}
        boss={hudBoss}
        enemiesRemaining={enemiesCount}
        levelName={currentLevelConfig.name}
      />
    </div>
  );
}
