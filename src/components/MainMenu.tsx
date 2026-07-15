import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Shield, Zap, Flame, User, Play, Music, VolumeX, Keyboard } from 'lucide-react';
import { sound } from '../utils/sound';

interface MainMenuProps {
  onStartGame: (characterClass: string, startingWeaponId: string) => void;
}

export default function MainMenu({ onStartGame }: MainMenuProps) {
  const [selectedClass, setSelectedClass] = useState('vanguard');
  const [selectedWeapon, setSelectedWeapon] = useState('pistol');
  const [muted, setMuted] = useState(sound.getMutedState());
  const [showControls, setShowControls] = useState(false);

  const classes = [
    {
      id: 'vanguard',
      name: 'Vanguard-X9',
      role: 'Heavy Soldier',
      hp: 120,
      shield: 80,
      speed: 3.2,
      perk: '+20% Max Health. Reliable frontline fighter.',
      color: 'border-red-500/50 text-red-400 bg-red-950/10',
      glowColor: 'shadow-red-500/20',
      icon: Shield,
    },
    {
      id: 'spectre',
      name: 'Spectre-06',
      role: 'Infiltration Assassin',
      hp: 80,
      shield: 80,
      speed: 4.2,
      perk: '+30% Move Speed. Extreme agility.',
      color: 'border-cyan-500/50 text-cyan-400 bg-cyan-950/10',
      glowColor: 'shadow-cyan-500/20',
      icon: Zap,
    },
    {
      id: 'aegis',
      name: 'Aegis-55',
      role: 'Elite Guardian',
      hp: 100,
      shield: 140,
      speed: 2.8,
      perk: '+75% Plasma Shield. Perfect defensive tech.',
      color: 'border-amber-500/50 text-amber-400 bg-amber-950/10',
      glowColor: 'shadow-amber-500/20',
      icon: Flame,
    },
  ];

  const starterWeapons = [
    {
      id: 'pistol',
      name: 'Pistol: Vulcan Light',
      desc: 'Infinite Ammo. Semi-automatic heavy caliber. High precision.',
      color: 'text-emerald-400',
    },
    {
      id: 'shotgun',
      name: 'Shotgun: Jackhammer',
      desc: 'High close-range spread. Consumes moderate ammo. Lethal blast.',
      color: 'text-orange-400',
    },
  ];

  const handleToggleMute = () => {
    const isMuted = sound.toggleMute();
    setMuted(isMuted);
  };

  const handleStart = () => {
    // Resume audio context and play a sound trigger
    sound.playPowerup();
    if (!muted) {
      sound.stopMusic();
      sound.startMusic();
    }
    onStartGame(selectedClass, selectedWeapon);
  };

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center font-mono overflow-hidden p-4 select-none">
      {/* Neo-Grid Background */}
      <div 
        className="absolute inset-0 opacity-10 pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(to right, #06b6d4 1px, transparent 1px),
            linear-gradient(to bottom, #06b6d4 1px, transparent 1px)
          `,
          backgroundSize: '40px 40px',
        }}
      />
      
      {/* Cybernetic HUD Corner Accents */}
      <div className="absolute top-4 left-4 text-[10px] text-cyan-500/40 font-mono tracking-widest hidden md:block">
        SYS_STATUS: READY // PRE_FLIGHT_LOAD: OK
      </div>
      <div className="absolute top-4 right-4 text-[10px] text-cyan-500/40 font-mono tracking-widest hidden md:block">
        SECTOR_9 // PROTOCOL_MER_CYBORG
      </div>
 
      <div className="z-10 w-full max-w-4xl bg-zinc-900/95 border border-zinc-700 p-6 shadow-2xl flex flex-col md:flex-row gap-8 relative">
        {/* Absolute Glowing Lines */}
        <div className="absolute top-0 left-10 right-10 h-[1px] bg-gradient-to-r from-transparent via-cyan-500/50 to-transparent" />
        <div className="absolute bottom-0 left-10 right-10 h-[1px] bg-gradient-to-r from-transparent via-cyan-500/50 to-transparent" />

        {/* Outer Corner accents for main box */}
        <div className="absolute top-0 left-0 w-3 h-3 border-t border-l border-zinc-500"></div>
        <div className="absolute top-0 right-0 w-3 h-3 border-t border-r border-zinc-500"></div>
        <div className="absolute bottom-0 left-0 w-3 h-3 border-b border-l border-zinc-500"></div>
        <div className="absolute bottom-0 right-0 w-3 h-3 border-b border-r border-zinc-500"></div>
 
        {/* Left column: Titles & Class Selector */}
        <div className="flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="h-2 w-2 bg-cyan-500 animate-pulse" />
              <p className="text-[10px] text-cyan-400 font-mono uppercase tracking-widest">Dystopian Cybernetic Mercenary</p>
            </div>
            
            <h1 className="text-4xl md:text-5xl font-black text-white tracking-tighter uppercase relative leading-tight">
              NEON
              <br />
              <span className="text-cyan-400">RETRIBUTION</span>
            </h1>
            
            <p className="text-xs text-zinc-400 mt-3 font-mono leading-relaxed border-l-2 border-cyan-500/40 pl-3">
              Year 2088. Sector-9 Slums. You are a cybernetically enhanced mercenary hired to sweep through fully destructible blocks of corrupted drones and hostile biomechanical mutants. Reach the boss of each core to claim retribution.
            </p>
          </div>
 
          {/* Mercenary Implants & Class Select */}
          <div className="mt-6">
            <h3 className="text-xs text-zinc-400 uppercase font-mono tracking-wider mb-2 flex items-center gap-1.5">
              <User size={14} className="text-cyan-400" />
              Select Cybernetic Implant Frame
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {classes.map((c) => {
                const Icon = c.icon;
                const isSelected = selectedClass === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedClass(c.id)}
                    className={`flex flex-col items-center justify-center p-3 rounded-none border text-center transition-all cursor-pointer ${
                      isSelected
                        ? `border-cyan-400 bg-cyan-950/20 shadow-[0_0_12px_rgba(6,182,212,0.15)] text-cyan-400`
                        : 'border-zinc-800 bg-zinc-950/40 text-zinc-500 hover:border-zinc-700 hover:bg-zinc-800/30'
                    }`}
                  >
                    <Icon size={20} className={isSelected ? 'text-cyan-400' : 'text-zinc-600'} />
                    <span className={`text-xs font-bold mt-1 font-mono ${isSelected ? 'text-zinc-100' : 'text-zinc-400'}`}>{c.name.split('-')[0]}</span>
                    <span className="text-[9px] text-zinc-500 mt-0.5">{c.role}</span>
                  </button>
                );
              })}
            </div>
 
            {/* Perk Summary */}
            {classes.map((c) => {
              if (c.id !== selectedClass) return null;
              return (
                <motion.div
                  key={c.id}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`mt-3 p-3 rounded-none border text-xs font-mono leading-normal bg-zinc-950 border-zinc-800`}
                >
                  <p className="font-bold uppercase text-[10px] tracking-wide mb-1.5 text-zinc-400">IMPLANT RATINGS:</p>
                  <div className="grid grid-cols-3 gap-1 mb-2 text-[10px]">
                    <div>HEALTH: <span className="text-cyan-400 font-bold">{c.hp} HP</span></div>
                    <div>SHIELD: <span className="text-orange-400 font-bold">{c.shield} SP</span></div>
                    <div>SPEED: <span className="text-purple-400 font-bold">{c.speed} KT</span></div>
                  </div>
                  <p className="text-zinc-300">{c.perk}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
 
        {/* Right column: Weapon Selector & Action Controls */}
        <div className="flex-1 flex flex-col justify-between border-t md:border-t-0 md:border-l border-zinc-800 pt-6 md:pt-0 md:pl-8">
          {/* Starting weapon */}
          <div>
            <h3 className="text-xs text-zinc-400 uppercase font-mono tracking-wider mb-2 flex items-center gap-1.5">
              <Flame size={14} className="text-orange-400" />
              Equip Primary Tactical Weapon
            </h3>
            <div className="flex flex-col gap-2">
              {starterWeapons.map((w) => {
                const isSelected = selectedWeapon === w.id;
                return (
                  <button
                    key={w.id}
                    onClick={() => setSelectedWeapon(w.id)}
                    className={`flex flex-col p-3 rounded-none border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-cyan-400 bg-cyan-950/15'
                        : 'border-zinc-800 bg-zinc-950/40 hover:border-zinc-700 hover:bg-zinc-800/30'
                    }`}
                  >
                    <div className="flex justify-between items-center w-full">
                      <span className={`text-xs font-bold font-mono ${isSelected ? 'text-cyan-400' : 'text-zinc-400'}`}>{w.name}</span>
                      {isSelected && (
                        <span className="text-[9px] bg-cyan-400/20 text-cyan-400 font-mono uppercase px-1.5 py-0.5 rounded-none border border-cyan-400/30">
                          Equipped
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-zinc-400 mt-1">{w.desc}</span>
                  </button>
                );
              })}
            </div>
 
            <div className="mt-4 p-2.5 rounded-none bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-500 font-mono leading-normal">
              <span className="text-orange-400 font-bold">MUTATION NOTE:</span> Enemies mutate at 50% HP or after time lapses! Arm yourself properly with other weapon drops (Shotguns, Lasers, Lightning, Rockets) found in combat.
            </div>
          </div>
 
          {/* Sound & Controls buttons & Main Start */}
          <div className="mt-6 flex flex-col gap-3">
            <div className="flex gap-2">
              {/* Sound Toggle */}
              <button
                onClick={handleToggleMute}
                className="flex-1 flex items-center justify-center gap-2 p-2.5 rounded-none border border-zinc-700 bg-zinc-950 text-zinc-300 hover:bg-zinc-800 text-xs font-mono transition cursor-pointer"
              >
                {muted ? (
                  <>
                    <VolumeX size={15} className="text-red-400" />
                    <span>MUTED</span>
                  </>
                ) : (
                  <>
                    <Music size={15} className="text-emerald-400" />
                    <span>AUDIO ON</span>
                  </>
                )}
              </button>
 
              {/* Show Controls */}
              <button
                onClick={() => setShowControls(!showControls)}
                className="flex-1 flex items-center justify-center gap-2 p-2.5 rounded-none border border-zinc-700 bg-zinc-950 text-zinc-300 hover:bg-zinc-800 text-xs font-mono transition cursor-pointer"
              >
                <Keyboard size={15} className="text-cyan-400" />
                <span>CONTROLS</span>
              </button>
            </div>
 
            {/* Start Button */}
            <button
              onClick={handleStart}
              className="w-full flex items-center justify-center gap-2 p-4 bg-cyan-500 hover:bg-cyan-400 text-zinc-950 font-black uppercase text-sm font-mono tracking-widest shadow-[0_0_15px_rgba(6,182,212,0.3)] hover:shadow-[0_0_25px_rgba(6,182,212,0.5)] transition-all duration-300 cursor-pointer"
            >
              <Play size={16} fill="currentColor" />
              LAUNCH MISSION INFILTRATION
            </button>
          </div>
        </div>
      </div>
 
      {/* Controls Modal */}
      {showControls && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-700 rounded-none max-w-md w-full p-6 shadow-2xl relative font-mono">
            <h3 className="text-base font-bold text-cyan-400 border-b border-zinc-800 pb-2 mb-4 uppercase flex items-center gap-2">
              <Keyboard size={18} />
              Mercenary Controls Mapping
            </h3>
            <div className="space-y-3 text-xs text-zinc-300 leading-relaxed">
              <div className="flex justify-between border-b border-zinc-800/40 pb-1.5">
                <span className="text-zinc-500">MOVE MERCENARY</span>
                <span className="text-white font-bold">W, A, S, D / ARROWS</span>
              </div>
              <div className="flex justify-between border-b border-zinc-800/40 pb-1.5">
                <span className="text-zinc-500">AIM WEAPON</span>
                <span className="text-white font-bold">MOUSE CURSOR</span>
              </div>
              <div className="flex justify-between border-b border-zinc-800/40 pb-1.5">
                <span className="text-zinc-500">DISCHARGE AMMUNITION</span>
                <span className="text-white font-bold">LEFT CLICK</span>
              </div>
              <div className="flex justify-between border-b border-zinc-800/40 pb-1.5">
                <span className="text-zinc-500">THRUSTER DASH (EVADE)</span>
                <span className="text-white font-bold">SHIFT / SPACEBAR</span>
              </div>
              <div className="flex justify-between border-b border-zinc-800/40 pb-1.5">
                <span className="text-zinc-500">CYCLE WEAPONS</span>
                <span className="text-white font-bold">Q, E / SCROLL / 1 - 5</span>
              </div>
              <div className="flex justify-between border-b border-zinc-800/40 pb-1.5">
                <span className="text-zinc-500">RE-ORIENT ANGLE</span>
                <span className="text-white font-bold">AUTOMATIC</span>
              </div>
            </div>
 
            <p className="text-[10px] text-cyan-400/60 mt-4 leading-normal">
              PRO-TIP: Stand behind concrete pillars to shield yourself from bullets. Be aware that rockets and plasma blasts can erode the concrete block structures entirely!
            </p>
 
            <button
              onClick={() => setShowControls(false)}
              className="mt-5 w-full p-2 bg-zinc-800 border border-zinc-700 text-white hover:bg-zinc-700 text-xs font-bold uppercase transition cursor-pointer"
            >
              Acknowledge & Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

