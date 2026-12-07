import { DateUtils } from '../utils/date.js';
import { SecurityUtils } from '../utils/security.js';
import { HapticUtils } from '../utils/haptics.js';
import { AppState } from '../state/appState.js';
import { Feedback } from './feedback.js';

export class ModalsController {
  constructor({ state, paymentCalculator, callbacks }) {
    this.state = state;
    this.paymentCalculator = paymentCalculator;
    this.callbacks = callbacks;

    this.newShiftDialog = document.getElementById('newShiftDialog');
    this.newShiftForm = document.getElementById('newShiftForm');
    this.shiftDate = document.getElementById('shiftDate');
    this.projectSelect = document.getElementById('projectSelect');
    this.taskSelect = document.getElementById('taskSelect');
    this.customTaskContainer = document.getElementById('customTaskContainer');
    this.customTaskInput = document.getElementById('customTaskInput');
    this.shiftNotes = document.getElementById('shiftNotes');
    this.dateError = document.getElementById('dateError');
    this.projectError = document.getElementById('projectError');
    this.taskError = document.getElementById('taskError');

    this.editShiftDialog = document.getElementById('editShiftDialog');
    this.editShiftForm = document.getElementById('editShiftForm');
    this.editShiftId = document.getElementById('editShiftId');
    this.editShiftDate = document.getElementById('editShiftDate');
    this.editProjectSelect = document.getElementById('editProjectSelect');
    this.editTaskSelect = document.getElementById('editTaskSelect');
    this.editCustomTaskContainer = document.getElementById('editCustomTaskContainer');
    this.editCustomTaskInput = document.getElementById('editCustomTaskInput');
    this.editShiftNotes = document.getElementById('editShiftNotes');
    this.editDateError = document.getElementById('editDateError');
    this.editProjectError = document.getElementById('editProjectError');
    this.editTaskError = document.getElementById('editTaskError');

    this.periodPaymentDialog = document.getElementById('periodPaymentDialog');
    this.quickWeekPayForm = document.getElementById('quickWeekPayForm');
    this.quickWeekAmount = document.getElementById('quickWeekAmount');
    this.addPeriodForm = document.getElementById('addPeriodForm');
    this.periodStartDate = document.getElementById('periodStartDate');
    this.periodEndDate = document.getElementById('periodEndDate');
    this.periodAmount = document.getElementById('periodAmount');
    this.periodDescription = document.getElementById('periodDescription');
    this.paymentPeriodsList = document.getElementById('paymentPeriodsList');

    this._bindEvents();
  }

  _bindEvents() {
    document.getElementById('closeNewShiftDialog').addEventListener('click', () => this.newShiftDialog.close());
    document.getElementById('cancelNewShiftBtn').addEventListener('click', () => this.newShiftDialog.close());
    document.getElementById('closeEditShiftDialog').addEventListener('click', () => this.editShiftDialog.close());
    document.getElementById('cancelEditShiftBtn').addEventListener('click', () => this.editShiftDialog.close());
    document.getElementById('closePeriodPaymentDialog').addEventListener('click', () => this.periodPaymentDialog.close());

    [this.newShiftDialog, this.editShiftDialog, this.periodPaymentDialog].forEach((dlg) => {
      dlg.addEventListener('click', (e) => {
        if (e.target === dlg) dlg.close();
      });
      dlg.addEventListener('close', () => this.clearErrors());
    });

    this.taskSelect.addEventListener('change', () => {
      const isCustom = this.taskSelect.value === 'Custom';
      this.customTaskContainer.classList.toggle('is-open', isCustom);
      if (isCustom) this.customTaskInput.focus();
      else this.customTaskInput.value = '';
    });

    this.editTaskSelect.addEventListener('change', () => {
      const isCustom = this.editTaskSelect.value === 'Custom';
      this.editCustomTaskContainer.classList.toggle('is-open', isCustom);
      if (isCustom) this.editCustomTaskInput.focus();
      else this.editCustomTaskInput.value = '';
    });

    this.newShiftForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveNewShift();
    });

    this.editShiftForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.updateShift();
    });

    this.quickWeekPayForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.markCurrentWeekPaid();
    });

    this.addPeriodForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.addPaymentPeriod();
    });

    this.paymentPeriodsList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-action');
      const periodId = parseInt(btn.getAttribute('data-period-id'), 10);
      if (Number.isNaN(periodId)) return;

      if (action === 'edit') this.editPaymentPeriod(periodId);
      else if (action === 'save-edit') this.saveEditedPeriod(periodId);
      else if (action === 'cancel-edit') this.cancelEditPeriod(periodId);
      else if (action === 'delete') this.deletePaymentPeriod(periodId);
    });
  }

  openNewShiftModal() {
    this.clearErrors();
    this.shiftDate.value = DateUtils.formatDateForInput(new Date());
    if (!this.newShiftDialog.open) {
      this.newShiftDialog.showModal();
    }
  }

  openEditShiftModal(shiftId) {
    const shift = this.state.shifts.find((s) => s.id === shiftId);
    if (!shift) return;

    this.clearErrors();
    this.editShiftId.value = String(shift.id);
    this.editShiftDate.value = shift.date || '';
    this.editProjectSelect.value = shift.project || '';

    if (this.state.tasks.includes(shift.task)) {
      this.editTaskSelect.value = shift.task;
      this.editCustomTaskContainer.classList.remove('is-open');
      this.editCustomTaskInput.value = '';
    } else {
      this.editTaskSelect.value = 'Custom';
      this.editCustomTaskContainer.classList.add('is-open');
      this.editCustomTaskInput.value = shift.task || '';
    }

    this.editShiftNotes.value = shift.notes || '';
    if (!this.editShiftDialog.open) {
      this.editShiftDialog.showModal();
    }
  }

  openPaymentModal() {
    this.periodStartDate.value = '';
    this.periodEndDate.value = '';
    this.periodAmount.value = '';
    this.periodDescription.value = '';
    this.quickWeekAmount.value = '';
    this.renderPaymentPeriodsList();
    if (!this.periodPaymentDialog.open) {
      this.periodPaymentDialog.showModal();
    }
  }

  clearErrors() {
    document.querySelectorAll('.mono-error').forEach((el) => {
      el.textContent = '';
    });
    document.querySelectorAll('.mono-dialog .is-invalid').forEach((el) => {
      el.classList.remove('is-invalid');
    });
  }

  _validateShiftForm(date, project, task, customTask = '') {
    const errors = [];
    if (!date) {
      errors.push({ field: 'date', message: 'Date is required' });
    } else if (!SecurityUtils.validateDateString(date)) {
      errors.push({ field: 'date', message: 'Invalid date or date is in the future' });
    }
    if (!project) {
      errors.push({ field: 'project', message: 'Project is required' });
    }
    if (!task) {
      errors.push({ field: 'task', message: 'Task is required' });
    } else if (task === 'Custom' && !customTask.trim()) {
      errors.push({ field: 'task', message: 'Custom task is required' });
    }
    return errors;
  }

  _applyFormErrors(errors, map) {
    Feedback.showToast('Please fix the highlighted errors', 'error');
    for (const err of errors) {
      const target = map[err.field];
      if (!target) continue;
      target.errorEl.textContent = err.message;
      target.inputEl.classList.add('is-invalid');
    }
  }

  saveNewShift() {
    this.clearErrors();
    const date = this.shiftDate.value;
    const project = this.projectSelect.value;
    const taskVal = this.taskSelect.value;
    const customTask = this.customTaskInput.value;
    const notes = this.shiftNotes.value;

    const errors = this._validateShiftForm(date, project, taskVal, customTask);
    if (errors.length > 0) {
      this._applyFormErrors(errors, {
        date: { errorEl: this.dateError, inputEl: this.shiftDate },
        project: { errorEl: this.projectError, inputEl: this.projectSelect },
        task: {
          errorEl: this.taskError,
          inputEl: taskVal === 'Custom' && !customTask.trim() ? this.customTaskInput : this.taskSelect
        }
      });
      return;
    }

    if (this.state.shifts.length >= 1000) {
      Feedback.showToast('Maximum shift limit (1000) reached.', 'error');
      return;
    }

    const task =
      taskVal === 'Custom' ? SecurityUtils.sanitizeInput(customTask.trim(), 100) : taskVal;

    this.state.shifts.push({
      id: AppState.generateShiftId(this.state.shifts),
      date,
      project: SecurityUtils.sanitizeInput(project, 100),
      task,
      notes: SecurityUtils.sanitizeInput(notes, 500)
    });

    this.state.saveToDatabase();
    this.state.invalidateCache(false);
    this.paymentCalculator.invalidateCache();

    this.newShiftForm.reset();
    this.customTaskContainer.classList.remove('is-open');
    this.newShiftDialog.close();

    this.callbacks.onDataChanged();
    HapticUtils.success();
    Feedback.showToast('Shift added.', 'success');
  }

  updateShift() {
    this.clearErrors();
    const shiftId = parseInt(this.editShiftId.value, 10);
    const date = this.editShiftDate.value;
    const project = this.editProjectSelect.value;
    const taskVal = this.editTaskSelect.value;
    const customTask = this.editCustomTaskInput.value;
    const notes = this.editShiftNotes.value;

    const errors = this._validateShiftForm(date, project, taskVal, customTask);
    if (errors.length > 0) {
      this._applyFormErrors(errors, {
        date: { errorEl: this.editDateError, inputEl: this.editShiftDate },
        project: { errorEl: this.editProjectError, inputEl: this.editProjectSelect },
        task: {
          errorEl: this.editTaskError,
          inputEl:
            taskVal === 'Custom' && !customTask.trim()
              ? this.editCustomTaskInput
              : this.editTaskSelect
        }
      });
      return;
    }

    const index = this.state.shifts.findIndex((s) => s.id === shiftId);
    if (index === -1) return;

    const task =
      taskVal === 'Custom' ? SecurityUtils.sanitizeInput(customTask.trim(), 100) : taskVal;

    this.state.shifts[index] = {
      ...this.state.shifts[index],
      date,
      project: SecurityUtils.sanitizeInput(project, 100),
      task,
      notes: SecurityUtils.sanitizeInput(notes, 500)
    };

    this.state.saveToDatabase();
    this.state.invalidateCache(false);
    this.paymentCalculator.invalidateCache();

    this.editShiftDialog.close();
    this.callbacks.onDataChanged();
    HapticUtils.success();
    Feedback.showToast('Shift updated.', 'success');
  }

  renderPaymentPeriodsList() {
    const sorted = [...this.state.paymentPeriods].sort((a, b) =>
      DateUtils.compareDateStrings(b.startDate, a.startDate)
    );

    if (sorted.length === 0) {
      this.paymentPeriodsList.innerHTML = `<div class="mono-empty">No payment periods added yet.</div>`;
      return;
    }

    this.paymentPeriodsList.innerHTML = sorted
      .map((period) => {
        const isEditing = Boolean(period.editing);
        return `
          <div class="period-item">
            <div class="period-item-row">
              <div>
                <div class="period-dates">${DateUtils.formatDateForDisplay(period.startDate)} – ${DateUtils.formatDateForDisplay(period.endDate)}</div>
                <div class="period-desc">${SecurityUtils.escapeHtml(period.description || 'No description')}</div>
                <div class="period-amount">${Feedback.formatCurrency(period.amount)}</div>
              </div>
              <div class="mono-row">
                <button type="button" class="mono-btn mono-btn--sm mono-btn--icon" data-period-id="${period.id}" data-action="edit" aria-label="Edit period">
                  <i class="fas fa-pen" aria-hidden="true"></i>
                </button>
                <button type="button" class="mono-btn mono-btn--sm mono-btn--icon mono-btn-danger" data-period-id="${period.id}" data-action="delete" aria-label="Delete period">
                  <i class="fas fa-trash" aria-hidden="true"></i>
                </button>
              </div>
            </div>
            <div class="period-edit-form ${isEditing ? 'is-open' : ''}">
              <div class="mono-field">
                <label class="mono-label">Payment Amount</label>
                <div class="mono-input-group">
                  <span class="mono-input-addon">$</span>
                  <input type="number" id="edit-amount-${period.id}" class="mono-input" value="${period.amount}" step="0.01" min="0">
                </div>
              </div>
              <div class="mono-field">
                <label class="mono-label">Description</label>
                <input type="text" id="edit-description-${period.id}" class="mono-input" value="${SecurityUtils.escapeHtml(period.description || '')}">
              </div>
              <div class="mono-row" style="justify-content: flex-end;">
                <button type="button" class="mono-btn mono-btn--sm" data-period-id="${period.id}" data-action="cancel-edit">Cancel</button>
                <button type="button" class="mono-btn mono-btn--sm mono-btn-primary" data-period-id="${period.id}" data-action="save-edit">Save</button>
              </div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  markCurrentWeekPaid() {
    const amount = parseFloat(this.quickWeekAmount.value);
    if (!amount || amount <= 0) {
      Feedback.showToast('Enter a valid payment amount.', 'error');
      return;
    }

    const weekRange = DateUtils.getWeekRange(
      this.state.currentCalendarYear,
      this.state.currentCalendarWeek
    );
    const startDate = DateUtils.formatDateForInput(weekRange.start);
    const endDate = DateUtils.formatDateForInput(weekRange.end);

    if (this.paymentCalculator.hasOverlappingPeriod(startDate, endDate)) {
      Feedback.showToast('This week overlaps an existing payment period.', 'error');
      return;
    }

    this.state.paymentPeriods.push({
      id: Date.now(),
      startDate,
      endDate,
      amount,
      description: `Week ${this.state.currentCalendarWeek} payment`,
      status: 'paid'
    });

    this.state.saveToDatabase();
    this.state.invalidateCache(false);
    this.paymentCalculator.invalidateCache();

    this.quickWeekAmount.value = '';
    this.renderPaymentPeriodsList();
    this.callbacks.onDataChanged();
    Feedback.showToast(`Week ${this.state.currentCalendarWeek} marked as paid.`, 'success');
  }

  addPaymentPeriod() {
    const startDate = this.periodStartDate.value;
    const endDate = this.periodEndDate.value;
    const amount = parseFloat(this.periodAmount.value);
    const description = this.periodDescription.value;

    if (!startDate || !endDate || !amount || amount <= 0) {
      Feedback.showToast('Fill start date, end date, and valid amount.', 'error');
      return;
    }

    if (DateUtils.compareDateStrings(startDate, endDate) > 0) {
      Feedback.showToast('Start date cannot be after end date.', 'error');
      return;
    }

    if (this.paymentCalculator.hasOverlappingPeriod(startDate, endDate)) {
      Feedback.showToast('Period overlaps an existing payment period.', 'error');
      return;
    }

    this.state.paymentPeriods.push({
      id: Date.now(),
      startDate,
      endDate,
      amount,
      description: SecurityUtils.sanitizeInput(description, 200),
      status: 'paid'
    });

    this.state.saveToDatabase();
    this.state.invalidateCache(false);
    this.paymentCalculator.invalidateCache();

    this.addPeriodForm.reset();
    this.renderPaymentPeriodsList();
    this.callbacks.onDataChanged();
    Feedback.showToast('Payment period added.', 'success');
  }

  editPaymentPeriod(periodId) {
    this.state.paymentPeriods.forEach((p) => {
      p.editing = p.id === periodId;
    });
    this.renderPaymentPeriodsList();
  }

  saveEditedPeriod(periodId) {
    const amountEl = document.getElementById(`edit-amount-${periodId}`);
    const descEl = document.getElementById(`edit-description-${periodId}`);
    const amount = parseFloat(amountEl?.value);
    if (!amount || amount <= 0) {
      Feedback.showToast('Enter a valid payment amount.', 'error');
      return;
    }

    const period = this.state.paymentPeriods.find((p) => p.id === periodId);
    if (!period) return;

    period.amount = amount;
    period.description = SecurityUtils.sanitizeInput(descEl?.value.trim() || '', 200);
    period.editing = false;

    this.state.saveToDatabase();
    this.state.invalidateCache(false);
    this.paymentCalculator.invalidateCache();

    this.renderPaymentPeriodsList();
    this.callbacks.onDataChanged();
    Feedback.showToast('Payment period updated.', 'success');
  }

  cancelEditPeriod(periodId) {
    const period = this.state.paymentPeriods.find((p) => p.id === periodId);
    if (period) {
      period.editing = false;
      this.renderPaymentPeriodsList();
    }
  }

  deletePaymentPeriod(periodId) {
    const index = this.state.paymentPeriods.findIndex((p) => p.id === periodId);
    if (index === -1) return;

    const [deleted] = this.state.paymentPeriods.splice(index, 1);
    this.state.saveToDatabase();
    this.state.invalidateCache(false);
    this.paymentCalculator.invalidateCache();

    this.renderPaymentPeriodsList();
    this.callbacks.onDataChanged();
    HapticUtils.deleteFeedback();

    Feedback.showUndoToast('Payment period deleted', () => {
      this.state.paymentPeriods.push(deleted);
      this.state.saveToDatabase();
      this.state.invalidateCache(false);
      this.paymentCalculator.invalidateCache();
      this.renderPaymentPeriodsList();
      this.callbacks.onDataChanged();
      Feedback.showToast('Payment period restored!', 'success');
    });
  }
}
