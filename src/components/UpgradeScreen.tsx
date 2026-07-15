import React from 'react';
import { motion } from 'motion/react';
import { Shield, Heart, Zap, Crosshair, RefreshCw, ChevronRight, Coins } from 'lucide-react';
import { Player, UpgradeId, Upgrade } from '../types';
import { sound } from '../utils/sound';

interface UpgradeScreenProps {
  player: Player;
  onUpgrade: (upgradeId: UpgradeId, cost: number) => void;
  onNextLevel: () => void;
  level: number;
}

export default function UpgradeScreen({ player, onUpgrade, onNextLevel, level }: UpgradeScreenProps) {
  // Generate upgrades state dynamically based on player's current stats and costs
  const upgradesList: { id: UpgradeId; name: string; desc: string; icon: any; max: number; baseCost: number }[] = [
    {
      id: 'max_hp',
      name: 'Reinforced Endoskeleton',
      desc: 'Inject raw nanite titanium plates to permanently increase Max HP by +20.',
      icon: Heart,
      max: 5,
      baseCost: 250,
    },
    {
      id: 'max_shield',
      name: 'Aegis Shield Matrix',
      desc: 'Extend high-density defensive plasma matrix capacity by +25.',
      icon: Shield,
      max: 5,
      baseCost: 250,
    },
    {
      id: 'nanite_repair',
      name: 'Automated Nanite Repair',
      desc: 'Deploy sub-dermal repair bots. Instantly regenerates 1 HP every second per level.',
      icon: RefreshCw,
      max: 3,
      baseCost: 400,
    },
    {
      id: 'speed_mod',
      name: 'Overclocked Thrusters',
      desc: 'Increase standard movement and strafe speed by +10%.',
      icon: Zap,
      max: 4,
      baseCost: 200,
    },
    {
      id: 'damage_mod',
      name: 'Kinetic Amp Modules',
      desc: 'Boost damage multipliers of all standard and heavy weaponry by +15%.',
      icon: Crosshair,
      max: 5,
      baseCost: 300,
    },
    {
      id: 'weapon_cooling',
      name: 'Heat Dissipation Calibrator',
      desc: 'Reduces firing intervals (cooldowns) of all active firearms by -10%.',
      icon: Crosshair,
      max: 5,
      baseCost: 250,
    },
    {
      id: 'dash_thruster',
      name: 'Quantum Dash Drive',
      desc: 'Reduce dash evasion cooldowns by -15%, allowing rapid spatial phasing.',
      icon: Zap,
      max: 4,
      baseCost: 300,
    },
  ];

  const getUpgradeLevel = (id: UpgradeId): number => {
    return player.upgrades[id] || 0;
  };

  const getUpgradeCost = (item: { id: UpgradeId; baseCost: number }): number => {
    const curLvl = getUpgradeLevel(item.id);
    return Math.floor(item.baseCost * Math.pow(1.5, curLvl));
  };

  const handlePurchase = (id: UpgradeId, cost: number) => {
    if (player.credits >= cost) {
      sound.playPowerup();
      onUpgrade(id, cost);
    } else {
      sound.playHurt(); // buzzer sound
    }
  };

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center font-mono overflow-hidden p-4 select-none">
      {/* Background Neon Grid */}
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

      <div className="z-10 w-full max-w-4xl bg-zinc-900/95 border border-zinc-700 p-5 shadow-2xl flex flex-col h-[90vh] relative">
        {/* Outer Corner accents */}
        <div className="absolute top-0 left-0 w-3 h-3 border-t border-l border-zinc-500"></div>
        <div className="absolute top-0 right-0 w-3 h-3 border-t border-r border-zinc-500"></div>
        <div className="absolute bottom-0 left-0 w-3 h-3 border-b border-l border-zinc-500"></div>
        <div className="absolute bottom-0 right-0 w-3 h-3 border-b border-r border-zinc-500"></div>

        {/* Header bar */}
        <div className="flex justify-between items-center border-b border-zinc-800 pb-4 mb-4">
          <div>
            <div className="flex items-center gap-1.5 text-[10px] text-cyan-400 font-mono tracking-widest uppercase">
              <span className="h-2 w-2 bg-cyan-500 animate-ping" />
              Upgrade Kiosk // Sector-9 Armory
            </div>
            <h2 className="text-2xl font-black text-white tracking-tight uppercase">CYBERNETIC LAB</h2>
          </div>

          {/* Credits Display */}
          <div className="flex items-center gap-2 bg-zinc-950 border border-zinc-700 px-4 py-2 font-mono">
            <Coins className="text-cyan-400 animate-pulse" size={18} />
            <div>
              <p className="text-[9px] text-zinc-500 uppercase leading-none">Available Credits</p>
              <p className="text-lg font-black text-cyan-400 leading-none mt-1">C$ {player.credits}</p>
            </div>
          </div>
        </div>

        {/* Content columns */}
        <div className="flex-1 flex flex-col md:flex-row gap-5 overflow-hidden">
          {/* Left panel: Active Loadout Stats */}
          <div className="w-full md:w-1/3 bg-zinc-950/80 border border-zinc-800 p-4 font-mono flex flex-col justify-between">
            <div>
              <p className="text-xs text-cyan-400 font-bold uppercase tracking-wide border-b border-zinc-800 pb-1 mb-3">
                CURRENT SHELL STATE
              </p>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-zinc-500">FRAME MAX INTEGRITY:</span>
                  <span className="text-white font-bold">{player.maxHp} HP</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">SHIELD MATRIX ENERGY:</span>
                  <span className="text-white font-bold">{player.maxShield} SP</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">LOCOMOTIVE SPEED:</span>
                  <span className="text-white font-bold">{(player.speed * 10).toFixed(0)} KT</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">KINETIC AMP GAIN:</span>
                  <span className="text-emerald-400 font-bold">
                    +{(getUpgradeLevel('damage_mod') * 15)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">COOLING CALIBRATION:</span>
                  <span className="text-emerald-400 font-bold">
                    -{(getUpgradeLevel('weapon_cooling') * 10)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">NANITE REPAIR LEVEL:</span>
                  <span className="text-cyan-400 font-bold">
                    {getUpgradeLevel('nanite_repair') > 0 ? `Lvl ${getUpgradeLevel('nanite_repair')}` : 'Inactive'}
                  </span>
                </div>
              </div>

              {/* Ammo summaries */}
              <p className="text-xs text-cyan-400 font-bold uppercase tracking-wide border-b border-zinc-800 pb-1 mt-6 mb-2">
                TACTICAL WEAPON LOADOUT
              </p>
              <div className="space-y-1.5 text-[11px]">
                {Object.values(player.weapons).map((w) => {
                  return (
                    <div key={w.id} className="flex justify-between text-zinc-400">
                      <span>• {w.name}</span>
                      <span className="font-bold text-zinc-200">
                        {w.ammoCap === -1 ? 'INFINITE' : `${w.currentAmmo}/${w.ammoCap}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-3 bg-zinc-900 border border-zinc-800 mt-4 text-[10px] text-zinc-500 leading-normal">
              <span className="text-cyan-400 font-bold">MER-ADVICE:</span> Weapon ammunition is automatically replenished up to 40% of standard capacity when entering a new sector. Install kinetic and heat implants to boost firearms dynamically.
            </div>
          </div>

          {/* Right panel: Purchaseable upgrades scrolling */}
          <div className="flex-1 overflow-y-auto pr-1 space-y-2 max-h-[45vh] md:max-h-none border border-zinc-800 p-2 bg-zinc-950/40">
            {upgradesList.map((item) => {
              const curLvl = getUpgradeLevel(item.id);
              const isMax = curLvl >= item.max;
              const cost = getUpgradeCost(item);
              const canAfford = player.credits >= cost;
              const Icon = item.icon;

              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-4 p-3 rounded-none border transition-all ${
                    isMax 
                      ? 'border-zinc-800 opacity-60 bg-zinc-950/40' 
                      : canAfford 
                        ? 'border-zinc-700 bg-zinc-900/90 hover:border-cyan-500/50 hover:bg-zinc-900/100' 
                        : 'border-zinc-800 bg-zinc-950/50'
                  }`}
                >
                  <div className={`p-2.5 bg-zinc-950 ${isMax ? 'text-zinc-600' : 'text-cyan-400'}`}>
                    <Icon size={18} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold text-white uppercase tracking-tight truncate">{item.name}</h4>
                      <span className="text-[9px] font-mono bg-cyan-950/40 text-cyan-400 border border-cyan-500/20 px-1.5 py-0.5">
                        Lvl {curLvl}/{item.max}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-1 leading-normal">
                      {item.desc}
                    </p>
                  </div>

                  {/* Purchase button */}
                  <div className="flex flex-col items-end shrink-0">
                    {isMax ? (
                      <span className="text-[10px] font-mono text-zinc-600 uppercase px-2 py-1 bg-zinc-950 border border-zinc-800">
                        MAXED OUT
                      </span>
                    ) : (
                      <button
                        onClick={() => handlePurchase(item.id, cost)}
                        disabled={!canAfford}
                        className={`px-3 py-2 rounded-none font-mono text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                          canAfford
                            ? 'bg-cyan-500 hover:bg-cyan-400 text-zinc-950 shadow-[0_0_10px_rgba(6,182,212,0.3)]'
                            : 'bg-zinc-800 text-zinc-500 border border-zinc-700 cursor-not-allowed'
                        }`}
                      >
                        <span>BUY</span>
                        <span className="font-black">C$ {cost}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action controls footer */}
        <div className="mt-5 pt-4 border-t border-zinc-800 flex justify-between items-center">
          <div className="text-[10px] text-zinc-500 font-mono">
            SECTOR {level} STABILIZED // DEPARTURE TO SECTOR {level + 1} AUTHORIZED
          </div>

          <button
            onClick={onNextLevel}
            className="flex items-center gap-1.5 px-6 py-3 bg-zinc-950 border border-cyan-500 text-cyan-400 hover:bg-cyan-500 hover:text-zinc-950 font-bold uppercase text-xs tracking-widest transition cursor-pointer shadow-[0_0_15px_rgba(6,182,212,0.15)]"
          >
            <span>LAUNCH SECTOR {level + 1}</span>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
