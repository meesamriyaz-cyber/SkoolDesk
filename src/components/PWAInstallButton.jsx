import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ variant = 'button', onAction }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      if (onAction) onAction();
      return;
    }
    setShowIOSGuide(true);
  };

  if (variant === 'menu') {
    return (
      <>
        <button
          type="button"
          onClick={handleClick}
          className="w-full text-left px-gutter-md py-gutter-sm flex items-center gap-gutter-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high font-body text-body-md cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            install_desktop
          </span>
          <span>Install SkoolDesk app</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-gutter-md">
            <div className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-xl">
              <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                Install on iPhone / iPad
              </h3>
              <p className="mt-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                1. Tap the <strong>Share</strong> button in Safari.
                <br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowIOSGuide(false);
                  if (onAction) onAction();
                }}
                className="mt-4 w-full rounded-full bg-light-primary text-light-on-primary py-gutter-xs font-body text-label-md cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="w-full py-gutter-xs px-gutter-md rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-body text-label-md flex items-center justify-center gap-2 hover:border-light-primary cursor-pointer transition-colors"
      >
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
          install_desktop
        </span>
        <span>Install SkoolDesk on this device</span>
      </button>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-gutter-md">
          <div className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-xl">
            <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              Install on iPhone / iPad
            </h3>
            <p className="mt-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
              1. Tap the <strong>Share</strong> button in Safari.
              <br />
              2. Scroll down and tap <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full rounded-full bg-light-primary text-light-on-primary py-gutter-xs font-body text-label-md cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
