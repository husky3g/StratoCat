import { ShieldCheck, X } from 'lucide-react';

interface PrivacyPolicyModalProps {
  onClose: () => void;
}

export function PrivacyPolicyModal({ onClose }: PrivacyPolicyModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b1021]/82 p-4">
      <div className="cute-card flex max-h-[82vh] w-full max-w-md flex-col rounded-[2rem] p-5">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-sky-300" />
            <h2 className="font-display text-lg font-bold text-white">
              Privacy Policy
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy policy"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/12 text-pink-100 transition-transform active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 space-y-3 overflow-y-auto pr-1 text-xs leading-relaxed text-pink-100/85">
          <p>
            <strong className="text-white">StratoCat</strong> stores your unlocked
            skins, accessories, worlds, coins, and best altitude locally in your
            browser. If you sign in with Google, your profile and leaderboard scores
            are synced securely using Google Firebase.
          </p>

          <p>
            <strong className="text-white">Advertising & Cookies:</strong> This
            site uses Google AdSense to display advertisements. Third-party
            vendors, including Google, use cookies to serve ads based on your prior
            visits to this website or other websites.
          </p>

          <p>
            Google&apos;s use of advertising cookies enables it and its partners to
            serve ads based on your visit to this site and/or other sites on the
            Internet. You may opt out of personalized advertising by visiting{' '}
            <span className="font-semibold text-sky-300">
              adssettings.google.com
            </span>
            .
          </p>

          <p>
            <strong className="text-white">Device Sensors:</strong> Optional motion
            tilt steering uses your device orientation sensor locally in real time
            and is never recorded or transmitted.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 h-11 w-full rounded-full bg-amber-400 text-xs font-bold text-slate-950 shadow-md transition-transform active:scale-95"
        >
          Got It
        </button>
      </div>
    </div>
  );
}
