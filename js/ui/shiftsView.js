import { DateUtils } from '../utils/date.js';
import { SecurityUtils } from '../utils/security.js';
import { TaskMeta } from '../utils/tasks.js';
import { WeatherService } from '../services/weather.js';

export class ShiftsView {
  constructor({ state, paymentCalculator, callbacks }) {
    this.state = state;
    this.paymentCalculator = paymentCalculator;
    this.callbacks = callbacks;

    this.calendarTitle = document.getElementById('calendarTitle');
    this.calendarDays = document.getElementById('calendarDays');
    this.calendarWeeksList = document.getElementById('calendarWeeksList');
    this.calendarEmptyState = document.getElementById('calendarEmptyState');
    this.dayDetailsCard = document.getElementById('dayDetailsCard');
    this.dayDetailsTitle = document.getElementById('dayDetailsTitle');
    this.dayShiftsList = document.getElementById('dayShiftsList');
    this.weatherWidgetContainer = document.getElementById('weatherWidgetContainer');

    this._bindDelegation();
    this._bindSwipeGestures();
  }

  _bindDelegation() {
    const handleListClick = (e) => {
      const actionEl = e.target.closest('[data-action]');
      if (!actionEl) return;

      const action = actionEl.getAttribute('data-action');
      const id = parseInt(actionEl.getAttribute('data-id'), 10);

      if (action === 'edit-shift' && !Number.isNaN(id)) {
        e.stopPropagation();
        this.callbacks.onEditShift(id);
      } else if (action === 'delete-shift' && !Number.isNaN(id)) {
        e.stopPropagation();
        this.callbacks.onDeleteShift(id);
      } else if (action === 'open-payments') {
        this.callbacks.onOpenPayments();
      } else if (action === 'open-project-list') {
        const project = actionEl.getAttribute('data-project');
        if (project) this.callbacks.onOpenProjectList(project);
      }
    };

    this.calendarWeeksList.addEventListener('click', handleListClick);
    this.dayShiftsList.addEventListener('click', (e) => {
      const actionEl = e.target.closest('[data-action]');
      if (!actionEl) return;
      const action = actionEl.getAttribute('data-action');
      const id = parseInt(actionEl.getAttribute('data-id'), 10);
      if (action === 'edit-shift' && !Number.isNaN(id)) {
        e.stopPropagation();
        this.closeDayDetails();
        this.callbacks.onEditShift(id);
      } else if (action === 'delete-shift' && !Number.isNaN(id)) {
        e.stopPropagation();
        this.callbacks.onDeleteShift(id);
      }
    });
  }

  _bindSwipeGestures() {
    let startX = 0;
    let currentX = 0;
    let activeSwipeEl = null;
    let isSwiping = false;

    document.addEventListener(
      'touchstart',
      (e) => {
        const swipeable = e.target.closest('.swipeable-item');
        if (swipeable) {
          if (activeSwipeEl && activeSwipeEl !== swipeable) {
            activeSwipeEl.style.transform = 'translateX(0px)';
            activeSwipeEl.parentNode.classList.remove('swipe-open', 'is-swiping');
          }
          startX = e.touches[0].clientX;
          currentX = startX;
          activeSwipeEl = swipeable;
          activeSwipeEl.style.transition = 'none';
          isSwiping = false;
        } else if (activeSwipeEl) {
          activeSwipeEl.style.transform = 'translateX(0px)';
          activeSwipeEl.parentNode.classList.remove('swipe-open', 'is-swiping');
          activeSwipeEl = null;
        }
      },
      { passive: true }
    );

    document.addEventListener(
      'touchmove',
      (e) => {
        if (!activeSwipeEl) return;
        currentX = e.touches[0].clientX;
        const diffX = currentX - startX;

        if (Math.abs(diffX) > 10) {
          isSwiping = true;
          activeSwipeEl.parentNode.classList.add('is-swiping');
        }

        if (diffX > -100 && diffX < 100) {
          activeSwipeEl.style.transform = `translateX(${diffX}px)`;
        }
      },
      { passive: true }
    );

    document.addEventListener('touchend', () => {
      if (!activeSwipeEl) return;
      activeSwipeEl.style.transition = 'transform 0.2s ease-out';

      const diffX = currentX - startX;
      if (diffX < -50) {
        activeSwipeEl.style.transform = 'translateX(-84px)';
        activeSwipeEl.parentNode.classList.add('swipe-open');
      } else if (diffX > 50) {
        activeSwipeEl.style.transform = 'translateX(84px)';
        activeSwipeEl.parentNode.classList.add('swipe-open');
      } else {
        activeSwipeEl.style.transform = 'translateX(0px)';
        activeSwipeEl.parentNode.classList.remove('swipe-open', 'is-swiping');
        if (!isSwiping) {
          activeSwipeEl = null;
        }
      }
    });
  }

  initWeather() {
    this.weatherWidgetContainer.innerHTML = `
      <div class="weather-banner">
        <button type="button" class="weather-banner__btn" id="weatherLoadBtn">
          <span class="weather-banner__icon"><i class="fas fa-cloud-sun" aria-hidden="true"></i></span>
          <span class="weather-banner__info">
            <span class="weather-banner__desc" style="display: block;">Tap to load site weather</span>
            <span class="weather-banner__loc"><i class="fas fa-map-marker-alt" aria-hidden="true"></i> Uses device geolocation</span>
          </span>
          <span class="mono-badge">FETCH</span>
        </button>
      </div>
    `;

    const btn = document.getElementById('weatherLoadBtn');
    if (btn) {
      btn.addEventListener(
        'click',
        async () => {
          btn.disabled = true;
          btn.innerHTML = `
            <span class="weather-banner__icon"><i class="fas fa-spinner fa-spin" aria-hidden="true"></i></span>
            <span class="weather-banner__info">
              <span class="weather-banner__desc">Fetching forecast...</span>
            </span>
          `;
          const weatherData = await WeatherService.getWeather();
          if (weatherData) {
            this.renderWeather(weatherData);
          } else {
            btn.disabled = false;
            btn.innerHTML = `
              <span class="weather-banner__icon"><i class="fas fa-exclamation-circle" aria-hidden="true"></i></span>
              <span class="weather-banner__info">
                <span class="weather-banner__desc">Weather unavailable</span>
                <span class="weather-banner__loc">Location permission denied or offline</span>
              </span>
            `;
          }
        },
        { once: true }
      );
    }
  }

  renderWeather(data) {
    const icon = WeatherService.getWeatherIcon(data.code);
    const desc = WeatherService.getWeatherDesc(data.code);
    this.weatherWidgetContainer.innerHTML = `
      <div class="weather-banner">
        <div class="weather-banner__icon"><i class="fas ${icon}" aria-hidden="true"></i></div>
        <div class="weather-banner__info">
          <div class="weather-banner__desc">${SecurityUtils.escapeHtml(desc)}</div>
          <div class="weather-banner__loc"><i class="fas fa-map-marker-alt" aria-hidden="true"></i> ${SecurityUtils.escapeHtml(data.location)}</div>
        </div>
        <div class="weather-banner__temp">${data.temp}°C</div>
      </div>
    `;
  }

  renderCalendarWeek() {
    const weekRange = DateUtils.getWeekRange(
      this.state.currentCalendarYear,
      this.state.currentCalendarWeek
    );
    const headerMonthYear = DateUtils.getWeekHeaderMonthYear(
      this.state.currentCalendarYear,
      this.state.currentCalendarWeek
    );
    this.state.currentCalendarMonth = headerMonthYear.month;
    this.calendarTitle.textContent = headerMonthYear.label;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const cachedShifts = this.paymentCalculator.getCachedShifts();
    const weekShifts = cachedShifts.filter(
      (shift) =>
        shift._weekNumber === this.state.currentCalendarWeek &&
        shift._year === this.state.currentCalendarYear
    );

    this.calendarDays.innerHTML = '';
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const currentDate = new Date(weekRange.start);

    for (let i = 0; i < 7; i++) {
      const day = new Date(currentDate);
      const dayShifts = weekShifts.filter((shift) => {
        const sd = shift._parsedDate;
        return (
          sd.getDate() === day.getDate() &&
          sd.getMonth() === day.getMonth() &&
          sd.getFullYear() === day.getFullYear()
        );
      });

      const isToday =
        day.getDate() === today.getDate() &&
        day.getMonth() === today.getMonth() &&
        day.getFullYear() === today.getFullYear();

      const isSelected =
        this.state.selectedCalendarDate &&
        day.getDate() === this.state.selectedCalendarDate.getDate() &&
        day.getMonth() === this.state.selectedCalendarDate.getMonth() &&
        day.getFullYear() === this.state.selectedCalendarDate.getFullYear();

      const dayPaymentStatus = this.paymentCalculator.getDatePaymentStatus(
        DateUtils.formatDateForInput(day)
      );

      const dayBtn = document.createElement('button');
      dayBtn.type = 'button';
      dayBtn.className = 'calendar-day';
      if (isToday) {
        dayBtn.classList.add('is-today');
        dayBtn.setAttribute('aria-current', 'date');
      }
      if (isSelected) dayBtn.classList.add('is-active');
      if (dayShifts.length > 0) dayBtn.classList.add('has-shift');
      if (dayPaymentStatus === 'paid') dayBtn.classList.add('is-paid');
      if (i >= 5) dayBtn.classList.add('is-weekend');

      const isOpenForDay = isSelected && this.dayDetailsCard.classList.contains('is-open');
      dayBtn.setAttribute('aria-pressed', String(isOpenForDay));
      dayBtn.setAttribute(
        'aria-label',
        `${day.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}, ${dayShifts.length} shifts`
      );

      const dotClass =
        dayPaymentStatus === 'paid'
          ? 'mono-status-dot mono-status-dot--active'
          : dayShifts.length > 0
            ? 'mono-status-dot mono-status-dot--accent'
            : '';

      dayBtn.innerHTML = `
        <span class="day-name">${dayNames[i]}</span>
        <span class="day-num">${day.getDate()}</span>
        <span class="day-indicators">${dotClass ? `<span class="${dotClass}"></span>` : ''}</span>
      `;

      dayBtn.addEventListener('click', () => {
        const sameDate =
          this.state.selectedCalendarDate &&
          day.getDate() === this.state.selectedCalendarDate.getDate() &&
          day.getMonth() === this.state.selectedCalendarDate.getMonth() &&
          day.getFullYear() === this.state.selectedCalendarDate.getFullYear();

        if (sameDate && this.dayDetailsCard.classList.contains('is-open')) {
          this.closeDayDetails();
          dayBtn.classList.remove('is-active');
          dayBtn.setAttribute('aria-pressed', 'false');
          this.state.selectedCalendarDate = new Date(0);
        } else {
          this.state.selectedCalendarDate = day;
          this.calendarDays.querySelectorAll('.calendar-day').forEach((el) => {
            el.classList.remove('is-active');
            el.setAttribute('aria-pressed', 'false');
          });
          dayBtn.classList.add('is-active');
          dayBtn.setAttribute('aria-pressed', 'true');
          this.openDayDetails(day.getFullYear(), day.getMonth(), day.getDate());
        }
      });

      this.calendarDays.appendChild(dayBtn);
      currentDate.setDate(currentDate.getDate() + 1);
    }
  }

  renderCalendarShifts() {
    const cachedShifts = this.paymentCalculator.getCachedShifts();
    const weekShifts = cachedShifts.filter(
      (shift) =>
        shift._weekNumber === this.state.currentCalendarWeek &&
        shift._year === this.state.currentCalendarYear
    );

    const weekRange = DateUtils.getWeekRange(
      this.state.currentCalendarYear,
      this.state.currentCalendarWeek
    );

    const sortedShifts = [...weekShifts].sort((a, b) => DateUtils.compareDateStrings(a.date, b.date));

    const pendingProjects = [
      ...new Set(this.state.lists.filter((item) => !item.isCompleted).map((item) => item.project))
    ].sort();
    const todoCardsHTML = pendingProjects
      .map((project) => this.renderProjectToDoCard(project))
      .filter(Boolean)
      .join('');

    if (sortedShifts.length === 0 && todoCardsHTML === '') {
      this.calendarEmptyState.style.display = 'flex';
      this.calendarWeeksList.innerHTML = '';
      return;
    }

    this.calendarEmptyState.style.display = 'none';

    const startStr = DateUtils.formatDateForDisplay(DateUtils.formatDateForInput(weekRange.start));
    const endStr = DateUtils.formatDateForDisplay(DateUtils.formatDateForInput(weekRange.end));
    const isWeekPaid =
      weekShifts.length > 0 &&
      weekShifts.every((shift) => this.paymentCalculator.isDatePaid(shift.date));

    const weekSection = document.createElement('div');
    weekSection.className = 'week-section';
    weekSection.innerHTML = `
      <div class="week-header">
        <div class="week-title" title="Week ${this.state.currentCalendarWeek} (${startStr} - ${endStr})">
          WEEK ${this.state.currentCalendarWeek} · ${startStr} – ${endStr}
        </div>
        <button type="button" class="week-status-btn ${isWeekPaid ? 'status-paid' : 'status-pending'}" data-action="open-payments" title="Manage week payment">
          <i class="fas ${isWeekPaid ? 'fa-check-circle' : 'fa-clock'}" aria-hidden="true"></i>
          <span>${isWeekPaid ? 'Paid' : 'Pending'}</span>
        </button>
      </div>
      <div class="shifts-container">
        ${sortedShifts.map((shift) => this.renderShiftCard(shift)).join('')}
        ${todoCardsHTML}
      </div>
    `;

    this.calendarWeeksList.innerHTML = '';
    this.calendarWeeksList.appendChild(weekSection);
  }

  renderProjectToDoCard(project) {
    const pendingItems = this.state.lists.filter(
      (item) => item.project === project && !item.isCompleted
    );
    if (pendingItems.length === 0) return '';

    const escaped = SecurityUtils.escapeHtml(project);
    return `
      <button type="button" class="todo-summary-card" data-action="open-project-list" data-project="${escaped}">
        <span class="todo-summary-icon"><i class="fas fa-clipboard-check" aria-hidden="true"></i></span>
        <span class="todo-summary-info">
          <span class="todo-summary-project" style="display: block;">${escaped} · Checklist</span>
          <span class="todo-summary-text">${pendingItems.length} pending ${pendingItems.length === 1 ? 'item' : 'items'}</span>
        </span>
        <i class="fas fa-chevron-right" style="color: var(--mono-muted);" aria-hidden="true"></i>
      </button>
    `;
  }

  renderShiftCard(shift) {
    const shiftDate = DateUtils.parseDateFromInput(shift.date);
    const isPaid = this.paymentCalculator.getDatePaymentStatus(shift.date) === 'paid';
    const taskColorVar = TaskMeta.getColorVar(shift.task);
    const taskIcon = TaskMeta.getIcon(shift.task);

    const projectObj = this.state.projects.find((p) => p.name === shift.project);
    const hasAddress = projectObj && projectObj.address;
    const mapLink = hasAddress
      ? `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(projectObj.address)}"
            target="_blank"
            rel="noopener noreferrer"
            class="shift-map-link"
            title="Open site in Maps">
            <i class="fas fa-map-marker-alt" aria-hidden="true"></i>
            <span class="sr-only">Open in Maps</span>
         </a>`
      : '';

    return `
      <div class="swipeable-container">
        <div class="swipe-background">
          <button type="button" class="btn-delete-swipe" data-action="delete-shift" data-id="${shift.id}">
            <i class="fas fa-trash" aria-hidden="true"></i>
            <span>Delete</span>
          </button>
        </div>
        <div class="swipe-background-edit">
          <button type="button" class="btn-edit-swipe" data-action="edit-shift" data-id="${shift.id}">
            <i class="fas fa-edit" aria-hidden="true"></i>
            <span>Edit</span>
          </button>
        </div>
        <article class="shift-card swipeable-item" style="--task-color: var(${taskColorVar});">
          <div class="shift-date-box ${isPaid ? 'is-paid' : ''}">
            <span class="shift-day-number">${shiftDate.getDate()}</span>
            <span class="shift-day-name">${DateUtils.getDayName(shiftDate, 'short')}</span>
          </div>
          <div class="shift-body">
            <div class="shift-top-line">
              <span class="shift-project">${SecurityUtils.escapeHtml(shift.project)}</span>
              ${mapLink}
              <span class="shift-task-badge">
                <i class="fas ${taskIcon}" aria-hidden="true"></i>
                <span>${SecurityUtils.escapeHtml(shift.task || 'No Task')}</span>
              </span>
            </div>
            ${shift.notes ? `<div class="shift-notes">${SecurityUtils.escapeHtml(shift.notes)}</div>` : ''}
          </div>
          <div class="shift-card-actions">
            <button type="button" class="mono-btn mono-btn--sm mono-btn--icon" data-action="edit-shift" data-id="${shift.id}" aria-label="Edit shift" title="Edit shift">
              <i class="fas fa-pen" aria-hidden="true"></i>
            </button>
            <button type="button" class="mono-btn mono-btn--sm mono-btn--icon mono-btn-danger" data-action="delete-shift" data-id="${shift.id}" aria-label="Delete shift" title="Delete shift">
              <i class="fas fa-trash" aria-hidden="true"></i>
            </button>
          </div>
        </article>
      </div>
    `;
  }

  openDayDetails(year, month, day) {
    const date = new Date(year, month, day);
    const dateString = DateUtils.formatDateForInput(date);
    const dayShifts = this.paymentCalculator
      .getCachedShifts()
      .filter((shift) => shift.date === dateString);

    this.dayDetailsTitle.textContent = date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    if (dayShifts.length === 0) {
      this.dayShiftsList.innerHTML = `
        <div class="mono-empty">
          <i class="fas fa-calendar-plus" style="font-size: 20px;" aria-hidden="true"></i>
          <div>No shifts recorded for this day</div>
        </div>
      `;
    } else {
      this.dayShiftsList.innerHTML = dayShifts.map((shift) => this.renderShiftCard(shift)).join('');
    }

    this.dayDetailsCard.classList.add('is-open');
    this.dayDetailsCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  closeDayDetails() {
    this.dayDetailsCard.classList.remove('is-open');
  }
}
