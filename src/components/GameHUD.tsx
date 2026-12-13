import {
  ArrowLeft,
  ArrowRight,
  Coins,
  Fish,
  Flame,
  Heart,
  Magnet,
  Pause,
  Play,
  Shield,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import type { GameHudSnapshot, GamePhase } from '../types/game';

interface GameHUDProps {
  hud: GameHudSnapshot;
  phase: GamePhase;
  muted: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onQuitToMenu: () => void;
}

export function GameHUD({
  hud,
  phase,
  muted,
  onToggleMute,
  onTogglePause,
  onQuitToMenu,
}: GameHUDProps) {
  const {
    altitude,
    runCoins,
    lives,
    maxLives,
    zone,
    powerUps,
    wind,
    warnings,
    fishToast,
  } = hud;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Top HUD Strip (compact < 12% viewport height) */}
      <div className="safe-top px-4 pt-2">
        <div className="mx-auto flex max-w-2xl items-start justify-between gap-3">
          {/* Altitude, Zone & 9 Cute Lives (clean unboxed float) */}
          <div className="cute-card rounded-3xl px-4 py-2.5">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono-tabular font-display text-2xl font-bold tracking-tight text-white leading-none">
                {altitude.toLocaleString()}
              </span>
              <span className="text-xs font-semibold text-pink-200">m</span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-pink-100/85">
              <span
                className="inline-block h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: zone.accentColor }}
                aria-hidden="true"
              />
              <span className="truncate max-w-[140px]">{zone.name}</span>
            </div>
            <div className="mt-1.5 flex items-center gap-1.5">
              <Heart
                className={`h-3.5 w-3.5 shrink-0 ${
                  lives <= 2
                    ? 'text-rose-400 fill-rose-400'
                    : 'text-pink-400 fill-pink-400'
                }`}
              />
              <div
                className="flex items-center gap-0.5"
                aria-label={`${lives} of ${maxLives} lives`}
              >
                {Array.from({ length: maxLives }, (_, idx) => (
                  <span
                    key={idx}
                    className={`h-1.5 w-2 rounded-full ${
                      idx < lives ? 'bg-pink-400' : 'bg-white/15'
                    }`}
                  />
                ))}
              </div>
              <span className="font-mono-tabular text-[11px] font-bold text-pink-100">
                {lives}/{maxLives}
              </span>
            </div>
          </div>

          {/* Right Cluster: Run Coins + Round Mute + Round Pause */}
          <div className="pointer-events-auto flex items-center gap-2">
            <div className="cute-card flex h-11 items-center gap-1.5 rounded-full px-3.5">
              <Coins className="h-4 w-4 text-amber-300 shrink-0" />
              <span className="font-mono-tabular text-sm font-bold text-amber-200">
                {runCoins}
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="cute-card flex h-11 w-11 items-center justify-center rounded-full text-pink-100 transition-transform active:scale-95"
            >
              {muted ? (
                <VolumeX className="h-5 w-5" />
              ) : (
                <Volume2 className="h-5 w-5" />
              )}
            </button>

            <button
              type="button"
              onClick={onTogglePause}
              aria-label={phase === 'paused' ? 'Resume game' : 'Pause game'}
              className="cute-card flex h-11 w-11 items-center justify-center rounded-full text-pink-100 transition-transform active:scale-95"
            >
              {phase === 'paused' ? (
                <Play className="h-5 w-5" />
              ) : (
                <Pause className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* +1 Life Fish Pickup Toast */}
        {fishToast && (
          <div className="mx-auto mt-2 flex w-fit items-center gap-2 rounded-full bg-teal-900/90 px-4 py-1.5 text-xs font-bold text-teal-100 shadow-lg">
            <Fish className="h-4 w-4 text-rose-300 fill-rose-300/60" />
            <span>{fishToast}</span>
          </div>
        )}

        {/* Active Wind Banner */}
        {wind.active && (
          <div className="mx-auto mt-2 flex w-fit items-center gap-2 rounded-full bg-slate-950/85 px-3.5 py-1.5 text-xs font-bold text-sky-200 shadow-lg">
            <Wind className="h-3.5 w-3.5 text-sky-300" />
            <span>Breezy Gust!</span>
            {wind.direction < 0 ? (
              <ArrowLeft className="h-3.5 w-3.5 text-sky-300" />
            ) : (
              <ArrowRight className="h-3.5 w-3.5 text-sky-300" />
            )}
          </div>
        )}

        {/* Incoming Lightning / Meteor Telegraph Markers */}
        {warnings.length > 0 && (
          <div className="relative mx-auto mt-2 h-8 max-w-md">
            {warnings.map((w) => {
              const leftPct = 50 + w.normalizedX * 42;
              const isMeteor = w.type === 'meteor';
              return (
                <div
                  key={w.id}
                  style={{ left: `${leftPct}%` }}
                  className={`absolute top-0 -translate-x-1/2 flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold shadow-md ${
                    isMeteor
                      ? 'bg-orange-500 text-white'
                      : 'bg-amber-400 text-slate-950'
                  }`}
                >
                  {isMeteor ? (
                    <Flame className="h-3.5 w-3.5" />
                  ) : (
                    <Zap className="h-3.5 w-3.5" />
                  )}
                  <span>{isMeteor ? 'Meteor!' : 'Zap!'}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Cute Pause Overlay */}
      {phase === 'paused' && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#0b1021]/72 p-6">
          <div className="cute-card w-full max-w-xs rounded-[2rem] p-6 text-center">
            <h2 className="font-display text-2xl font-bold text-white">
              Catnap Pause
            </h2>
            <p className="mt-1 text-sm font-medium text-pink-200/80">
              {altitude.toLocaleString()} m · {zone.name}
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={onTogglePause}
                className="font-display h-12 w-full rounded-full bg-amber-400 text-base font-bold text-slate-950 shadow-lg shadow-amber-500/25 transition-transform active:scale-95"
              >
                Resume Climb
              </button>
              <button
                type="button"
                onClick={onQuitToMenu}
                className="h-12 w-full rounded-full bg-white/15 font-semibold text-pink-50 transition-transform active:scale-95"
              >
                Back to World
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Power-Up Status & Subtle Controls Hint */}
      <div className="safe-bottom px-4 pb-3">
        <div className="mx-auto flex max-w-md flex-col items-center gap-2">
          {(powerUps.rocketBootsRemaining > 0 ||
            powerUps.magnetRemaining > 0 ||
            powerUps.shieldRemaining > 0 ||
            powerUps.hasShield) && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {powerUps.rocketBootsRemaining > 0 && (
                <div className="cute-card flex items-center gap-2 rounded-full px-3.5 py-2">
                  <Flame className="h-4 w-4 text-orange-300" />
                  <span className="text-xs font-bold text-white">
                    Rocket Boots
                  </span>
                  <div className="h-2 w-16 overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full bg-orange-400"
                      style={{
                        width: `${Math.min(
                          100,
                          (powerUps.rocketBootsRemaining /
                            powerUps.rocketBootsMax) *
                            100,
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {powerUps.magnetRemaining > 0 && (
                <div className="cute-card flex items-center gap-2 rounded-full px-3.5 py-2">
                  <Magnet className="h-4 w-4 text-amber-300" />
                  <span className="text-xs font-bold text-white">
                    Coin Magnet
                  </span>
                  <div className="h-2 w-14 overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full bg-amber-300"
                      style={{
                        width: `${Math.min(
                          100,
                          (powerUps.magnetRemaining / powerUps.magnetMax) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {(powerUps.shieldRemaining > 0 || powerUps.hasShield) && (
                <div className="cute-card flex items-center gap-2 rounded-full px-3.5 py-2">
                  <Shield className="h-4 w-4 text-sky-300" />
                  <span className="text-xs font-bold text-sky-100">
                    Bubble Shield
                  </span>
                  <div className="h-2 w-14 overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full bg-sky-400"
                      style={{
                        width: `${Math.min(
                          100,
                          (powerUps.shieldRemaining /
                            Math.max(1, powerUps.shieldMax)) *
                            100,
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {altitude < 25 && phase === 'playing' && (
            <p className="rounded-full bg-[#18182e]/78 px-4 py-1.5 text-xs font-semibold text-pink-100">
              Tilt, drag left/right, or use A / D — grab Fish for +1 Life!
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
