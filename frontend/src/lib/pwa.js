import { registerSW } from 'virtual:pwa-register';
import { create } from 'zustand';

/*
 * Installing FlowState as an app, and keeping the installed app up to date.
 */

const HOUR = 60 * 60 * 1000;

/** Running as an installed app rather than in a browser tab. */
export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

/** iPhone or iPad, where installing is done from Safari's Share menu (there's no install prompt). */
export const isIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/**
 * installPrompt: the browser's deferred install prompt (Chrome, Edge, Android), when it offers one.
 * installed: true once the app is installed or running installed.
 */
export const useInstallStore = create(() => ({ installPrompt: null, installed: isStandalone() }));

/** Shows the browser's install dialog. Resolves to true if the person installed the app. */
export async function promptInstall() {
  const { installPrompt } = useInstallStore.getState();
  if (!installPrompt) return false;
  installPrompt.prompt();
  const { outcome } = await installPrompt.userChoice;
  useInstallStore.setState({ installPrompt: null }); // a prompt can only be used once
  return outcome === 'accepted';
}

/** Call once at startup: listens for install events and registers the service worker. */
export function setUpPWA() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); // offer it from our own button instead of the browser's mini-bar
    useInstallStore.setState({ installPrompt: event });
  });
  window.addEventListener('appinstalled', () => useInstallStore.setState({ installPrompt: null, installed: true }));

  if (!('serviceWorker' in navigator)) return;

  // A new version waits until the app is in the background, then reloads into it,
  // so an update never interrupts someone mid-task. The focus timer survives reloads.
  let waiting = false;
  const updateSW = registerSW({
    onNeedRefresh() {
      if (waiting) return;
      waiting = true;
      const apply = () => {
        if (document.visibilityState === 'hidden') updateSW(true);
      };
      document.addEventListener('visibilitychange', apply);
    },
    onRegisteredSW(_url, registration) {
      // Installed apps can stay open for days; look for a new version every hour.
      if (registration) setInterval(() => registration.update().catch(() => {}), HOUR);
    },
  });
}
