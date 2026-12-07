import { SecurityUtils } from '../utils/security.js';
import { HapticUtils } from '../utils/haptics.js';
import { DateUtils } from '../utils/date.js';
import { Feedback } from './feedback.js';

export class SettingsView {
  constructor({ state, paymentCalculator, callbacks }) {
    this.state = state;
    this.paymentCalculator = paymentCalculator;
    this.callbacks = callbacks;

    this.themeOptions = document.querySelectorAll('.theme-option');
    this.uiScaleRange = document.getElementById('uiScaleRange');
    this.uiScaleBadge = document.getElementById('uiScaleBadge');
    this.resetUiScaleBtn = document.getElementById('resetUiScaleBtn');
    this.scalePresetBtns = document.querySelectorAll('.scale-preset-btn');
    this.addProjectForm = document.getElementById('addProjectForm');
    this.newProject = document.getElementById('newProject');
    this.newProjectAddress = document.getElementById('newProjectAddress');
    this.projectsList = document.getElementById('projectsList');

    this.addTaskForm = document.getElementById('addTaskForm');
    this.newTask = document.getElementById('newTask');
    this.tasksList = document.getElementById('tasksList');

    this.rebuildCacheBtn = document.getElementById('rebuildCacheSettingsBtn');
    this.clearCacheBtn = document.getElementById('clearCacheSettingsBtn');
    this.exportDataBtn = document.getElementById('exportDataBtn');
    this.importDataBtn = document.getElementById('importDataBtn');
    this.importFileInput = document.getElementById('importFileInput');
    this.exportCsvBtn = document.getElementById('exportCsvBtn');

    this._bindEvents();
  }

  _bindEvents() {
    this.themeOptions.forEach((btn) => {
      btn.addEventListener('click', () => {
        const theme = btn.getAttribute('data-theme');
        if (theme) this.callbacks.onThemeChange(theme);
      });
    });

    if (this.uiScaleRange) {
      this.uiScaleRange.addEventListener('input', () => {
        this.callbacks.onUiScaleChange(this.uiScaleRange.value);
      });
    }

    this.scalePresetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const scale = btn.getAttribute('data-scale');
        if (scale) this.callbacks.onUiScaleChange(scale);
      });
    });

    if (this.resetUiScaleBtn) {
      this.resetUiScaleBtn.addEventListener('click', () => {
        this.callbacks.onUiScaleChange(1);
      });
    }

    this.addProjectForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.addProject();
    });

    this.addTaskForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.addTask();
    });

    this.projectsList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-remove-project]');
      if (!btn) return;
      this.removeProject(btn.getAttribute('data-remove-project'));
    });

    this.tasksList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-remove-task]');
      if (!btn) return;
      this.removeTask(btn.getAttribute('data-remove-task'));
    });

    this.rebuildCacheBtn.addEventListener('click', () => {
      this.state.invalidateCache(false);
      this.paymentCalculator.invalidateCache();
      this.callbacks.onDataChanged();
      Feedback.showToast('Cache rebuilt successfully!', 'success');
    });

    this.clearCacheBtn.addEventListener('click', () => {
      this.state.shiftsCache = null;
      this.paymentCalculator.invalidateCache();
      this.callbacks.onDataChanged();
      Feedback.showToast('Cache cleared!', 'info');
    });

    this.exportDataBtn.addEventListener('click', () => this.exportData());
    this.exportCsvBtn.addEventListener('click', () => this.exportCsv());
    this.importDataBtn.addEventListener('click', () => this.importFileInput.click());
    this.importFileInput.addEventListener('change', (e) => this.handleImportFile(e));
  }

  syncThemeUI(theme) {
    this.themeOptions.forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-theme') === theme);
    });
  }

  syncUiScaleUI(scale) {
    if (this.uiScaleRange) {
      this.uiScaleRange.value = String(scale);
    }
    if (this.uiScaleBadge) {
      this.uiScaleBadge.textContent = `${Math.round(scale * 100)}%`;
    }
    this.scalePresetBtns.forEach((btn) => {
      const btnScale = parseFloat(btn.getAttribute('data-scale'));
      btn.classList.toggle('is-active', Math.abs(btnScale - scale) < 0.001);
    });
  }

  renderProjects() {
    const sorted = [...this.state.projects].sort((a, b) =>
      a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })
    );

    if (sorted.length === 0) {
      this.projectsList.innerHTML = `<div class="mono-empty">No projects configured.</div>`;
      return;
    }

    this.projectsList.innerHTML = sorted
      .map(
        (project) => `
        <div class="settings-item">
          <div class="settings-item-info">
            <div class="settings-item-name">${SecurityUtils.escapeHtml(project.name)}</div>
            ${
              project.address
                ? `<div class="settings-item-sub"><i class="fas fa-map-marker-alt" aria-hidden="true"></i> ${SecurityUtils.escapeHtml(project.address)}</div>`
                : ''
            }
          </div>
          <button type="button" class="mono-btn mono-btn--sm mono-btn-danger" data-remove-project="${SecurityUtils.escapeHtml(project.name)}">
            Remove
          </button>
        </div>
      `
      )
      .join('');
  }

  renderTasks() {
    const sorted = [...this.state.tasks].sort((a, b) =>
      a.localeCompare(b, 'en', { sensitivity: 'base' })
    );

    if (sorted.length === 0) {
      this.tasksList.innerHTML = `<div class="mono-empty">No tasks configured.</div>`;
      return;
    }

    this.tasksList.innerHTML = sorted
      .map(
        (task) => `
        <div class="settings-item">
          <div class="settings-item-info">
            <div class="settings-item-name">${SecurityUtils.escapeHtml(task)}</div>
          </div>
          <button type="button" class="mono-btn mono-btn--sm mono-btn-danger" data-remove-task="${SecurityUtils.escapeHtml(task)}">
            Remove
          </button>
        </div>
      `
      )
      .join('');
  }

  addProject() {
    const name = SecurityUtils.sanitizeInput(this.newProject.value.trim(), 50);
    const address = SecurityUtils.sanitizeInput(this.newProjectAddress.value.trim(), 100);

    if (!name) {
      Feedback.showToast('Please enter a project name.', 'error');
      return;
    }
    if (this.state.projects.some((p) => p.name === name)) {
      Feedback.showToast('This project already exists.', 'warn');
      return;
    }

    this.state.projects.push({ name, address });
    this.state.projects.sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
    this.state.saveToDatabase();

    this.renderProjects();
    this.callbacks.onCatalogsChanged();
    this.newProject.value = '';
    this.newProjectAddress.value = '';
    HapticUtils.success();
    Feedback.showToast('Project added.', 'success');
  }

  removeProject(projectName) {
    Feedback.confirm(
      'Remove Project',
      `Remove "${projectName}" from the selection list? Existing shifts will retain this project name.`,
      () => {
        this.state.projects = this.state.projects.filter((p) => p.name !== projectName);
        this.state.saveToDatabase();
        this.renderProjects();
        this.callbacks.onCatalogsChanged();
        HapticUtils.deleteFeedback();
        Feedback.showToast('Project removed.', 'success');
      },
      'Remove',
      true
    );
  }

  addTask() {
    const taskName = SecurityUtils.sanitizeInput(this.newTask.value.trim(), 50);
    if (!taskName) {
      Feedback.showToast('Please enter a task name.', 'error');
      return;
    }
    if (this.state.tasks.includes(taskName)) {
      Feedback.showToast('This task already exists.', 'warn');
      return;
    }

    this.state.tasks.push(taskName);
    this.state.tasks.sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
    this.state.saveToDatabase();

    this.renderTasks();
    this.callbacks.onCatalogsChanged();
    this.newTask.value = '';
    HapticUtils.success();
    Feedback.showToast('Task added.', 'success');
  }

  removeTask(taskName) {
    const inUseCount = this.state.shifts.filter((s) => s.task === taskName).length;
    const performDelete = () => {
      this.state.tasks = this.state.tasks.filter((t) => t !== taskName);
      this.state.saveToDatabase();
      this.renderTasks();
      this.callbacks.onCatalogsChanged();
      HapticUtils.deleteFeedback();
      Feedback.showToast('Task removed.', 'success');
    };

    if (inUseCount > 0) {
      Feedback.confirm(
        'Task in Use',
        `"${taskName}" is used in ${inUseCount} shift(s). Remove from task list anyway?`,
        performDelete,
        'Remove',
        true
      );
    } else {
      performDelete();
    }
  }

  exportData() {
    const data = {
      shifts: this.state.shifts,
      projects: this.state.projects,
      tasks: this.state.tasks,
      lists: this.state.lists,
      paymentPeriods: this.state.paymentPeriods,
      exportDate: new Date().toISOString(),
      version: '2.2.0'
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shift-tracker-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    Feedback.showToast('JSON backup downloaded.', 'success');
  }

  exportCsv() {
    if (this.state.shifts.length === 0) {
      Feedback.showToast('No shifts to export.', 'info');
      return;
    }

    const sortedShifts = [...this.state.shifts].sort((a, b) =>
      DateUtils.compareDateStrings(a.date, b.date)
    );

    const rows = ['Date,Project,Task,Notes'];
    for (const shift of sortedShifts) {
      rows.push(
        [
          SecurityUtils.escapeCsvCell(shift.date),
          SecurityUtils.escapeCsvCell(shift.project),
          SecurityUtils.escapeCsvCell(shift.task),
          SecurityUtils.escapeCsvCell(shift.notes || '')
        ].join(',')
      );
    }

    const blob = new Blob([rows.join('\n') + '\n'], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shift_tracker_export_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    Feedback.showToast('CSV exported.', 'success');
  }

  handleImportFile(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (
          !Array.isArray(data.shifts) ||
          !Array.isArray(data.projects) ||
          !Array.isArray(data.tasks) ||
          !Array.isArray(data.paymentPeriods)
        ) {
          throw new Error('Invalid backup schema');
        }

        Feedback.confirm(
          'Restore Backup',
          'This will replace all current shifts, projects, tasks, lists, and payment periods. Continue?',
          async () => {
            this.state.shifts = data.shifts.map((s) => ({
              ...s,
              project: SecurityUtils.sanitizeInput(String(s.project || ''), 100),
              task: SecurityUtils.sanitizeInput(String(s.task || ''), 100),
              notes: SecurityUtils.sanitizeInput(String(s.notes || ''), 500),
              date: String(s.date || '')
            }));

            this.state.projects = data.projects.map((p) => {
              if (typeof p === 'string') {
                return { name: SecurityUtils.sanitizeInput(p, 50), address: '' };
              }
              return {
                name: SecurityUtils.sanitizeInput(String(p.name || ''), 50),
                address: SecurityUtils.sanitizeInput(String(p.address || ''), 100)
              };
            });

            this.state.tasks = data.tasks.map((t) => SecurityUtils.sanitizeInput(String(t), 50));
            this.state.paymentPeriods = data.paymentPeriods.map((p) => ({
              ...p,
              amount: parseFloat(p.amount) || 0,
              description: SecurityUtils.sanitizeInput(String(p.description || ''), 200),
              startDate: String(p.startDate || ''),
              endDate: String(p.endDate || ''),
              status: p.status === 'paid' ? 'paid' : 'pending'
            }));

            this.state.lists = Array.isArray(data.lists)
              ? data.lists.map((item) => ({
                  ...item,
                  text: SecurityUtils.sanitizeInput(String(item.text || ''), 200),
                  project: SecurityUtils.sanitizeInput(String(item.project || ''), 100)
                }))
              : [];

            this.state.validateData(false);
            await this.state.saveToDatabase();
            this.state.invalidateCache(false);
            this.paymentCalculator.invalidateCache();

            this.renderProjects();
            this.renderTasks();
            this.callbacks.onCatalogsChanged();
            this.callbacks.onDataChanged();
            Feedback.showToast('Data restored successfully!', 'success');
          },
          'Restore',
          true
        );
      } catch (error) {
        console.error('Import error:', error);
        Feedback.showToast('Invalid JSON backup file.', 'error');
      } finally {
        event.target.value = '';
      }
    };
    reader.readAsText(file);
  }
}
