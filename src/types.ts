export type WeaponId = 'pistol' | 'shotgun' | 'laser' | 'rocket' | 'lightning';

export interface Weapon {
  id: WeaponId;
  name: string;
  damage: number;
  speed: number;
  fireRate: number; // in ms
  ammoCap: number; // -1 for infinite
  currentAmmo: number;
  energyCost: number; // shield or energy consumption
  color: string;
  icon: string;
  description: string;
}

export type EnemyType = 'drone' | 'soldier' | 'brute' | 'crawler' | 'mutant_parasite';

export type MutationType = 'none' | 'berserk_speed' | 'bio_spikes' | 'plasma_shield' | 'toxin_trail' | 'splitter';

export interface Enemy {
  id: string;
  type: EnemyType;
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  speed: number;
  angle: number;
  color: string;
  isMutated: boolean;
  mutationType: MutationType;
  scoreValue: number;
  creditsValue: number;
  lastShot: number;
  shootCooldown: number;
}

export interface Boss {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  phase: number;
  maxPhase: number;
  shootCooldown: number;
  lastAttackTime: number;
  state: 'idle' | 'charging' | 'barrage' | 'laser' | 'summoning' | 'shielded';
  stateTimer: number;
  color: string;
  summonCooldown: number;
}

export interface Bullet {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  isPlayer: boolean;
  pierces: boolean;
  isRocket: boolean;
  isLightning: boolean;
  angle?: number;
}

export interface DestructibleCell {
  row: number;
  col: number;
  hp: number;
  maxHp: number;
}

export interface Obstacle {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rows: number;
  cols: number;
  cellWidth: number;
  cellHeight: number;
  cells: DestructibleCell[];
  color: string;
  isMetal?: boolean; // metal breaks slower
}

export type PowerUpType = 'heal' | 'shield' | 'damage_boost' | 'overcharge' | 'credits' | 'emp';

export interface PowerUp {
  id: string;
  x: number;
  y: number;
  type: PowerUpType;
  radius: number;
  pulseTimer: number;
}

export type ParticleType = 'spark' | 'smoke' | 'debris' | 'blood' | 'shield_pop' | 'laser_beam' | 'green_toxin' | 'lightning_arc';

export interface Particle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  decay: number;
  type: ParticleType;
  growth?: number;
  angle?: number;
}

export type UpgradeId = 'max_hp' | 'max_shield' | 'nanite_repair' | 'speed_mod' | 'damage_mod' | 'weapon_cooling' | 'dash_thruster';

export interface Upgrade {
  id: UpgradeId;
  name: string;
  desc: string;
  cost: number;
  level: number;
  maxLevel: number;
  valuePerLevel: number;
}

export interface Player {
  x: number;
  y: number;
  radius: number;
  angle: number;
  speed: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  dashCooldown: number;
  lastDashTime: number;
  credits: number;
  score: number;
  activeWeaponId: WeaponId;
  weapons: Record<WeaponId, Weapon>;
  upgrades: Record<UpgradeId, number>;
}

export interface LevelConfig {
  id: number;
  name: string;
  targetScore: number;
  themeColor: string;
  backgroundColor: string;
  bossName: string;
  spawnRate: number; // enemy spawn delay in ms
  maxEnemies: number;
  obstacleCount: number;
}

export interface GameState {
  screen: 'menu' | 'intro' | 'playing' | 'upgrades' | 'gameover' | 'victory';
  currentLevel: number;
  levelActive: boolean;
  bossActive: boolean;
  score: number;
  credits: number;
  timeElapsed: number;
  activePowerups: {
    damage_boost: number; // remaining ms
    overcharge: number;  // remaining ms
  };
}
