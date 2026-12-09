import MonolithWeb from '../vendor/monolith/monolith.mjs';
import { DateUtils } from './utils/date.js';
import { SecurityUtils } from './utils/security.js';
import { HapticUtils } from './utils/haptics.js';
import { AppState } from './state/appState.js';
import { PaymentCalculator } from './state/paymentCalculator.js';
import { Feedback } from './ui/feedback.js';
import { ShiftsView } from './ui/shiftsView.js';
import { ListsView } from './ui/listsView.js';
import { SummaryView } from './ui/summaryView.js';
import { SettingsView } from './ui/settingsView.js';
import { ModalsController } from './ui/modals.js';

export class ShiftTrackerApp {
  constructor() {
    this.state = new AppState((msg) => Feedback.showToast(msg, 'error'));
    this.paymentCalculator = new PaymentCalculator(this.state);

    this.loadingOverlay = document.getElementById('loadingOverlay');
    this.telemetryWeekStats = document.getElementById('telemetryWeekStats');
    this.sidebarWeekShifts = document.getElementById('sidebarWeekShifts');
    this.sidebarWeekPaid = document.getElementById('sidebarWeekPaid');
    this.sidebarPaidBar = document.getElementById('sidebarPaidBar');

    this.navButtons = document.querySelectorAll('[data-tab]');
    this.viewPanes = {
      shifts: document.getElementById('shiftsTab'),
      lists: document.getElementById('listsTab'),
      summary: document.getElementById('summaryTab'),
      settings: document.getElementById('settingsTab')
    };

    const sharedCallbacks = {
      onDataChanged: () => this.refreshAll(),
      onCatalogsChanged: () => this.updateSelects(),
      onListsChanged: () => this.shiftsView.renderCalendarShifts(),
      onEditShift: (id) => this.modals.openEditShiftModal(id),
      onDeleteShift: (id) => this.deleteShift(id),
      onOpenPayments: () => this.modals.openPaymentModal(),
      onOpenProjectList: (project) => {
        this.switchTab('lists');
        this.listsView.listFilterProject.value = project;
        this.listsView.render();
      },
      onThemeChange: (theme) => this.setTheme(theme),
      onUiScaleChange: (scale) => this.setUiScale(scale)
    };

    this.shiftsView = new ShiftsView({
      state: this.state,
      paymentCalculator: this.paymentCalculator,
      callbacks: sharedCallbacks
    });

    this.listsView = new ListsView({
      state: this.state,
      callbacks: sharedCallbacks
    });

    this.summaryView = new SummaryView({
      state: this.state,
      paymentCalculator: this.paymentCalculator,
      shiftsView: this.shiftsView,
      callbacks: sharedCallbacks
    });

    this.settingsView = new SettingsView({
      state: this.state,
      paymentCalculator: this.paymentCalculator,
      callbacks: sharedCallbacks
    });

    this.modals = new ModalsController({
      state: this.state,
      paymentCalculator: this.paymentCalculator,
      callbacks: sharedCallbacks
    });

    this._bindGlobalControls();
    this.init();
  }

  _bindGlobalControls() {
    document.getElementById('headerNewShiftBtn').addEventListener('click', () => {
      this.modals.openNewShiftModal();
    });
    document.getElementById('mobileAddShiftBtn').addEventListener('click', () => {
      this.modals.openNewShiftModal();
    });
    document.getElementById('emptyAddShiftBtn').addEventListener('click', () => {
      this.modals.openNewShiftModal();
    });

    document.getElementById('headerPaymentsBtn').addEventListener('click', () => {
      this.modals.openPaymentModal();
    });
    document.getElementById('calendarPaymentBtn').addEventListener('click', () => {
      this.modals.openPaymentModal();
    });

    document.getElementById('headerThemeBtn').addEventListener('click', () => {
      const nextTheme = this.state.theme === 'dark-theme' ? 'light-theme' : 'dark-theme';
      this.setTheme(nextTheme);
    });

    document.getElementById('refreshBtn').addEventListener('click', () => {
      location.reload();
    });

    document.getElementById('prevWeekBtn').addEventListener('click', () => this.goToPrevWeek());
    document.getElementById('nextWeekBtn').addEventListener('click', () => this.goToNextWeek());
    document.getElementById('todayBtn').addEventListener('click', () => this.goToToday());
    document
      .getElementById('closeDayDetailsCard')
      .addEventListener('click', () => this.shiftsView.closeDayDetails());

    this.navButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const tabName = btn.getAttribute('data-tab');
        if (tabName) this.switchTab(tabName);
      });
    });

    document.addEventListener('keydown', (event) => {
      const hasOpenDialog = Boolean(document.querySelector('dialog[open]'));
      if (hasOpenDialog) return;

      const activeEl = document.activeElement;
      const isInputFocused =
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          activeEl.isContentEditable);

      if (isInputFocused || event.ctrlKey || event.altKey || event.metaKey) return;

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        this.goToPrevWeek();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        this.goToNextWeek();
      } else if (event.key === 't' || event.key === 'T') {
        event.preventDefault();
        this.goToToday();
      } else if (event.key === 'n' || event.key === 'N') {
        event.preventDefault();
        this.modals.openNewShiftModal();
      } else if (event.key === '1') {
        event.preventDefault();
        this.switchTab('shifts');
      } else if (event.key === '2') {
        event.preventDefault();
        this.switchTab('lists');
      } else if (event.key === '3') {
        event.preventDefault();
        this.switchTab('summary');
      } else if (event.key === '4') {
        event.preventDefault();
        this.switchTab('settings');
      }
    });
  }

  async init() {
    this.loadingOverlay.classList.add('is-active');
    try {
      await this.state.loadFromDatabase();
      this.setTheme(this.state.theme, false);
      this.setUiScale(this.state.uiScale, false);

      const today = new Date();
      this.state.selectedCalendarDate = today;
      this.state.currentCalendarWeek = DateUtils.getWeekNumber(today);
      this.state.currentCalendarYear = DateUtils.getWeekYear(today);
      this.state.currentCalendarMonth = today.getMonth();

      this.updateSelects();
      this.settingsView.renderProjects();
      this.settingsView.renderTasks();
      this.listsView.render();
      this.shiftsView.initWeather();
      this.refreshAll();
    } catch (error) {
      console.error('Initialization failed:', error);
      Feedback.showToast('Initialization error occurred.', 'error');
    } finally {
      this.loadingOverlay.classList.remove('is-active');
    }
  }

  setTheme(theme, persist = true) {
    const normalized = AppState.normalizeTheme(theme);
    document.body.classList.remove('dark-theme', 'light-theme', 'professional-theme');
    document.body.classList.add(normalized);
    const themeColorMeta = document.getElementById('themeColorMeta');
    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', normalized === 'light-theme' ? '#FFFFFF' : '#13161D');
    }
    this.state.theme = normalized;
    this.settingsView.syncThemeUI(normalized);
    if (persist) {
      this.state.saveToDatabase();
    }
    this.summaryView.refreshChartTheme();
  }

  setUiScale(scale, persist = true) {
    const normalized = AppState.normalizeUiScale(scale);
    document.documentElement.style.setProperty('--ui-scale', String(normalized));
    this.state.uiScale = normalized;
    this.settingsView.syncUiScaleUI(normalized);
    if (persist) {
      this.state.saveToDatabase();
    }
  }

  updateSelects() {
    const projectSelects = [
      document.getElementById('projectSelect'),
      document.getElementById('editProjectSelect'),
      document.getElementById('summaryFilterProject'),
      document.getElementById('listFilterProject')
    ].filter(Boolean);

    const activeProjects = new Set(this.state.projects.map((p) => p.name));
    this.state.shifts.forEach((s) => {
      if (s.project) activeProjects.add(s.project);
    });

    const sortedProjects = [...activeProjects].sort((a, b) =>
      a.localeCompare(b, 'en', { sensitivity: 'base' })
    );

    projectSelects.forEach((select) => {
      const currentValue = select.value;
      const isFilter = select.id.includes('Filter');
      select.innerHTML =
        (isFilter ? '<option value="All">All Projects</option>' : '<option value="">Select Project</option>') +
        sortedProjects
          .map(
            (p) =>
              `<option value="${SecurityUtils.escapeHtml(p)}">${SecurityUtils.escapeHtml(p)}</option>`
          )
          .join('');

      if (currentValue && (sortedProjects.includes(currentValue) || (isFilter && currentValue === 'All'))) {
        select.value = currentValue;
      } else if (isFilter) {
        select.value = 'All';
      }
    });

    const taskSelects = [
      document.getElementById('taskSelect'),
      document.getElementById('editTaskSelect'),
      document.getElementById('summaryFilterTask')
    ].filter(Boolean);

    const activeTasks = new Set(this.state.tasks);
    this.state.shifts.forEach((s) => {
      if (s.task && s.task !== 'Custom') activeTasks.add(s.task);
    });

    const sortedTasks = [...activeTasks].sort((a, b) =>
      a.localeCompare(b, 'en', { sensitivity: 'base' })
    );

    taskSelects.forEach((select) => {
      const currentValue = select.value;
      const isFilter = select.id.includes('Filter');
      select.innerHTML =
        (isFilter ? '<option value="All">All Tasks</option>' : '<option value="">Select Task</option>') +
        sortedTasks
          .map(
            (t) =>
              `<option value="${SecurityUtils.escapeHtml(t)}">${SecurityUtils.escapeHtml(t)}</option>`
          )
          .join('') +
        (isFilter ? '' : '<option value="Custom">Custom</option>');

      if (
        currentValue &&
        (sortedTasks.includes(currentValue) ||
          (isFilter && currentValue === 'All') ||
          (!isFilter && currentValue === 'Custom'))
      ) {
        select.value = currentValue;
      } else if (isFilter) {
        select.value = 'All';
      }
    });
  }

  refreshAll() {
    this.shiftsView.renderCalendarWeek();
    this.shiftsView.renderCalendarShifts();
    this.summaryView.update();
    this.updateTelemetryAndSidebar();

    if (
      this.shiftsView.dayDetailsCard.classList.contains('is-open') &&
      this.state.selectedCalendarDate &&
      this.state.selectedCalendarDate.getTime() > 0
    ) {
      const d = this.state.selectedCalendarDate;
      this.shiftsView.openDayDetails(d.getFullYear(), d.getMonth(), d.getDate());
    }
  }

  updateTelemetryAndSidebar() {
    const cached = this.paymentCalculator.getCachedShifts();
    const weekShifts = cached.filter(
      (s) => s._weekNumber === this.state.currentCalendarWeek && s._year === this.state.currentCalendarYear
    );
    const paidAmount = this.paymentCalculator.calculateWeeklyPaidAmount(
      this.state.currentCalendarWeek,
      this.state.currentCalendarYear
    );

    const paidDaysCount = new Set(
      weekShifts.filter((s) => this.paymentCalculator.isDatePaid(s.date)).map((s) => s.date)
    ).size;
    const totalDaysCount = new Set(weekShifts.map((s) => s.date)).size;
    const unpaidDaysCount = Math.max(0, totalDaysCount - paidDaysCount);

    const formattedPaid = Feedback.formatCurrency(paidAmount);
    if (this.telemetryWeekStats) {
      this.telemetryWeekStats.textContent = `W${this.state.currentCalendarWeek} · ${weekShifts.length} ${
        weekShifts.length === 1 ? 'SHIFT' : 'SHIFTS'
      } · ${formattedPaid} PAID`;
    }
    if (this.sidebarWeekShifts) {
      this.sidebarWeekShifts.textContent = String(weekShifts.length);
    }
    if (this.sidebarWeekPaid) {
      this.sidebarWeekPaid.textContent = formattedPaid;
    }
    if (this.sidebarPaidBar) {
      MonolithWeb.renderSegmentedBar(
        this.sidebarPaidBar,
        [
          { value: paidDaysCount, color: 'var(--mono-active)' },
          { value: unpaidDaysCount, color: 'var(--mono-accent)' }
        ],
        Math.max(1, totalDaysCount)
      );
    }
  }

  deleteShift(shiftId) {
    const index = this.state.shifts.findIndex((s) => s.id === shiftId);
    if (index === -1) return;

    const [deletedShift] = this.state.shifts.splice(index, 1);
    this.state.saveToDatabase();
    this.state.invalidateCache(false);
    this.paymentCalculator.invalidateCache();

    this.refreshAll();
    HapticUtils.deleteFeedback();

    Feedback.showUndoToast('Shift deleted', () => {
      this.state.shifts.push(deletedShift);
      this.state.saveToDatabase();
      this.state.invalidateCache(false);
      this.paymentCalculator.invalidateCache();
      this.refreshAll();
      Feedback.showToast('Shift restored!', 'success');
    });
  }

  goToPrevWeek() {
    this.state.currentCalendarWeek--;
    if (this.state.currentCalendarWeek < 1) {
      this.state.currentCalendarYear--;
      this.state.currentCalendarWeek = DateUtils.getWeeksInYear(this.state.currentCalendarYear);
    }
    this.refreshAll();
  }

  goToNextWeek() {
    this.state.currentCalendarWeek++;
    const weeksInYear = DateUtils.getWeeksInYear(this.state.currentCalendarYear);
    if (this.state.currentCalendarWeek > weeksInYear) {
      this.state.currentCalendarYear++;
      this.state.currentCalendarWeek = 1;
    }
    this.refreshAll();
  }

  goToToday() {
    const today = new Date();
    this.state.selectedCalendarDate = today;
    this.state.currentCalendarWeek = DateUtils.getWeekNumber(today);
    this.state.currentCalendarYear = DateUtils.getWeekYear(today);
    this.shiftsView.closeDayDetails();
    this.refreshAll();
  }

  switchTab(tabName) {
    if (!this.viewPanes[tabName]) return;

    document.querySelectorAll('dialog[open]').forEach((dlg) => dlg.close());

    this.navButtons.forEach((btn) => {
      const isActive = btn.getAttribute('data-tab') === tabName;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
      btn.setAttribute('tabindex', isActive ? '0' : '-1');
    });

    Object.entries(this.viewPanes).forEach(([key, pane]) => {
      pane.classList.toggle('is-active', key === tabName);
    });

    if (tabName === 'lists') {
      this.listsView.render();
    } else if (tabName === 'summary') {
      this.summaryView.update();
    }
  }
}
