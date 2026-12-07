import MonolithWeb from '../../vendor/monolith/monolith.mjs';
import { DateUtils } from '../utils/date.js';
import { Feedback } from './feedback.js';

export class SummaryView {
  constructor({ state, paymentCalculator, shiftsView, callbacks }) {
    this.state = state;
    this.paymentCalculator = paymentCalculator;
    this.shiftsView = shiftsView;
    this.callbacks = callbacks;

    this.earningsChart = null;
    this._chartLoading = false;

    this.unpaidShiftsBtn = document.getElementById('unpaidShiftsBtn');
    this.unpaidWeeksList = document.getElementById('unpaidWeeksList');
    this.summaryFilterProject = document.getElementById('summaryFilterProject');
    this.summaryFilterTask = document.getElementById('summaryFilterTask');

    this.weeklyPeriod = document.getElementById('weeklyPeriod');
    this.weekShifts = document.getElementById('weekShifts');
    this.weekShiftsLabel = document.getElementById('weekShiftsLabel');
    this.weekPaid = document.getElementById('weekPaid');
    this.weekDailyAvg = document.getElementById('weekDailyAvg');

    this.monthlyPeriod = document.getElementById('monthlyPeriod');
    this.monthShifts = document.getElementById('monthShifts');
    this.monthShiftsLabel = document.getElementById('monthShiftsLabel');
    this.monthPaid = document.getElementById('monthPaid');
    this.monthUnpaid = document.getElementById('monthUnpaid');
    this.monthUnpaidLabel = document.getElementById('monthUnpaidLabel');
    this.monthDailyAvg = document.getElementById('monthDailyAvg');
    this.lastMonthPaid = document.getElementById('lastMonthPaid');
    this.lastMonthShifts = document.getElementById('lastMonthShifts');
    this.lastMonthShiftsLabel = document.getElementById('lastMonthShiftsLabel');
    this.monthPaidBar = document.getElementById('monthPaidBar');
    this.monthCoverageText = document.getElementById('monthCoverageText');

    this.yearPeriod = document.getElementById('yearPeriod');
    this.yearMonthsList = document.getElementById('yearMonthsList');

    this.allTimePeriod = document.getElementById('allTimePeriod');
    this.allTimeShifts = document.getElementById('allTimeShifts');
    this.allTimeShiftsLabel = document.getElementById('allTimeShiftsLabel');
    this.allTimePaid = document.getElementById('allTimePaid');
    this.allTimeDailyAvg = document.getElementById('allTimeDailyAvg');
    this.earningsSparkline = document.getElementById('earningsSparkline');

    this._bindEvents();
  }

  _bindEvents() {
    const debouncedUpdate = Feedback.debounce(() => {
      this.paymentCalculator.invalidateCache();
      this.update();
    }, 200);

    this.summaryFilterProject.addEventListener('change', debouncedUpdate);
    this.summaryFilterTask.addEventListener('change', debouncedUpdate);

    this.unpaidShiftsBtn.addEventListener('click', () => this.toggleUnpaidWeeks());

    this.yearMonthsList.addEventListener('click', (e) => {
      const btn = e.target.closest('.year-month-header');
      if (!btn) return;
      const monthIdx = btn.getAttribute('data-month-index');
      const statsEl = document.getElementById(`month-stats-${monthIdx}`);
      if (statsEl) {
        const isOpen = statsEl.classList.toggle('is-open');
        btn.setAttribute('aria-expanded', String(isOpen));
      }
    });

    this.unpaidWeeksList.addEventListener('click', (e) => {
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
      }
    });
  }

  _ensureChartLoaded() {
    if (!window.Chart && !this._chartLoading) {
      this._chartLoading = true;
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/3.9.1/chart.min.js';
      script.onload = () => {
        this._chartLoading = false;
        this.update();
      };
      script.onerror = () => {
        this._chartLoading = false;
      };
      document.head.appendChild(script);
    }

    if (!this.earningsChart && window.Chart) {
      const canvas = document.getElementById('earningsChart');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const styles = getComputedStyle(document.body);
      const mutedColor = styles.getPropertyValue('--mono-muted').trim() || '#838C9E';
      const borderColor = styles.getPropertyValue('--mono-border').trim() || '#272C38';
      const surfaceColor = styles.getPropertyValue('--mono-elevated').trim() || '#1C202A';
      const textColor = styles.getPropertyValue('--mono-text').trim() || '#EDF0F5';

      window.Chart.defaults.font.family = "'JetBrains Mono', 'Inter', sans-serif";
      window.Chart.defaults.color = mutedColor;

      this.earningsChart = new window.Chart(ctx, {
        type: 'bar',
        data: { labels: [], datasets: [] },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: surfaceColor,
              titleColor: textColor,
              bodyColor: textColor,
              borderColor: borderColor,
              borderWidth: 1,
              padding: 10,
              cornerRadius: 4,
              callbacks: {
                label: (context) =>
                  '$' +
                  context.parsed.y.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2
                  })
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              grid: { color: borderColor, drawBorder: false },
              ticks: {
                color: mutedColor,
                callback: (value) => '$' + value,
                font: { size: 11 }
              }
            },
            x: {
              grid: { display: false, drawBorder: false },
              ticks: { color: mutedColor, font: { size: 11 } }
            }
          },
          animation: { duration: 450, easing: 'easeOutQuart' }
        }
      });
    }
  }

  refreshChartTheme() {
    if (!this.earningsChart) return;
    const styles = getComputedStyle(document.body);
    const muted = styles.getPropertyValue('--mono-muted').trim() || '#838C9E';
    const border = styles.getPropertyValue('--mono-border').trim() || '#272C38';
    const elevated = styles.getPropertyValue('--mono-elevated').trim() || '#1C202A';
    const text = styles.getPropertyValue('--mono-text').trim() || '#EDF0F5';

    this.earningsChart.options.scales.y.grid.color = border;
    this.earningsChart.options.scales.y.ticks.color = muted;
    this.earningsChart.options.scales.x.ticks.color = muted;
    this.earningsChart.options.plugins.tooltip.backgroundColor = elevated;
    this.earningsChart.options.plugins.tooltip.borderColor = border;
    this.earningsChart.options.plugins.tooltip.titleColor = text;
    this.earningsChart.options.plugins.tooltip.bodyColor = text;
    this.update();
  }

  update() {
    this._ensureChartLoaded();

    const cachedShifts = this.paymentCalculator.getCachedShifts();
    const weekShifts = cachedShifts.filter(
      (s) => s._weekNumber === this.state.currentCalendarWeek && s._year === this.state.currentCalendarYear
    );
    const weeklyPaid = this.paymentCalculator.calculateWeeklyPaidAmount(
      this.state.currentCalendarWeek,
      this.state.currentCalendarYear
    );
    const weeklyAvg = this.paymentCalculator.calculateWeeklyDailyAverage(
      this.state.currentCalendarWeek,
      this.state.currentCalendarYear
    );
    const weekRange = DateUtils.getWeekRange(
      this.state.currentCalendarYear,
      this.state.currentCalendarWeek
    );

    this.weeklyPeriod.textContent = `W${this.state.currentCalendarWeek} (${DateUtils.formatDateForDisplay(
      DateUtils.formatDateForInput(weekRange.start)
    )} - ${DateUtils.formatDateForDisplay(DateUtils.formatDateForInput(weekRange.end))})`;
    this.weekShifts.textContent = String(weekShifts.length);
    this.weekShiftsLabel.textContent = weekShifts.length === 1 ? 'Shift' : 'Shifts';
    this.weekPaid.textContent = Feedback.formatCurrency(weeklyPaid);
    this.weekDailyAvg.textContent = Feedback.formatCurrency(weeklyAvg);

    const headerMonthYear = DateUtils.getWeekHeaderMonthYear(
      this.state.currentCalendarYear,
      this.state.currentCalendarWeek
    );
    const month = headerMonthYear.month;
    const year = headerMonthYear.year;

    const monthShifts = cachedShifts.filter((s) => {
      const d = s._parsedDate;
      return d.getMonth() === month && d.getFullYear() === year;
    });
    const monthWorkDays = [...new Set(monthShifts.map((s) => s.date))];
    const monthUnpaidDays = this.paymentCalculator.calculateUnpaidDays(month, year);
    const monthPaidDays = Math.max(0, monthWorkDays.length - monthUnpaidDays);
    const monthlyAvg = this.paymentCalculator.calculateMonthlyDailyAverage(month, year);
    const monthlyPaid = this.paymentCalculator.calculateMonthlyPaidAmount(month, year);

    this.monthlyPeriod.textContent = headerMonthYear.label;
    this.monthShifts.textContent = String(monthShifts.length);
    this.monthShiftsLabel.textContent = monthShifts.length === 1 ? 'Shift' : 'Shifts';
    this.monthPaid.textContent = Feedback.formatCurrency(monthlyPaid);
    this.monthUnpaid.textContent = String(monthUnpaidDays);
    this.monthUnpaidLabel.textContent = monthUnpaidDays === 1 ? 'Unpaid Day' : 'Unpaid Days';
    this.monthDailyAvg.textContent = Feedback.formatCurrency(monthlyAvg);

    const coveragePct =
      monthWorkDays.length > 0 ? Math.round((monthPaidDays / monthWorkDays.length) * 100) : 0;
    this.monthCoverageText.textContent = `${coveragePct}% (${monthPaidDays}/${monthWorkDays.length} days)`;
    MonolithWeb.renderSegmentedBar(
      this.monthPaidBar,
      [
        { value: monthPaidDays, color: 'var(--mono-active)' },
        { value: monthUnpaidDays, color: 'var(--mono-accent)' }
      ],
      Math.max(1, monthWorkDays.length)
    );

    const lastMonthData = this.paymentCalculator.getLastMonthData();
    this.lastMonthPaid.textContent = Feedback.formatCurrency(lastMonthData.paid);
    this.lastMonthShifts.textContent = String(lastMonthData.shifts);
    this.lastMonthShiftsLabel.textContent =
      lastMonthData.shifts === 1 ? 'Last Month Shift' : 'Last Month Shifts';

    const currentYear = new Date().getFullYear();
    const yearData = this.paymentCalculator.calculateYearlyData(currentYear);

    this.yearPeriod.textContent = String(currentYear);
    this.renderYearSummary(yearData);

    this.allTimeShifts.textContent = String(yearData.shifts);
    this.allTimeShiftsLabel.textContent = yearData.shifts === 1 ? 'Total Shift' : 'Total Shifts';
    this.allTimePaid.textContent = Feedback.formatCurrency(yearData.paid);
    this.allTimeDailyAvg.textContent = Feedback.formatCurrency(yearData.averageDaily);

    const labels = [];
    const dataPoints = [];
    for (let i = 0; i < 12; i++) {
      if (yearData.months[i]) {
        labels.push(yearData.months[i].name.substring(0, 3));
        dataPoints.push(yearData.months[i].paid);
      }
    }

    if (this.earningsSparkline) {
      MonolithWeb.drawSparkline(this.earningsSparkline, dataPoints, 'var(--mono-active)');
    }

    if (this.earningsChart) {
      const styles = getComputedStyle(document.body);
      const activeColor = styles.getPropertyValue('--mono-active').trim() || '#22C58B';
      const accentColor = styles.getPropertyValue('--mono-accent').trim() || '#F5A524';

      this.earningsChart.data.labels = labels;
      this.earningsChart.data.datasets = [
        {
          label: 'Earnings',
          data: dataPoints,
          backgroundColor: activeColor,
          hoverBackgroundColor: accentColor,
          borderRadius: 3,
          barPercentage: 0.65,
          categoryPercentage: 0.8
        }
      ];
      this.earningsChart.update();
    }

    if (this.state.showUnpaidWeeks) {
      this.renderUnpaidWeeks();
    }
  }

  renderYearSummary(yearData) {
    const entries = Object.entries(yearData.months);
    if (entries.length === 0) {
      this.yearMonthsList.innerHTML = `<div class="mono-empty">No shifts recorded this year.</div>`;
      return;
    }

    this.yearMonthsList.innerHTML = entries
      .map(
        ([idx, monthData]) => `
        <div class="year-month-item">
          <button type="button" class="year-month-header" data-month-index="${idx}" aria-expanded="false" aria-controls="month-stats-${idx}">
            <span>${monthData.name}</span>
            <span style="color: var(--mono-active);">${monthData.shifts} shifts · ${Feedback.formatCurrency(monthData.paid)}</span>
          </button>
          <div class="year-month-stats" id="month-stats-${idx}">
            <div class="kpi-card">
              <div class="kpi-value">${monthData.shifts}</div>
              <div class="kpi-label">Shifts</div>
            </div>
            <div class="kpi-card kpi-card--paid">
              <div class="kpi-value">${Feedback.formatCurrency(monthData.paid)}</div>
              <div class="kpi-label">Paid</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-value">${Feedback.formatCurrency(monthData.averageDaily)}</div>
              <div class="kpi-label">Daily Avg</div>
            </div>
          </div>
        </div>
      `
      )
      .join('');
  }

  toggleUnpaidWeeks() {
    this.state.showUnpaidWeeks = !this.state.showUnpaidWeeks;
    if (this.state.showUnpaidWeeks) {
      this.unpaidShiftsBtn.innerHTML =
        '<i class="fas fa-eye-slash" aria-hidden="true"></i><span>Hide Unpaid Shifts</span>';
      this.unpaidShiftsBtn.classList.remove('mono-btn-outline');
      this.unpaidShiftsBtn.classList.add('mono-btn-primary');
      this.renderUnpaidWeeks();
    } else {
      this.unpaidShiftsBtn.innerHTML =
        '<i class="fas fa-money-bill-wave" aria-hidden="true"></i><span>Show Unpaid Shifts</span>';
      this.unpaidShiftsBtn.classList.remove('mono-btn-primary');
      this.unpaidShiftsBtn.classList.add('mono-btn-outline');
      this.unpaidWeeksList.innerHTML = '';
    }
  }

  renderUnpaidWeeks() {
    const unpaidShifts = this.paymentCalculator
      .getCachedShifts()
      .filter((shift) => !this.paymentCalculator.isDatePaid(shift.date));

    if (unpaidShifts.length === 0) {
      this.unpaidWeeksList.innerHTML = `
        <div class="mono-card mono-empty">
          <i class="fas fa-check-circle" style="color: var(--mono-active); font-size: 20px;" aria-hidden="true"></i>
          <div>All shifts are paid</div>
        </div>
      `;
      return;
    }

    const unpaidWeeks = {};
    for (const shift of unpaidShifts) {
      const key = `${shift._year}-${shift._weekNumber}`;
      if (!unpaidWeeks[key]) {
        unpaidWeeks[key] = { year: shift._year, weekNumber: shift._weekNumber, shifts: [] };
      }
      unpaidWeeks[key].shifts.push(shift);
    }

    const sortedWeeks = Object.values(unpaidWeeks).sort((a, b) =>
      a.year !== b.year ? b.year - a.year : b.weekNumber - a.weekNumber
    );

    this.unpaidWeeksList.innerHTML = sortedWeeks
      .map((week) => {
        const range = DateUtils.getWeekRange(week.year, week.weekNumber);
        const startStr = DateUtils.formatDateForDisplay(DateUtils.formatDateForInput(range.start));
        const endStr = DateUtils.formatDateForDisplay(DateUtils.formatDateForInput(range.end));
        const sortedShifts = [...week.shifts].sort((a, b) =>
          DateUtils.compareDateStrings(a.date, b.date)
        );

        return `
          <div class="week-section">
            <div class="week-header">
              <div class="week-title">WEEK ${week.weekNumber} · ${startStr} – ${endStr}</div>
              <button type="button" class="week-status-btn status-pending" data-action="open-payments">
                <i class="fas fa-clock" aria-hidden="true"></i>
                <span>Pending</span>
              </button>
            </div>
            <div class="shifts-container">
              ${sortedShifts.map((s) => this.shiftsView.renderShiftCard(s)).join('')}
            </div>
          </div>
        `;
      })
      .join('');
  }
}
