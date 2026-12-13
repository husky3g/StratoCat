import { useState } from 'react';
import {
  Cat,
  Coins,
  Compass,
  Fish,
  Globe,
  LogIn,
  LogOut,
  Play,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { ACCESSORY_MAP, SKIN_MAP, WORLD_MAP } from '../data/skins';
import type { TiltSettings, UserProfile } from '../types/game';

interface StartOverlayProps {
  profile: UserProfile;
  user: User | null;
  authReady: boolean;
  muted: boolean;
  tiltSettings: TiltSettings;
  onStartGame: () => void;
  onOpenWardrobe: () => void;
  onOpenLeaderboard: () => void;
  onToggleMute: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpdateTiltSettings: (next: TiltSettings) => void;
  onRequestTiltPermission: () => Promise<void>;
  onCalibrateTilt: () => void;
  onOpenPrivacy: () => void;
}

export function StartOverlay({
  profile,
  user,
  authReady,
  muted,
  tiltSettings,
  onStartGame,
  onOpenWardrobe,
  onOpenLeaderboard,
  onToggleMute,
  onSignIn,
  onSignOut,
  onUpdateTiltSettings,
  onRequestTiltPermission,
  onCalibrateTilt,
  onOpenPrivacy,
}: StartOverlayProps) {
  const [showTiltDrawer, setShowTiltDrawer] = useState(false);
  const [calibratedMsg, setCalibratedMsg] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const equippedSkin = SKIN_MAP[profile.selectedSkinId] ?? SKIN_MAP.ginger_tabby;
  const equippedAccessory =
    ACCESSORY_MAP[profile.selectedAccessoryId] ?? ACCESSORY_MAP.none;
  const equippedWorld = WORLD_MAP[profile.selectedWorldId] ?? WORLD_MAP.classic;

  const handleSignInClick = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  const handleCalibrate = () => {
    onCalibrateTilt();
    setCalibratedMsg(true);
    window.setTimeout(() => setCalibratedMsg(false), 1600);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Top Bar: Borderless soft pill header + round buttons */}
      <header className="pointer-events-auto safe-top px-4 pt-2">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <div className="cute-card flex items-center gap-2.5 rounded-full px-4 py-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-pink-400/25">
              <Cat className="h-4 w-4 text-pink-300" />
            </div>
            <div>
              <h1 className="font-display text-base font-bold tracking-tight text-white leading-none">
                StratoCat
              </h1>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-pink-100/85">
                <span className="font-mono-tabular text-amber-300">
                  {profile.coins.toLocaleString()} coins
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  Best {profile.bestAltitude.toLocaleString()} m
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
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
              onClick={() => setShowTiltDrawer((v) => !v)}
              aria-label="Tilt controls settings"
              className="cute-card flex h-11 w-11 items-center justify-center rounded-full text-pink-100 transition-transform active:scale-95"
            >
              <SlidersHorizontal className="h-5 w-5" />
            </button>

            {authReady &&
              (user ? (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="cute-card flex h-11 items-center gap-2 rounded-full px-4 text-xs font-bold text-pink-50 transition-transform active:scale-95 whitespace-nowrap shrink-0"
                >
                  <span className="max-w-[90px] truncate">
                    {profile.displayName}
                  </span>
                  <LogOut className="h-4 w-4 text-pink-300" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={handleSignInClick}
                  className="flex h-11 items-center gap-1.5 rounded-full bg-amber-400 px-4 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition-transform active:scale-95 whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  <LogIn className="h-4 w-4" />
                  <span>{signingIn ? 'Signing in...' : 'Sign In'}</span>
                </button>
              ))}
          </div>
        </div>
      </header>

      {/* Center stays open so the live 3D cat & themed world remain unobstructed */}

      {/* Tilt & Controls Configuration Popover */}
      {showTiltDrawer && (
        <div className="pointer-events-auto cute-card fixed inset-x-4 bottom-44 z-30 mx-auto max-w-md rounded-[2rem] p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-sky-300" />
              <h2 className="font-display text-base font-bold text-white">
                Tilt & Touch Steering
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowTiltDrawer(false)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-pink-100"
              aria-label="Close tilt settings"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-pink-100">Motion Tilt Steering</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateTiltSettings({
                    ...tiltSettings,
                    tiltEnabled: !tiltSettings.tiltEnabled,
                  })
                }
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${
                  tiltSettings.tiltEnabled
                    ? 'bg-sky-400 text-slate-950'
                    : 'bg-white/15 text-pink-200'
                }`}
              >
                {tiltSettings.tiltEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            {tiltSettings.permissionState === 'unknown' && (
              <button
                type="button"
                onClick={onRequestTiltPermission}
                className="w-full rounded-full bg-sky-400/25 px-4 py-2.5 text-xs font-bold text-sky-100"
              >
                Enable Gyroscope Permission (iOS / Mobile)
              </button>
            )}

            <div>
              <div className="flex items-center justify-between text-xs text-pink-100">
                <span>Steering Sensitivity</span>
                <span className="font-mono-tabular font-bold text-white">
                  {tiltSettings.sensitivity.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.6}
                max={2.0}
                step={0.05}
                value={tiltSettings.sensitivity}
                onChange={(e) =>
                  onUpdateTiltSettings({
                    ...tiltSettings,
                    sensitivity: Number(e.target.value),
                  })
                }
                className="mt-1.5 w-full accent-pink-400"
              />
            </div>

            <button
              type="button"
              onClick={handleCalibrate}
              className="w-full rounded-full bg-white/15 py-2.5 text-xs font-bold text-white transition-transform active:scale-95"
            >
              {calibratedMsg ? 'Zero-Point Calibrated!' : 'Calibrate Neutral Tilt'}
            </button>
            <p className="text-[11px] text-pink-200/75">
              Drag anywhere or use A / D & Arrow keys at any time. Collect Fish for +1 Life!
            </p>
          </div>
        </div>
      )}

      {/* Bottom Floating Round Buttons (No Outer Box!) */}
      <div className="pointer-events-auto safe-bottom px-4 pb-5">
        <div className="mx-auto flex max-w-md flex-col items-center gap-3">
          {/* Clean floating summary strip */}
          <div className="flex flex-wrap items-center justify-center gap-3 rounded-full bg-[#16152b]/78 px-4 py-1.5 text-xs font-semibold text-pink-100 shadow-lg">
            <span>
              <strong className="text-white">{equippedSkin.name}</strong>
              {equippedAccessory.id !== 'none'
                ? ` · ${equippedAccessory.name}`
                : ''}
            </span>
            <span aria-hidden="true">·</span>
            <span className="flex items-center gap-1 text-sky-200">
              <Globe className="h-3.5 w-3.5 text-sky-300" />
              <span>{equippedWorld.name}</span>
            </span>
          </div>

          {/* Primary Play Pill Button */}
          <button
            type="button"
            onClick={onStartGame}
            className="font-display flex h-14 w-full items-center justify-center gap-2 rounded-full bg-amber-400 text-lg font-bold text-slate-950 shadow-xl shadow-amber-500/30 transition-transform active:scale-[0.97]"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>Jump Into the Sky!</span>
          </button>

          {/* Secondary Round Action Buttons */}
          <div className="grid w-full grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onOpenWardrobe}
              className="flex h-12 items-center justify-center gap-2 rounded-full bg-pink-400 text-sm font-bold text-slate-950 shadow-lg shadow-pink-500/25 transition-transform active:scale-95"
            >
              <Sparkles className="h-4 w-4" />
              <span>Dress Up & Worlds</span>
            </button>

            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="flex h-12 items-center justify-center gap-2 rounded-full bg-sky-400 text-sm font-bold text-slate-950 shadow-lg shadow-sky-500/25 transition-transform active:scale-95"
            >
              <Trophy className="h-4 w-4" />
              <span>Leaderboard</span>
            </button>
          </div>

          <div className="flex items-center justify-center gap-3 text-[11px] font-semibold text-white/85 drop-shadow">
            <span className="flex items-center gap-1">
              <Fish className="h-3.5 w-3.5 text-rose-300" />
              <span>Fish = +1 Life</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="flex items-center gap-1">
              <Coins className="h-3.5 w-3.5 text-amber-300" />
              <span>9 Lives per Climb</span>
            </span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="underline-offset-2 hover:text-white hover:underline"
            >
              Privacy Policy
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
