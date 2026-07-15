import React from 'react';
import { Shield, Heart, Zap, Crosshair, Award, AlertTriangle, Coins, RefreshCw } from 'lucide-react';
import { Player, Weapon, GameState, Boss } from '../types';

interface HUDProps {
  player: Player;
  gameState: GameState;
  boss: Boss | null;
  enemiesRemaining: number;
  levelName: string;
}

export default function HUD({ player, gameState, boss, enemiesRemaining, levelName }: HUDProps) {
  const activeWeapon: Weapon = player.weapons[player.activeWeaponId];
  const hpPercent = Math.max(0, (player.hp / player.maxHp) * 100);
  const shieldPercent = Math.max(0, (player.shield / player.maxShield) * 100);

  // Powerups active states
  const damageBoostSec = Math.ceil(gameState.activePowerups.damage_boost / 1000);
  const overchargeSec = Math.ceil(gameState.activePowerups.overcharge / 1000);

  return (
    <div className="absolute inset-0 pointer-events-none select-none font-mono flex flex-col justify-between p-4 z-20">
      
      {/* Top Bar: Level, Score, Credits, Powerup timers */}
      <div className="flex justify-between items-start w-full">
        {/* Level & Enemy Telemetry */}
        <div className="bg-zinc-950 border border-zinc-700 rounded-none px-3 py-2 text-xs flex flex-col gap-1 shadow-lg">
          <div className="flex items-center gap-1.5 text-cyan-400 font-bold">
            <span className="h-2 w-2 bg-cyan-400 animate-pulse" />
            <span className="uppercase tracking-wider">SECTOR 0{gameState.currentLevel}: {levelName}</span>
          </div>
          <div className="text-[10px] text-zinc-500 flex gap-4">
            <div>MUTANTS: <span className="text-zinc-200 font-bold">{enemiesRemaining}</span></div>
            <div>TIME_ELAPSED: <span className="text-zinc-200 font-bold">{Math.floor(gameState.timeElapsed / 1000)}s</span></div>
          </div>
        </div>

        {/* Dynamic Powerup Status Bars */}
        <div className="flex flex-col gap-2 items-center">
          {damageBoostSec > 0 && (
            <div className="bg-red-950 border border-red-500 px-3 py-1.5 text-[10px] font-bold text-red-400 flex items-center gap-2 shadow-[0_0_12px_rgba(239,68,68,0.2)] animate-pulse">
              <Zap size={12} className="text-red-400" />
              <span>DAMAGE_OVERCLOCK_ACTIVE (x2.0 // {damageBoostSec}s)</span>
            </div>
          )}
          {overchargeSec > 0 && (
            <div className="bg-amber-950 border border-amber-500 px-3 py-1.5 text-[10px] font-bold text-amber-400 flex items-center gap-2 shadow-[0_0_12px_rgba(245,158,11,0.2)] animate-pulse">
              <RefreshCw size={12} className="text-amber-400 animate-spin" style={{ animationDuration: '3s' }} />
              <span>RAPID_DISCHARGE_ACTIVE (x2.5 // {overchargeSec}s)</span>
            </div>
          )}
        </div>

        {/* Score & Credits Kiosk */}
        <div className="bg-zinc-950 border border-zinc-700 rounded-none px-3 py-2 text-right shadow-lg flex items-center gap-4">
          <div>
            <p className="text-[9px] text-zinc-500 leading-none uppercase">TACTICAL_SCORE</p>
            <p className="text-sm font-black text-zinc-100 mt-1 leading-none flex items-center justify-end gap-1.5">
              <Award size={14} className="text-cyan-400" />
              {gameState.score}
            </p>
          </div>
          <div className="border-l border-zinc-800 h-6" />
          <div>
            <p className="text-[9px] text-zinc-500 leading-none uppercase">CREDITS</p>
            <p className="text-sm font-black text-cyan-400 mt-1 leading-none flex items-center justify-end gap-1.5">
              <Coins size={14} className="text-cyan-400" />
              C$ {player.credits}
            </p>
          </div>
        </div>
      </div>

      {/* Middle Alerts (Warnings) */}
      <div className="self-center flex flex-col gap-2 items-center">
        {player.hp <= player.maxHp * 0.25 && (
          <div className="bg-red-950 border-2 border-red-500 px-4 py-2 text-red-500 text-xs font-black tracking-widest flex items-center gap-2 animate-bounce shadow-[0_0_20px_rgba(239,68,68,0.3)]">
            <AlertTriangle className="animate-pulse" size={16} />
            <span>CRITICAL IMPLANT ERROR // INTEGRITY LOW</span>
          </div>
        )}

        {boss && (
          <div className="bg-amber-950 border border-amber-500 px-3 py-1 text-amber-400 text-[10px] font-bold tracking-widest uppercase animate-pulse">
            ⚠️ MUTIPLE THREAT SIGNATURES DETECTED: BOSS ACTIVE ⚠️
          </div>
        )}
      </div>

      {/* Bottom Bar: Health, Shields, Boss Health, Weapons */}
      <div className="flex flex-col gap-3 w-full">
        
        {/* Boss Health Bar Overlay (appears when boss active) */}
        {boss && (
          <div className="w-full max-w-xl mx-auto bg-zinc-950 border border-zinc-700 p-2.5 shadow-xl flex flex-col gap-1 animate-fadeIn">
            <div className="flex justify-between text-[10px] font-bold">
              <span className="text-red-400 tracking-wide">BOSS SIGNATURE: {boss.name.toUpperCase()}</span>
              <span className="text-red-400">PHASE {boss.phase}/{boss.maxPhase}</span>
            </div>
            {/* Health segment */}
            <div className="w-full bg-zinc-900 h-3 rounded-none overflow-hidden border border-zinc-800 flex">
              <div 
                className="bg-red-500 h-full transition-all duration-100"
                style={{ width: `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%` }}
              />
              {boss.shield > 0 && (
                <div 
                  className="bg-cyan-500 h-full transition-all duration-100 border-l border-zinc-950"
                  style={{ width: `${Math.max(0, (boss.shield / boss.maxShield) * 100)}%` }}
                />
              )}
            </div>
            <div className="flex justify-between text-[8px] text-zinc-500 font-mono">
              <span>INTEGRITY: {Math.ceil(boss.hp)}/{boss.maxHp} HP</span>
              {boss.shield > 0 && <span>SHIELD GENERATOR: {Math.ceil(boss.shield)}/{boss.maxShield} SP</span>}
            </div>
          </div>
        )}

        {/* Player Stats Panel & Weapon Tray */}
        <div className="flex flex-col md:flex-row justify-between items-end gap-4 w-full">
          
          {/* Cybernetic Health/Shield Telemetry */}
          <div className="w-full md:w-80 bg-zinc-950 border border-zinc-700 p-3 shadow-lg flex flex-col gap-2.5">
            {/* Core Health Bar */}
            <div className="flex flex-col gap-1">
              <div className="flex justify-between text-[10px] font-bold">
                <span className="text-cyan-400 flex items-center gap-1">
                  <Heart size={12} fill="currentColor" className="text-cyan-400" />
                  MERCENARY SHELL INTEGRITY
                </span>
                <span className="text-cyan-400">{Math.ceil(player.hp)} / {player.maxHp} HP</span>
              </div>
              <div className="w-full bg-zinc-900 h-2.5 rounded-none overflow-hidden border border-zinc-800">
                <div 
                  className="bg-cyan-400 h-full transition-all duration-150"
                  style={{ width: `${hpPercent}%` }}
                />
              </div>
            </div>

            {/* Plasma Shields Bar */}
            <div className="flex flex-col gap-1">
              <div className="flex justify-between text-[10px] font-bold">
                <span className="text-orange-400 flex items-center gap-1">
                  <Shield size={12} fill="currentColor" className="text-orange-400" />
                  PLASMA DEPLOYMENT DEFENSE
                </span>
                <span className="text-orange-400">{Math.ceil(player.shield)} / {player.maxShield} SP</span>
              </div>
              <div className="w-full bg-zinc-900 h-2.5 rounded-none overflow-hidden border border-zinc-800">
                <div 
                  className="bg-orange-400 h-full transition-all duration-150"
                  style={{ width: `${shieldPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Weapon / Ammo Selection HUD Tray */}
          <div className="bg-zinc-950 border border-zinc-700 p-3 shadow-lg flex items-center gap-4">
            <div className="text-right">
              <p className="text-[8px] text-zinc-500 uppercase leading-none font-mono">Equipped Weapon</p>
              <h3 className="text-sm font-black text-white mt-1 uppercase font-mono tracking-tight flex items-center gap-1.5 justify-end">
                <Crosshair size={14} className="text-cyan-400 animate-spin" style={{ animationDuration: '8s' }} />
                {activeWeapon.name}
              </h3>
              <p className="text-[9px] text-zinc-400 mt-0.5">{activeWeapon.description}</p>
            </div>

            <div className="border-l border-zinc-800 h-8" />

            {/* Ammo Display */}
            <div className="flex flex-col items-center justify-center bg-zinc-900 border border-zinc-700 px-4 py-1">
              <p className="text-[8px] text-cyan-400 font-bold uppercase leading-none">Ammunition</p>
              <p className="text-lg font-black text-cyan-400 tracking-wider font-mono mt-0.5">
                {activeWeapon.ammoCap === -1 ? (
                  <span className="text-xs">INFINITE_CORE</span>
                ) : (
                  <span>
                    {activeWeapon.currentAmmo}
                    <span className="text-xs text-cyan-400/40">/{activeWeapon.ammoCap}</span>
                  </span>
                )}
              </p>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

