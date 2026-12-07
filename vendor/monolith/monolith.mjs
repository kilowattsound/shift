// Monolith UI v2 Web Helpers (Vendored, Zero dependencies)
class MonolithWeb {
  static _resolveColor(color, el = null) {
    if (typeof color !== 'string') return '#22C58B';
    const match = color.match(/^var\(\s*(--[^,\s)]+)\s*(?:,\s*([^)]+))?\s*\)$/);
    if (!match) return color;
    const fallback = match[2] ? match[2].trim() : '#22C58B';
    if (typeof getComputedStyle !== 'function') return fallback;
    const target = el || (typeof document !== 'undefined' ? document.documentElement : null);
    if (!target) return fallback;
    const resolved = getComputedStyle(target).getPropertyValue(match[1]).trim();
    return resolved || fallback;
  }

  static drawSparkline(canvas, data, color = '#22C58B') {
    if (!canvas || typeof canvas.getContext !== 'function') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    let w = canvas.width;
    let h = canvas.height;
    if (canvas.clientWidth > 0 && canvas.clientHeight > 0 && dpr > 0) {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      if (dpr > 1 && canvas.style) {
        if (!canvas.style.width) canvas.style.width = `${w}px`;
        if (!canvas.style.height) canvas.style.height = `${h}px`;
      }
      const targetW = Math.round(w * dpr);
      const targetH = Math.round(h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      if (typeof ctx.setTransform === 'function') {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }

    ctx.clearRect(0, 0, w, h);
    const vals = Array.isArray(data) ? data.filter(Number.isFinite) : [];
    if (vals.length < 2 || w <= 0 || h <= 0) return;

    let min = vals[0];
    let max = vals[0];
    for (let i = 1; i < vals.length; i++) {
      if (vals[i] < min) min = vals[i];
      if (vals[i] > max) max = vals[i];
    }

    const span = max - min;
    const pad = Math.min(2, h / 4);
    const innerH = Math.max(1, h - pad * 2);
    const drawW = Math.max(1, w - 3);
    const resolvedColor = MonolithWeb._resolveColor(color, canvas);

    const pts = [];
    for (let i = 0; i < vals.length; i++) {
      const x = (i / (vals.length - 1)) * drawW;
      const y = span === 0 ? h / 2 : h - ((vals[i] - min) / span) * innerH - pad;
      pts.push([x, y]);
    }

    if (typeof ctx.createLinearGradient === 'function' && typeof ctx.fill === 'function') {
      ctx.save();
      const grad = ctx.createLinearGradient(0, pad, 0, h);
      grad.addColorStop(0, resolvedColor);
      grad.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = grad;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
        else ctx.lineTo(pts[i][0], pts[i][1]);
      }
      ctx.lineTo(pts[pts.length - 1][0], h);
      ctx.lineTo(pts[0][0], h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.strokeStyle = resolvedColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
      else ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.stroke();

    const last = pts[pts.length - 1];
    ctx.fillStyle = resolvedColor;
    ctx.beginPath();
    ctx.arc(last[0], last[1], 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  static renderSegmentedBar(container, segments, total = 1.0) {
    if (!container) return;
    const safeTotal = Number.isFinite(total) && total > 0 ? total : 1.0;

    const normalized = [];
    let usedPct = 0;
    let sumVal = 0;
    if (Array.isArray(segments)) {
      for (const seg of segments) {
        if (!seg) continue;
        const val = Array.isArray(seg) ? seg[0] : seg.value;
        const color = (Array.isArray(seg) ? seg[1] : seg.color) || '#38BDF8';
        if (!Number.isFinite(val) || val <= 0) continue;
        sumVal += val;
        const remaining = Math.max(0, 100 - usedPct);
        if (remaining <= 0) break;
        const pct = Math.min(remaining, (val / safeTotal) * 100);
        normalized.push({ pct: `${pct.toFixed(2)}%`, color });
        usedPct += pct;
      }
    }
    const clampedVal = Math.min(safeTotal, sumVal);

    const existingBar =
      container.children &&
      container.children.length === 1 &&
      container.children[0].classList &&
      container.children[0].classList.contains('mono-segmented-bar')
        ? container.children[0]
        : null;

    if (existingBar && existingBar.children && existingBar.children.length === normalized.length) {
      existingBar.setAttribute('aria-valuemax', String(safeTotal));
      existingBar.setAttribute('aria-valuenow', String(Number(clampedVal.toFixed(2))));
      for (let i = 0; i < normalized.length; i++) {
        existingBar.children[i].style.width = normalized[i].pct;
        existingBar.children[i].style.backgroundColor = normalized[i].color;
      }
      return;
    }

    container.textContent = '';
    const bar = document.createElement('div');
    bar.className = 'mono-segmented-bar';
    bar.setAttribute('role', 'meter');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', String(safeTotal));
    bar.setAttribute('aria-valuenow', String(Number(clampedVal.toFixed(2))));

    for (const item of normalized) {
      const el = document.createElement('div');
      el.className = 'mono-segmented-bar__seg';
      el.style.width = item.pct;
      el.style.backgroundColor = item.color;
      bar.appendChild(el);
    }
    container.appendChild(bar);
  }

  static toast(message, options = {}) {
    if (typeof document === 'undefined' || !document.body) return null;
    const opts = options && typeof options === 'object' ? options : {};
    const level = String(opts.level || 'INFO').toUpperCase();
    const duration = typeof opts.duration === 'number' ? opts.duration : 3200;
    const maxToasts = Number.isInteger(opts.maxToasts) && opts.maxToasts > 0 ? opts.maxToasts : 5;

    let stack = document.querySelector('.mono-toast-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.className = 'mono-toast-stack';
      stack.setAttribute('role', 'status');
      stack.setAttribute('aria-live', 'polite');
      document.body.appendChild(stack);
    }

    while (stack.children.length >= maxToasts) {
      stack.removeChild(stack.firstChild);
    }

    const toastEl = document.createElement('div');
    toastEl.className = 'mono-toast';
    if (level === 'ACTIVE' || level === 'OK') toastEl.classList.add('mono-toast--active');
    else if (level === 'WARN') toastEl.classList.add('mono-toast--accent');
    else if (level === 'ERR' || level === 'ERROR') toastEl.classList.add('mono-toast--danger');

    const prefixes = { INFO: '[INFO]', ACTIVE: '[OK]', OK: '[OK]', WARN: '[WARN]', ERR: '[ERR!]', ERROR: '[ERR!]' };
    toastEl.textContent = `${prefixes[level] || '[INFO]'} ${String(message)}`;
    stack.appendChild(toastEl);

    let timerId = null;
    const dismiss = () => {
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
      toastEl.remove();
    };

    if (duration > 0) {
      timerId = setTimeout(dismiss, duration);
    }
    return { element: toastEl, dismiss };
  }

  static confirm(options = {}) {
    if (typeof document === 'undefined' || !document.body) {
      return Promise.resolve(false);
    }
    const opts = options && typeof options === 'object' ? options : {};
    const title = opts.title || 'Confirm Action';
    const message = opts.message || 'Proceed with this action?';
    const confirmText = opts.confirmText || 'Confirm';
    const cancelText = opts.cancelText || 'Cancel';
    const danger = !!opts.danger;
    const prevFocus = document.activeElement || null;
    MonolithWeb._uid = (MonolithWeb._uid || 0) + 1;
    const dlgId = `mono-dlg-${MonolithWeb._uid}`;

    return new Promise((resolve) => {
      const dlg = document.createElement('dialog');
      dlg.className = 'mono-dialog';
      dlg.setAttribute('aria-labelledby', `${dlgId}-title`);
      dlg.setAttribute('aria-describedby', `${dlgId}-msg`);

      const head = document.createElement('div');
      head.className = 'mono-row';
      head.style.justifyContent = 'space-between';
      head.style.marginBottom = '10px';

      const titleEl = document.createElement('span');
      titleEl.id = `${dlgId}-title`;
      titleEl.className = 'mono-section-title';
      titleEl.textContent = title;

      const badge = document.createElement('span');
      badge.className = danger ? 'mono-badge mono-badge--danger' : 'mono-badge mono-badge--accent';
      badge.textContent = danger ? 'WARNING' : 'CONFIRM';

      head.appendChild(titleEl);
      head.appendChild(badge);

      const msgEl = document.createElement('p');
      msgEl.id = `${dlgId}-msg`;
      msgEl.style.fontSize = '12px';
      msgEl.style.color = 'var(--mono-text-secondary)';
      msgEl.style.margin = '0 0 14px';
      msgEl.textContent = message;

      const actions = document.createElement('div');
      actions.className = 'mono-row';
      actions.style.justifyContent = 'flex-end';

      const btnCancel = document.createElement('button');
      btnCancel.type = 'button';
      btnCancel.className = 'mono-btn';
      btnCancel.textContent = cancelText;

      const btnOk = document.createElement('button');
      btnOk.type = 'button';
      btnOk.className = danger ? 'mono-btn mono-btn-danger' : 'mono-btn mono-btn-primary';
      btnOk.textContent = confirmText;

      actions.appendChild(btnCancel);
      actions.appendChild(btnOk);
      dlg.appendChild(head);
      dlg.appendChild(msgEl);
      dlg.appendChild(actions);
      document.body.appendChild(dlg);

      let settled = false;
      const finish = (result) => {
        if (settled) return;
        settled = true;
        if (dlg.open) dlg.close();
        dlg.remove();
        if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus();
        resolve(result);
      };

      btnCancel.addEventListener('click', () => finish(false));
      btnOk.addEventListener('click', () => finish(true));
      dlg.addEventListener('cancel', (e) => {
        e.preventDefault();
        finish(false);
      });

      if (typeof dlg.showModal === 'function') dlg.showModal();
      else dlg.setAttribute('open', '');
    });
  }
}

if (typeof window !== 'undefined') window.MonolithWeb = MonolithWeb;
export { MonolithWeb };
export default MonolithWeb;
