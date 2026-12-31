import { useEffect, useState } from 'react';

function checkIsTauri() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.__TAURI_INTERNALS__ ||
      window.location.hostname === 'tauri.localhost' ||
      window.location.protocol === 'tauri:'
  );
}

function checkIsStandalone() {
  if (typeof window === 'undefined') return false;
  const matchMode = (mode) => Boolean(window.matchMedia?.(`(display-mode: ${mode})`).matches);
  return Boolean(
    matchMode('standalone') ||
      matchMode('minimal-ui') ||
      matchMode('window-controls-overlay') ||
      window.navigator?.standalone === true
  );
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(() => checkIsStandalone() || checkIsTauri());
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const updateInstalledState = () => {
      setIsInstalled(checkIsStandalone() || checkIsTauri());
    };
    updateInstalledState();

    const ua = String(window.navigator?.userAgent || '').toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const mql = window.matchMedia?.('(display-mode: standalone)');
    if (mql?.addEventListener) {
      mql.addEventListener('change', updateInstalledState);
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      if (mql?.removeEventListener) {
        mql.removeEventListener('change', updateInstalledState);
      }
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}
