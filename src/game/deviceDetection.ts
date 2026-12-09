export interface DeviceEnvironment {
  isMobile: boolean;
  isPhone: boolean;
  isPortrait: boolean;
  isFullscreen: boolean;
  supportsFullscreen: boolean;
}

export function detectMobileEnvironment(): DeviceEnvironment {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isMobile: false,
      isPhone: false,
      isPortrait: false,
      isFullscreen: false,
      supportsFullscreen: false,
    };
  }

  const ua = navigator.userAgent || '';
  const hasTouch =
    navigator.maxTouchPoints > 0 ||
    'ontouchstart' in window ||
    window.matchMedia?.('(pointer: coarse)').matches === true;

  const isMobileUA =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const minViewport = Math.min(vw, vh);
  const minScreen = Math.min(window.screen?.width || vw, window.screen?.height || vh);

  const isMobile = Boolean(hasTouch && (isMobileUA || minViewport <= 950));
  const isPhone = Boolean(
    isMobile &&
      (/iPhone|iPod|Android.*Mobile|Windows Phone|BlackBerry/i.test(ua) ||
        minScreen <= 600 ||
        minViewport <= 560)
  );
  const isPortrait = vh > vw;

  const doc = document as Document & {
    webkitFullscreenElement?: Element | null;
    webkitFullscreenEnabled?: boolean;
  };
  const docEl = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };

  const isFullscreen = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
  const supportsFullscreen = Boolean(
    docEl.requestFullscreen || docEl.webkitRequestFullscreen
  );

  return {
    isMobile,
    isPhone,
    isPortrait,
    isFullscreen,
    supportsFullscreen,
  };
}

/**
 * Attempts to enter browser fullscreen and lock screen orientation to landscape.
 * Must be invoked inside a user gesture handler (click/touchend) to satisfy browser policies.
 */
export async function enterMobileFullscreenLandscape(): Promise<void> {
  if (typeof document === 'undefined') return;

  const doc = document as Document & {
    webkitFullscreenElement?: Element | null;
  };
  const docEl = document.documentElement as HTMLElement & {
    requestFullscreen?: (options?: FullscreenOptions) => Promise<void>;
    webkitRequestFullscreen?: () => Promise<void> | void;
  };

  try {
    if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
      } else if (docEl.webkitRequestFullscreen) {
        await Promise.resolve(docEl.webkitRequestFullscreen()).catch(() => {});
      }
    }
  } catch {
    // Browser may restrict fullscreen inside embedded frames or iOS Safari
  }

  try {
    const orientation = window.screen?.orientation as
      | (ScreenOrientation & { lock?: (mode: string) => Promise<void> })
      | undefined;
    if (orientation?.lock) {
      await orientation.lock('landscape').catch(async () => {
        await orientation.lock?.('landscape-primary').catch(() => {});
      });
    }
  } catch {
    // Orientation lock unsupported or restricted in current context; rotation guard handles UX cleanly
  }
}
