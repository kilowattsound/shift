import { ShiftTrackerApp } from './app.js';

document.addEventListener('DOMContentLoaded', () => {
  window.app = new ShiftTrackerApp();

  if ('serviceWorker' in navigator) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let refreshing = false;

    if (hadController) {
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
        location.reload();
      });
    }

    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => reg.update())
      .catch((err) => {
        console.warn('Service Worker registration failed:', err);
      });
  }
});
