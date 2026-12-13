export const ADSENSE_CLIENT_ID = 'ca-pub-5407486321015388';
export const ADSENSE_SLOT_ID = String(
  import.meta.env.VITE_ADSENSE_SLOT_ID || '',
).trim();

interface AdConfigParams {
  preloadAdBreaks?: 'on' | 'auto';
  sound?: 'on' | 'off';
  onReady?: () => void;
}

interface AdBreakPlacement {
  type: 'start' | 'pause' | 'next' | 'browse' | 'reward';
  name: string;
  beforeAd?: () => void;
  afterAd?: () => void;
  adBreakDone?: (placementInfo: {
    breakType: string;
    breakName: string;
    breakFormat: string;
    breakStatus: string;
  }) => void;
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
    adBreak?: (o: AdBreakPlacement) => void;
    adConfig?: (o: AdConfigParams) => void;
  }
}

let initialized = false;

export function initGoogleH5Ads(muted: boolean): void {
  if (typeof window === 'undefined' || initialized) return;
  initialized = true;

  window.adsbygoogle = window.adsbygoogle || [];
  if (!window.adBreak) {
    window.adBreak = (o: AdBreakPlacement) => {
      window.adsbygoogle?.push(o);
    };
  }
  if (!window.adConfig) {
    window.adConfig = (o: AdConfigParams) => {
      window.adsbygoogle?.push(o);
    };
  }

  try {
    window.adConfig({
      preloadAdBreaks: 'on',
      sound: muted ? 'off' : 'on',
    });
  } catch {
    // Ignore if AdSense script is not yet loaded or blocked
  }
}

export function updateGoogleAdsSound(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.adConfig?.({
      sound: muted ? 'off' : 'on',
    });
  } catch {
    // Ignore
  }
}

export function showPostRunInterstitial(
  placementName: 'post_run_retry' | 'post_run_home',
  onMuteForAd: (adActive: boolean) => void,
): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  initGoogleH5Ads(false);

  return new Promise((resolve) => {
    let settled = false;
    let adOpened = false;

    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(fallbackTimer);
      onMuteForAd(false);
      resolve();
    };

    // Do not block navigation if AdSense review is pending, blocked, or unfilled
    const fallbackTimer = window.setTimeout(() => {
      if (!adOpened) {
        finish();
      }
    }, 650);

    try {
      window.adBreak?.({
        type: 'next',
        name: placementName,
        beforeAd: () => {
          adOpened = true;
          window.clearTimeout(fallbackTimer);
          onMuteForAd(true);
        },
        afterAd: () => {
          onMuteForAd(false);
        },
        adBreakDone: () => {
          finish();
        },
      });
    } catch {
      finish();
    }
  });
}

export function pushDisplayAd(): void {
  if (typeof window === 'undefined' || !ADSENSE_SLOT_ID) return;
  try {
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  } catch {
    // Ignore duplicate or blocked slot push
  }
}
