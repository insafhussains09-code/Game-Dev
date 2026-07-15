import React, { useState, useRef } from 'react';
import { Player, GameState, Weapon, WeaponId, UpgradeId } from './types';
import MainMenu from './components/MainMenu';
import GameCanvas from './components/GameCanvas';
import UpgradeScreen from './components/UpgradeScreen';
import { Award, Shield, Zap, Skull, RotateCcw, AlertCircle, Play } from 'lucide-react';
import { sound } from './utils/sound';

export default function App() {
  const [gameState, setGameState] = useState<GameState>({
    screen: 'menu',
    currentLevel: 1,
    levelActive: false,
    bossActive: false,
    score: 0,
    credits: 0,
    timeElapsed: 0,
    activePowerups: {
      damage_boost: 0,
      overcharge: 0,
    },
  });

  // Keep player state in a ref for fast-frequency physics updates inside canvas loops
  const playerRef = useRef<Player>({
    x: 0,
    y: 0,
    radius: 16,
    angle: 0,
    speed: 3.2,
    hp: 100,
    maxHp: 100,
    shield: 80,
    maxShield: 80,
    dashCooldown: 0,
    lastDashTime: 0,
    credits: 0,
    score: 0,
    activeWeaponId: 'pistol',
    weapons: {} as Record<WeaponId, Weapon>,
    upgrades: {
      max_hp: 0,
      max_shield: 0,
      nanite_repair: 0,
      speed_mod: 0,
      damage_mod: 0,
      weapon_cooling: 0,
      dash_thruster: 0,
    },
  });

  // Initialize player class attributes
  const initPlayerStats = (characterClass: string, startingWeaponId: string) => {
    let hp = 100;
    let shield = 80;
    let speed = 3.2;

    if (characterClass === 'vanguard') {
      hp = 120;
      shield = 80;
      speed = 3.2;
    } else if (characterClass === 'spectre') {
      hp = 80;
      shield = 80;
      speed = 4.2;
    } else if (characterClass === 'aegis') {
      hp = 100;
      shield = 140;
      speed = 2.8;
    }

    // Weapons catalog configuration
    const weapons: Record<WeaponId, Weapon> = {
      pistol: {
        id: 'pistol',
        name: 'Vulcan Heavy Pistol',
        damage: 18,
        speed: 13,
        fireRate: 260,
        ammoCap: -1, // infinite core
        currentAmmo: -1,
        energyCost: 0,
        color: '#10b981',
        icon: 'gun',
        description: 'Infinite ammo. Semi-automatic laser slugs.',
      },
      shotgun: {
        id: 'shotgun',
        name: 'Jackhammer Plasma Shotgun',
        damage: 12, // per projectile (5 projectiles)
        speed: 10,
        fireRate: 650,
        ammoCap: 45,
        currentAmmo: startingWeaponId === 'shotgun' ? 30 : 15,
        energyCost: 0,
        color: '#f97316',
        icon: 'shield',
        description: 'High-spread plasma cloud. Devastating close-range.',
      },
      laser: {
        id: 'laser',
        name: 'Rail-Beam Cyan Laser',
        damage: 4,
        speed: 24,
        fireRate: 60,
        ammoCap: 180,
        currentAmmo: 60,
        energyCost: 0.1,
        color: '#06b6d4',
        icon: 'zap',
        description: 'Rapid continuous heat beam. Pierces all structures.',
      },
      rocket: {
        id: 'rocket',
        name: 'Micro-Rocket Barrage',
        damage: 120,
        speed: 7,
        fireRate: 1100,
        ammoCap: 12,
        currentAmmo: 4,
        energyCost: 0,
        color: '#ef4444',
        icon: 'flame',
        description: 'Heavy explosive missile. Blows concrete blocks to bits.',
      },
      lightning: {
        id: 'lightning',
        name: 'V-Volt Lightning Arc',
        damage: 26,
        speed: 14,
        fireRate: 400,
        ammoCap: 35,
        currentAmmo: 10,
        energyCost: 0.2,
        color: '#a855f7',
        icon: 'bolt',
        description: 'Unleashes electrical bolts that chain between close mutants.',
      },
    };

    playerRef.current = {
      x: 0,
      y: 0,
      radius: 16,
      angle: 0,
      speed,
      hp,
      maxHp: hp,
      shield,
      maxShield: shield,
      dashCooldown: 0,
      lastDashTime: 0,
      credits: 0,
      score: 0,
      activeWeaponId: startingWeaponId as WeaponId,
      weapons,
      upgrades: {
        max_hp: 0,
        max_shield: 0,
        nanite_repair: 0,
        speed_mod: 0,
        damage_mod: 0,
        weapon_cooling: 0,
        dash_thruster: 0,
      },
    };
  };

  const handleStartGame = (characterClass: string, startingWeaponId: string) => {
    initPlayerStats(characterClass, startingWeaponId);
    setGameState({
      screen: 'playing',
      currentLevel: 1,
      levelActive: true,
      bossActive: false,
      score: 0,
      credits: 0,
      timeElapsed: 0,
      activePowerups: {
        damage_boost: 0,
        overcharge: 0,
      },
    });
  };

  // Spend credit and apply mechanical upgrades
  const handleUpgradePurchase = (upgradeId: UpgradeId, cost: number) => {
    const player = playerRef.current;
    if (player.credits >= cost) {
      player.credits -= cost;
      player.upgrades[upgradeId] = (player.upgrades[upgradeId] || 0) + 1;

      // Apply upgrades values immediately to player stats bounds
      if (upgradeId === 'max_hp') {
        player.maxHp += 20;
        player.hp = Math.min(player.maxHp, player.hp + 20);
      } else if (upgradeId === 'max_shield') {
        player.maxShield += 25;
        player.shield = Math.min(player.maxShield, player.shield + 25);
      }

      setGameState((prev) => ({
        ...prev,
        credits: player.credits,
      }));
    }
  };

  const handleLevelComplete = () => {
    sound.stopMusic();
    sound.playLevelUp();

    if (gameState.currentLevel >= 3) {
      // Conquered Sector 3 (Final Level Victory!)
      setGameState((prev) => ({
        ...prev,
        screen: 'victory',
      }));
    } else {
      // Go to Upgrade shop before next sector
      setGameState((prev) => ({
        ...prev,
        screen: 'upgrades',
      }));
    }
  };

  const handleNextLevel = () => {
    sound.playPowerup();
    
    // Play Background theme
    if (!sound.getMutedState()) {
      sound.startMusic();
    }

    setGameState((prev) => ({
      ...prev,
      screen: 'playing',
      currentLevel: prev.currentLevel + 1,
      levelActive: true,
      bossActive: false,
    }));
  };

  const handleGameOverTrigger = () => {
    sound.stopMusic();
    setGameState((prev) => ({
      ...prev,
      screen: 'gameover',
    }));
  };

  const handleRestart = () => {
    sound.playPowerup();
    setGameState({
      screen: 'menu',
      currentLevel: 1,
      levelActive: false,
      bossActive: false,
      score: 0,
      credits: 0,
      timeElapsed: 0,
      activePowerups: {
        damage_boost: 0,
        overcharge: 0,
      },
    });
  };

  return (
    <div className="w-full h-screen bg-zinc-950 text-zinc-300 font-mono overflow-hidden relative border-8 border-zinc-800 select-none">
      {/* Dystopian Background Layer */}
      <div className="absolute inset-0 opacity-20 pointer-events-none z-0">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_50%,#334155_0%,transparent_70%)]"></div>
        <div className="absolute top-1/4 left-1/3 w-1 bg-cyan-500 h-96 shadow-[0_0_15px_rgba(6,182,212,0.5)]"></div>
        <div className="absolute top-1/2 left-2/3 w-1 bg-red-500 h-64 shadow-[0_0_15px_rgba(239,68,68,0.5)]"></div>
      </div>

      {/* Corner Accents */}
      <div className="absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2 border-zinc-500 z-10 pointer-events-none"></div>
      <div className="absolute top-0 right-0 w-8 h-8 border-t-2 border-r-2 border-zinc-500 z-10 pointer-events-none"></div>
      <div className="absolute bottom-0 left-0 w-8 h-8 border-b-2 border-l-2 border-zinc-500 z-10 pointer-events-none"></div>
      <div className="absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 border-zinc-500 z-10 pointer-events-none"></div>

      <div className="relative z-10 w-full h-full flex flex-col">
        {/* 1. Main Starting Menu */}
        {gameState.screen === 'menu' && (
          <MainMenu onStartGame={handleStartGame} />
        )}

        {/* 2. Active Game Arena Viewport */}
        {gameState.screen === 'playing' && (
          <GameCanvas
            characterClass="vanguard"
            startingWeaponId={playerRef.current.activeWeaponId}
            playerRef={playerRef}
            gameState={gameState}
            setGameState={setGameState}
            onLevelComplete={handleLevelComplete}
            onGameOver={handleGameOverTrigger}
          />
        )}

        {/* 3. Cybernetic Enhancement Armory shop */}
        {gameState.screen === 'upgrades' && (
          <UpgradeScreen
            player={playerRef.current}
            onUpgrade={handleUpgradePurchase}
            onNextLevel={handleNextLevel}
            level={gameState.currentLevel}
          />
        )}

        {/* 4. GameOver Screen */}
        {gameState.screen === 'gameover' && (
          <div className="relative w-full h-full flex flex-col items-center justify-center p-4">
            <div 
              className="absolute inset-0 opacity-5 pointer-events-none"
              style={{
                backgroundImage: `
                  linear-gradient(to right, #ef4444 1px, transparent 1px),
                  linear-gradient(to bottom, #ef4444 1px, transparent 1px)
                `,
                backgroundSize: '40px 40px',
              }}
            />
            <div className="z-10 w-full max-w-md bg-zinc-900/90 border border-zinc-700 p-6 text-center shadow-[0_0_30px_rgba(239,68,68,0.15)] relative">
              <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-red-500"></div>
              <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-red-500"></div>
              <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-red-500"></div>
              <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-red-500"></div>

              <div className="inline-flex p-3 bg-red-950/40 border border-red-500/50 text-red-500 mb-4 animate-pulse">
                <Skull size={32} />
              </div>

              <h1 className="text-3xl font-black text-red-500 tracking-tighter uppercase mb-2">
                SHELL DESTROYED
              </h1>
              <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mb-6">
                Critical Integrity Breach // Sector {gameState.currentLevel} Infiltration Failed
              </p>

              <div className="bg-zinc-950/90 border border-zinc-800 p-4 space-y-3 text-xs mb-6 text-left">
                <div className="flex justify-between border-b border-zinc-900 pb-1.5">
                  <span className="text-zinc-500">COMBAT RATING:</span>
                  <span className="text-zinc-100 font-bold">{gameState.score} PTS</span>
                </div>
                <div className="flex justify-between border-b border-zinc-900 pb-1.5">
                  <span className="text-zinc-500">CREDITS ACQUIRED:</span>
                  <span className="text-cyan-400 font-bold">C$ {playerRef.current.credits}</span>
                </div>
                <div className="flex justify-between border-b border-zinc-900 pb-1.5">
                  <span className="text-zinc-500">ELAPSED INFILTRATION:</span>
                  <span className="text-zinc-100 font-bold">{Math.floor(gameState.timeElapsed / 1000)} Seconds</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">CYBERNETIC IMPLANTS:</span>
                  <span className="text-purple-400 font-bold">
                    {(Object.values(playerRef.current.upgrades) as number[]).reduce((a, b) => a + b, 0)} Active
                  </span>
                </div>
              </div>

              <button
                onClick={handleRestart}
                className="w-full py-3.5 bg-zinc-950 border border-red-500 text-red-500 hover:bg-red-500 hover:text-zinc-950 font-bold uppercase text-xs tracking-wider transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_15px_rgba(239,68,68,0.1)]"
              >
                <RotateCcw size={14} />
                <span>REDEPLOY MERCENARY</span>
              </button>
            </div>
          </div>
        )}

        {/* 5. Complete Final Game Victory Screen */}
        {gameState.screen === 'victory' && (
          <div className="relative w-full h-full flex flex-col items-center justify-center p-4">
            <div 
              className="absolute inset-0 opacity-10 pointer-events-none"
              style={{
                backgroundImage: `
                  linear-gradient(to right, #22d3ee 1px, transparent 1px),
                  linear-gradient(to bottom, #22d3ee 1px, transparent 1px)
                `,
                backgroundSize: '40px 40px',
              }}
            />
            <div className="z-10 w-full max-w-lg bg-zinc-900/90 border border-zinc-700 p-8 text-center shadow-[0_0_30px_rgba(34,211,238,0.15)] relative">
              <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-cyan-400"></div>
              <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-cyan-400"></div>
              <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-cyan-400"></div>
              <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-cyan-400"></div>

              <div className="inline-flex p-3 bg-cyan-950/40 border border-cyan-500/50 text-cyan-400 mb-4 animate-bounce">
                <Award size={40} />
              </div>

              <h1 className="text-4xl font-black text-cyan-400 tracking-tighter uppercase mb-1">
                MISSION CONQUERED
              </h1>
              <p className="text-[10px] text-cyan-400 font-bold uppercase tracking-widest mb-6">
                Sector Cores Purified // Dystopia Restored
              </p>

              <p className="text-xs text-zinc-400 leading-relaxed mb-6">
                Congratulations, Cybernetic Mercenary. You have successfully navigated the ruins of Sector-9 Slums, scaled the fortified heights of Asimov Tech Tower, and purged the final V0ID Core Singularity. Your cybernetic frame has achieved peak synchronization.
              </p>

              <div className="bg-zinc-950/90 border border-zinc-800 p-4 space-y-3 text-xs mb-6 text-left">
                <div className="flex justify-between border-b border-zinc-900 pb-1.5">
                  <span className="text-zinc-500">FINAL ULTIMATE SCORE:</span>
                  <span className="text-cyan-400 font-bold">{gameState.score} PTS</span>
                </div>
                <div className="flex justify-between border-b border-zinc-900 pb-1.5">
                  <span className="text-zinc-500">CREDITS CONSOLIDATED:</span>
                  <span className="text-amber-400 font-bold">C$ {playerRef.current.credits}</span>
                </div>
                <div className="flex justify-between border-b border-zinc-900 pb-1.5">
                  <span className="text-zinc-500">TOTAL COMBAT TIMINGS:</span>
                  <span className="text-zinc-100 font-bold">{Math.floor(gameState.timeElapsed / 1000)} Seconds</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">PEAK UPGRADE MODULES:</span>
                  <span className="text-purple-400 font-bold">
                    {(Object.values(playerRef.current.upgrades) as number[]).reduce((a, b) => a + b, 0)} Installed
                  </span>
                </div>
              </div>

              <button
                onClick={handleRestart}
                className="w-full py-3.5 bg-zinc-950 border border-cyan-500 text-cyan-400 hover:bg-cyan-500 hover:text-zinc-950 font-bold uppercase text-xs tracking-wider transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_15px_rgba(34,211,238,0.1)]"
              >
                <RotateCcw size={14} />
                <span>RETURN TO COMMAND HQ</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
