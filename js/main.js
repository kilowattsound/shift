import { ShiftTrackerApp } from './app.js';

document.addEventListener('DOMContentLoaded', () => {
  window.app = new ShiftTrackerApp();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Service Worker registration failed:', err);
    });
  }
});
