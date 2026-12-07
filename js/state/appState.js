import { Database } from '../services/database.js';
import { DateUtils } from '../utils/date.js';

const DEFAULT_PROJECTS = [
  { name: 'Residential Building A', address: '' },
  { name: 'Commercial Complex B', address: '' }
];

const DEFAULT_TASKS = ['Plumbing', 'Framing', 'Electrical', 'Painting'];

export class AppState {
  constructor(onError = null) {
    this.shifts = [];
    this.projects = [];
    this.tasks = [];
    this.paymentPeriods = [];
    this.lists = [];
    this.theme = 'dark-theme';
    this.uiScale = 1;
    this.shiftsCache = null;
    this.cacheEnabled = true;

    const today = new Date();
    this.currentCalendarWeek = DateUtils.getWeekNumber(today);
    this.currentCalendarYear = DateUtils.getWeekYear(today);
    this.currentCalendarMonth = today.getMonth();
    this.selectedCalendarDate = today;
    this.showUnpaidWeeks = false;

    this.observers = [];
    this.db = new Database();
    this._onError = onError;
  }

  static normalizeTheme(theme) {
    if (theme === 'light-theme' || theme === 'professional-theme') {
      return 'light-theme';
    }
    return 'dark-theme';
  }

  static normalizeUiScale(scale) {
    const num = parseFloat(scale);
    if (!Number.isFinite(num)) return 1;
    return Math.round(Math.min(1.3, Math.max(0.85, num)) * 100) / 100;
  }

  async loadFromDatabase() {
    try {
      await this.db.init();

      const legacyShifts = localStorage.getItem('shifts');
      if (legacyShifts) {
        this.shifts = JSON.parse(legacyShifts) || [];
        this.projects = JSON.parse(localStorage.getItem('projects')) || DEFAULT_PROJECTS.slice();
        this.tasks = JSON.parse(localStorage.getItem('tasks')) || DEFAULT_TASKS.slice();
        this.paymentPeriods = JSON.parse(localStorage.getItem('paymentPeriods')) || [];
        this.lists = JSON.parse(localStorage.getItem('lists')) || [];
        this.theme = AppState.normalizeTheme(localStorage.getItem('theme'));

        this.validateData(false);
        await this.saveToDatabase();

        localStorage.removeItem('shifts');
        localStorage.removeItem('projects');
        localStorage.removeItem('tasks');
        localStorage.removeItem('paymentPeriods');
        localStorage.removeItem('lists');
      } else {
        this.shifts = await this.getFromDatabase('shifts', []);
        this.projects = await this.getFromDatabase('projects', DEFAULT_PROJECTS.slice());
        this.tasks = await this.getFromDatabase('tasks', DEFAULT_TASKS.slice());
        this.paymentPeriods = await this.getFromDatabase('paymentPeriods', []);
        this.lists = await this.getFromDatabase('lists', []);

        const savedTheme = await this.getFromDatabase('theme', null);
        if (savedTheme) {
          this.theme = AppState.normalizeTheme(savedTheme);
        } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
          this.theme = 'light-theme';
        } else {
          this.theme = 'dark-theme';
        }

        const savedScale = await this.getFromDatabase('uiScale', 1);
        this.uiScale = AppState.normalizeUiScale(savedScale);

        this.validateData(true);
      }

      return true;
    } catch (error) {
      console.error('Failed to load database:', error);
      this.reportError('Failed to load data. Starting with empty state.');
      return false;
    }
  }

  async getFromDatabase(key, defaultValue = []) {
    try {
      const item = await this.db.getItem(key);
      if (item === undefined || item === null) return defaultValue;
      return item;
    } catch (error) {
      console.error(`Failed to read "${key}" from IndexedDB:`, error);
      return defaultValue;
    }
  }

  saveToDatabase() {
    return this.db.enqueueWrite(async () => {
      try {
        await this.db.setItem('shifts', this.shifts);
        await this.db.setItem('projects', this.projects);
        await this.db.setItem('tasks', this.tasks);
        await this.db.setItem('paymentPeriods', this.paymentPeriods);
        await this.db.setItem('lists', this.lists);
        await this.db.setItem('theme', this.theme);
        await this.db.setItem('uiScale', this.uiScale);
        return true;
      } catch (error) {
        console.error('IndexedDB write error:', error);
        this.reportError('Error saving data to IndexedDB. Your changes may not be saved.');
        return false;
      }
    });
  }

  validateData(persistIfCleaned = true) {
    const validShifts = [];
    let removedCount = 0;

    for (const shift of this.shifts) {
      if (!shift || !shift.id || !shift.date || !shift.project || !shift.task) {
        removedCount++;
        continue;
      }
      const parsed = DateUtils.parseDateFromInput(shift.date);
      if (Number.isNaN(parsed.getTime())) {
        removedCount++;
        continue;
      }
      validShifts.push(shift);
    }

    if (removedCount > 0) {
      this.shifts = validShifts;
      this.shiftsCache = null;
      if (persistIfCleaned) {
        this.saveToDatabase();
      }
    }

    this.projects = (Array.isArray(this.projects) ? this.projects : []).map((p) =>
      typeof p === 'string' ? { name: p, address: '' } : { name: String(p.name || ''), address: String(p.address || '') }
    ).filter((p) => p.name);

    this.tasks = (Array.isArray(this.tasks) ? this.tasks : []).map(String).filter(Boolean);
    this.projects.sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
    this.tasks.sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
  }

  invalidateCache(notify = false) {
    this.shiftsCache = null;
    if (notify) {
      this.notifyObservers();
    }
  }

  addObserver(callback) {
    this.observers.push(callback);
  }

  removeObserver(callback) {
    const index = this.observers.indexOf(callback);
    if (index > -1) {
      this.observers.splice(index, 1);
    }
  }

  notifyObservers() {
    this.observers.forEach((callback) => callback());
  }

  reportError(message) {
    if (typeof this._onError === 'function') {
      this._onError(message);
    }
  }

  static generateShiftId(shifts) {
    if (!shifts || shifts.length === 0) return 1;
    let maxId = 0;
    for (const s of shifts) {
      if ((s.id || 0) > maxId) maxId = s.id;
    }
    return maxId + 1;
  }
}
