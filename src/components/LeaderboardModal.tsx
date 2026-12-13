import { useEffect, useState } from 'react';
import { LogIn, RefreshCw, Trophy, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { SKIN_MAP } from '../data/skins';
import { fetchTopLeaderboard } from '../services/firebase';
import type { LeaderboardEntry } from '../types/game';

interface LeaderboardModalProps {
  user: User | null;
  bestAltitude: number;
  onSignIn: () => Promise<void>;
  onClose: () => void;
}

export function LeaderboardModal({
  user,
  bestAltitude,
  onSignIn,
  onClose,
}: LeaderboardModalProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadScores = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchTopLeaderboard();
      setEntries(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? 'Could not load global rankings right now.'
          : 'Failed to load leaderboard.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadScores();
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b1021]/78 p-4">
      <div className="cute-card flex max-h-[84dvh] w-full max-w-md flex-col rounded-[2rem]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-amber-300" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Global Sky Leaders
              </h2>
              <p className="text-xs font-medium text-pink-200/80">
                Your Best:{' '}
                <span className="font-mono-tabular font-bold text-white">
                  {bestAltitude.toLocaleString()} m
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadScores}
              aria-label="Refresh leaderboard"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/12 text-pink-100 transition-transform active:scale-95"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close leaderboard"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/12 text-pink-100 transition-transform active:scale-95"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Sign-in Prompt for Guests */}
        {!user && (
          <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-amber-400/10 px-5 py-3">
            <p className="text-xs font-medium text-amber-100">
              Sign in with Google to post your climbs to the online leaderboard!
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-amber-400 px-3.5 text-xs font-bold text-slate-950 shadow-md transition-transform active:scale-95"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In</span>
            </button>
          </div>
        )}

        {/* List Content */}
        <div className="flex-1 overflow-y-auto px-5 py-3">
          {loading ? (
            <div className="py-12 text-center text-sm font-medium text-pink-200/75">
              Fetching cozy sky records...
            </div>
          ) : error ? (
            <div className="py-10 text-center">
              <p className="text-sm text-rose-300">{error}</p>
              <button
                type="button"
                onClick={loadScores}
                className="mt-3 rounded-full bg-white/15 px-5 py-2 text-xs font-bold text-white"
              >
                Try Again
              </button>
            </div>
          ) : entries.length === 0 ? (
            <div className="py-12 text-center text-sm font-medium text-pink-200/75">
              No climbs posted yet. Be the first kitty to reach the stars!
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {entries.map((entry, idx) => {
                const skin = SKIN_MAP[entry.skinId] ?? SKIN_MAP.ginger_tabby;
                const isMe = user?.uid === entry.uid;

                return (
                  <div
                    key={entry.uid}
                    className={`flex items-center justify-between gap-3 py-3 ${
                      isMe ? 'bg-pink-400/15 -mx-2 px-3 rounded-2xl' : ''
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`font-mono-tabular w-6 text-center text-sm font-bold ${
                          idx === 0
                            ? 'text-amber-300'
                            : idx === 1
                              ? 'text-slate-200'
                              : idx === 2
                                ? 'text-orange-300'
                                : 'text-pink-200/50'
                        }`}
                      >
                        {idx + 1}
                      </span>

                      <span
                        className="h-8 w-8 shrink-0 rounded-full shadow"
                        style={{
                          background: `linear-gradient(135deg, ${skin.furPrimary}, ${skin.furSecondary})`,
                        }}
                        title={skin.name}
                      />

                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-white">
                          {entry.playerName}
                          {isMe ? ' (You)' : ''}
                        </p>
                        <p className="truncate text-xs text-pink-200/75">
                          {skin.name} · {entry.zone}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="font-mono-tabular text-sm font-bold text-amber-300">
                        {entry.altitude.toLocaleString()} m
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
