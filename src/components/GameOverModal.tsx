import { useEffect } from 'react';
import { Coins, Home, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import {
  ADSENSE_CLIENT_ID,
  ADSENSE_SLOT_ID,
  pushDisplayAd,
} from '../services/googleAds';
import type { RunSummary } from '../types/game';

interface GameOverModalProps {
  summary: RunSummary;
  bestAltitude: number;
  totalCoins: number;
  continuing?: boolean;
  onPlayAgain: () => void;
  onOpenWardrobe: () => void;
  onOpenLeaderboard: () => void;
  onBackToMenu: () => void;
  onOpenPrivacy: () => void;
}

export function GameOverModal({
  summary,
  bestAltitude,
  totalCoins,
  continuing = false,
  onPlayAgain,
  onOpenWardrobe,
  onOpenLeaderboard,
  onBackToMenu,
  onOpenPrivacy,
}: GameOverModalProps) {
  useEffect(() => {
    if (ADSENSE_SLOT_ID) {
      pushDisplayAd();
    }
  }, []);

  const causeLabel =
    summary.endedBy === 'abducted'
      ? 'Beamed aboard by an alien spaceship past Pluto!'
      : summary.endedBy === 'lightning'
        ? 'Zapped on the 9th life! Spicy sky bolt'
        : summary.endedBy === 'hazard'
          ? 'Bonked an atmospheric hazard on the final life'
          : 'Tumbled safely back toward home';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b1021]/78 p-4">
      <div className="cute-card w-full max-w-sm rounded-[2rem] p-6">
        <div className="text-center">
          {summary.isNewBest && (
            <p className="text-xs font-extrabold tracking-wide text-amber-300">
              NEW PERSONAL BEST!
            </p>
          )}
          <h2 className="font-display mt-1 text-2xl font-bold text-white">
            {summary.endedBy === 'abducted'
              ? 'Abducted Past Pluto!'
              : 'Paw-some Climb!'}
          </h2>
          <p className="mt-1 text-xs font-medium text-pink-200/80">
            {causeLabel}
          </p>
          {summary.unlockedSecretSkin === 'alien_cat' && (
            <div className="mt-3 rounded-2xl bg-emerald-500/20 px-3 py-2 text-xs font-bold text-emerald-200">
              Secret Unlocked: Alien Cat Skin! Check Dress Up to wear it.
            </div>
          )}
        </div>

        {/* Metric Breakdown */}
        <div className="mt-5 grid grid-cols-2 gap-3 rounded-3xl bg-black/25 p-4">
          <div>
            <span className="text-xs font-semibold text-pink-200/75">
              Altitude
            </span>
            <p className="font-mono-tabular font-display mt-0.5 text-2xl font-bold text-white">
              {summary.altitude.toLocaleString()} m
            </p>
          </div>
          <div>
            <span className="text-xs font-semibold text-pink-200/75">
              Coins Earned
            </span>
            <p className="font-mono-tabular font-display mt-0.5 flex items-center gap-1.5 text-2xl font-bold text-amber-300">
              <Coins className="h-5 w-5 text-amber-300" />
              <span>+{summary.coinsEarned}</span>
            </p>
          </div>
          <div className="col-span-2 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs font-medium text-pink-100/85">
            <span>Zone: {summary.zone.name}</span>
            <span className="font-mono-tabular">
              Best {bestAltitude.toLocaleString()} m · Bank {totalCoins.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Real Google AdSense Display Slot (rendered only when VITE_ADSENSE_SLOT_ID is configured) */}
        {ADSENSE_SLOT_ID && (
          <div className="mt-4 overflow-hidden rounded-2xl bg-black/20 p-1 text-center">
            <ins
              className="adsbygoogle block"
              style={{ display: 'block', minHeight: '60px' }}
              data-ad-client={ADSENSE_CLIENT_ID}
              data-ad-slot={ADSENSE_SLOT_ID}
              data-ad-format="auto"
              data-full-width-responsive="true"
            />
          </div>
        )}

        {/* Round Borderless Actions */}
        <div className="mt-5 flex flex-col gap-3">
          <button
            type="button"
            disabled={continuing}
            onClick={onPlayAgain}
            className="font-display flex h-13 w-full items-center justify-center gap-2 rounded-full bg-amber-400 text-base font-bold text-slate-950 shadow-lg shadow-amber-500/25 transition-transform active:scale-[0.97] disabled:opacity-70"
          >
            <RotateCcw className="h-5 w-5" />
            <span>{continuing ? 'Loading...' : 'Jump Again!'}</span>
          </button>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={continuing}
              onClick={onOpenWardrobe}
              className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-pink-400/20 text-xs font-bold text-pink-200 transition-transform active:scale-95 disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4 text-pink-300" />
              <span>Dress Up</span>
            </button>
            <button
              type="button"
              disabled={continuing}
              onClick={onOpenLeaderboard}
              className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-sky-400/20 text-xs font-bold text-sky-200 transition-transform active:scale-95 disabled:opacity-60"
            >
              <Trophy className="h-4 w-4 text-sky-300" />
              <span>Ranks</span>
            </button>
            <button
              type="button"
              disabled={continuing}
              onClick={onBackToMenu}
              className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-white/12 text-xs font-bold text-white transition-transform active:scale-95 disabled:opacity-60"
            >
              <Home className="h-4 w-4 text-pink-200" />
              <span>Home</span>
            </button>
          </div>
        </div>

        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="text-[11px] font-medium text-pink-200/70 underline-offset-2 hover:text-white hover:underline"
          >
            Privacy Policy
          </button>
        </div>
      </div>
    </div>
  );
}
