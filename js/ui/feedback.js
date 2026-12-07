import MonolithWeb from '../../vendor/monolith/monolith.mjs';
import { HapticUtils } from '../utils/haptics.js';

export class Feedback {
  static showToast(message, type = 'info') {
    const levelMap = {
      success: 'ACTIVE',
      error: 'ERR',
      warn: 'WARN',
      warning: 'WARN',
      info: 'INFO'
    };
    MonolithWeb.toast(message, { level: levelMap[type] || 'INFO', duration: 3200 });
  }

  static showUndoToast(message, onUndo, duration = 5000) {
    let stack = document.querySelector('.mono-toast-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.className = 'mono-toast-stack';
      stack.setAttribute('role', 'status');
      stack.setAttribute('aria-live', 'polite');
      document.body.appendChild(stack);
    }

    const toastEl = document.createElement('div');
    toastEl.className = 'mono-toast mono-toast--accent mono-toast--undo';

    const label = document.createElement('span');
    label.textContent = `[WARN] ${message}`;

    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'mono-btn mono-btn--sm mono-btn-outline';
    undoBtn.textContent = 'Undo';

    toastEl.appendChild(label);
    toastEl.appendChild(undoBtn);
    stack.appendChild(toastEl);

    let settled = false;
    const dismiss = () => {
      if (settled) return;
      settled = true;
      toastEl.remove();
    };

    const timerId = setTimeout(dismiss, duration);

    undoBtn.addEventListener('click', () => {
      if (settled) return;
      clearTimeout(timerId);
      dismiss();
      HapticUtils.tap();
      onUndo();
    });
  }

  static async confirm(title, message, onConfirm = null, confirmText = 'Confirm', danger = true) {
    const accepted = await MonolithWeb.confirm({
      title,
      message,
      confirmText,
      cancelText: 'Cancel',
      danger
    });
    if (accepted && typeof onConfirm === 'function') {
      onConfirm();
    }
    return accepted;
  }

  static formatCurrency(amount) {
    const num = parseFloat(amount || 0);
    if (Number.isNaN(num)) return '$0';
    if (num < 0) return '-$' + Math.abs(num).toFixed(2);
    return num % 1 === 0 ? `$${num}` : `$${num.toFixed(2)}`;
  }

  static debounce(fn, delay = 250) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }
}
