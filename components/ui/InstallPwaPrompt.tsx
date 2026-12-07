import React, { useEffect, useState } from 'react';
import { Icon } from './Icon';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'buro_pwa_prompt_dismissed_at';
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 días

export const InstallPwaPrompt: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;
    if (isStandalone) return;

    const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || 0);
    if (dismissedAt && Date.now() - dismissedAt < DISMISS_COOLDOWN_MS) return;

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowIosHint(false);
      setVisible(true);
    };

    const handleInstalled = () => {
      setVisible(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    // Detección iOS Safari (Apple no emite beforeinstallprompt)
    const ua = window.navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    let iosTimer: number | undefined;

    if (isIos && isSafari) {
      iosTimer = window.setTimeout(() => {
        setShowIosHint(true);
        setVisible(true);
      }, 2500);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
      if (iosTimer) window.clearTimeout(iosTimer);
    };
  }, []);

  const handleDismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setVisible(false);
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setVisible(false);
    }
    setDeferredPrompt(null);
  };

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Instalar aplicación BURÓ Panamá"
      className="fixed bottom-20 lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 sm:w-[360px] z-[160] animate-fade"
    >
      <div className="bg-[#11171D] text-white rounded-2xl border border-white/15 shadow-2xl p-4 flex items-center gap-3.5">
        <img
          src="/icons/icon-192.png"
          alt="BURÓ Panamá"
          width={44}
          height={44}
          className="size-11 rounded-xl shrink-0 border border-white/10"
        />

        <div className="flex-1 min-w-0">
          <p className="text-xs font-black uppercase tracking-wider text-white font-display leading-tight">
            Instala BURÓ App
          </p>
          {showIosHint ? (
            <p className="text-xs text-white/75 mt-0.5 leading-snug">
              Toca <strong>Compartir</strong> y elige <strong>«Agregar a inicio»</strong>.
            </p>
          ) : (
            <p className="text-xs text-white/75 mt-0.5 leading-snug">
              Acceso directo desde tu pantalla de inicio en pantalla completa.
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!showIosHint && deferredPrompt && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#FDE910] hover:bg-yellow-300 text-[#11171D] text-xs font-black uppercase tracking-wider border-none cursor-pointer transition-colors"
            >
              Instalar
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Cerrar aviso de instalación"
            className="size-10 rounded-xl hover:bg-white/10 text-white/70 hover:text-white flex items-center justify-center border-none bg-transparent cursor-pointer transition-colors"
          >
            <Icon name="close" className="!text-base" />
          </button>
        </div>
      </div>
    </div>
  );
};
