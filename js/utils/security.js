import { DateUtils } from './date.js';

export class SecurityUtils {
  static escapeHtml(unsafe) {
    if (typeof unsafe !== 'string') return String(unsafe ?? '');
    return unsafe
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  static sanitizeInput(input, maxLength = 100) {
    if (typeof input !== 'string') return '';
    const trimmed = input.trim();
    const bounded = trimmed.length > maxLength ? trimmed.substring(0, maxLength) : trimmed;
    return bounded.replace(/[<>"'`]/g, '');
  }

  static validateDateString(dateString) {
    if (typeof dateString !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      return false;
    }
    const date = DateUtils.parseDateFromInput(dateString);
    if (Number.isNaN(date.getTime())) return false;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return date <= today;
  }

  /** Neutralize spreadsheet formula triggers before CSV quoting. */
  static escapeCsvCell(value) {
    const str = String(value ?? '');
    const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
  }
}
