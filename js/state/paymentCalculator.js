import { DateUtils } from '../utils/date.js';

export class PaymentCalculator {
  constructor(appState) {
    this.appState = appState;
    this._paymentCache = null;
    this._periodWorkDaysMap = null;
  }

  _ensureCache() {
    if (!this._paymentCache) this._paymentCache = new Map();
    if (!this._periodWorkDaysMap) {
      this._periodWorkDaysMap = new Map();
      const allShifts = this.getUnfilteredCachedShifts();
      for (const period of this.appState.paymentPeriods) {
        if (period.status !== 'paid') continue;
        const startDate = DateUtils.parseDateFromInput(period.startDate);
        const endDate = DateUtils.parseDateFromInput(period.endDate);
        if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) continue;

        const workDays = new Set();
        for (const shift of allShifts) {
          if (DateUtils.isDateInRange(shift._parsedDate, startDate, endDate)) {
            workDays.add(shift.date);
          }
        }
        this._periodWorkDaysMap.set(period.id, {
          period,
          startDate,
          endDate,
          workDaysCount: workDays.size
        });
      }
    }
  }

  getDatePaymentStatus(dateString) {
    const date = DateUtils.parseDateFromInput(dateString);
    if (Number.isNaN(date.getTime())) return 'pending';

    this._ensureCache();
    if (this._paymentCache.has(dateString)) {
      return this._paymentCache.get(dateString);
    }

    for (const entry of this._periodWorkDaysMap.values()) {
      if (DateUtils.isDateInRange(date, entry.startDate, entry.endDate)) {
        this._paymentCache.set(dateString, 'paid');
        return 'paid';
      }
    }

    this._paymentCache.set(dateString, 'pending');
    return 'pending';
  }

  isDatePaid(dateString) {
    return this.getDatePaymentStatus(dateString) === 'paid';
  }

  calculateUnpaidDays(month = null, year = null) {
    const cachedShifts = this.getCachedShifts();
    const uniqueUnpaidDays = new Set();
    for (const shift of cachedShifts) {
      if (this.isDatePaid(shift.date)) continue;
      if (month !== null && year !== null) {
        const d = shift._parsedDate;
        if (d.getMonth() !== month || d.getFullYear() !== year) continue;
      }
      uniqueUnpaidDays.add(shift.date);
    }
    return uniqueUnpaidDays.size;
  }

  getUnfilteredCachedShifts() {
    if (!this.appState.cacheEnabled || !this.appState.shiftsCache) {
      this.appState.shiftsCache = this.appState.shifts.map((shift) => {
        const parsedDate = DateUtils.parseDateFromInput(shift.date);
        return {
          ...shift,
          _parsedDate: parsedDate,
          _weekNumber: DateUtils.getWeekNumber(parsedDate),
          _year: DateUtils.getWeekYear(parsedDate)
        };
      });
    }
    return this.appState.shiftsCache;
  }

  getCachedShifts() {
    let shifts = this.getUnfilteredCachedShifts();
    const projectFilter = document.getElementById('summaryFilterProject');
    const taskFilter = document.getElementById('summaryFilterTask');

    if (projectFilter && projectFilter.value !== 'All') {
      shifts = shifts.filter((s) => s.project === projectFilter.value);
    }
    if (taskFilter && taskFilter.value !== 'All') {
      shifts = shifts.filter((s) => s.task === taskFilter.value);
    }
    return shifts;
  }

  _calculatePaidForWorkDays(workDays) {
    this._ensureCache();
    let totalPaid = 0;

    for (const workDate of workDays) {
      if (!this.isDatePaid(workDate)) continue;
      const currentDate = DateUtils.parseDateFromInput(workDate);
      for (const entry of this._periodWorkDaysMap.values()) {
        if (
          entry.workDaysCount > 0 &&
          DateUtils.isDateInRange(currentDate, entry.startDate, entry.endDate)
        ) {
          totalPaid += parseFloat(entry.period.amount || 0) / entry.workDaysCount;
          break;
        }
      }
    }

    return totalPaid;
  }

  hasOverlappingPeriod(startDate, endDate, excludeId = null) {
    const newStart = DateUtils.parseDateFromInput(startDate);
    const newEnd = DateUtils.parseDateFromInput(endDate);
    if (Number.isNaN(newStart.getTime()) || Number.isNaN(newEnd.getTime())) return false;

    return this.appState.paymentPeriods.some((period) => {
      if (excludeId !== null && period.id === excludeId) return false;
      const pStart = DateUtils.parseDateFromInput(period.startDate);
      const pEnd = DateUtils.parseDateFromInput(period.endDate);
      return newStart <= pEnd && newEnd >= pStart;
    });
  }

  calculateWeeklyPaidAmount(weekNumber, year) {
    const weekShifts = this.getCachedShifts().filter(
      (s) => s._weekNumber === weekNumber && s._year === year
    );
    if (weekShifts.length === 0) return 0;
    const weekWorkDays = [...new Set(weekShifts.map((s) => s.date))];
    return Math.round(this._calculatePaidForWorkDays(weekWorkDays) * 100) / 100;
  }

  calculateWeeklyDailyAverage(weekNumber, year) {
    const weekShifts = this.getCachedShifts().filter(
      (s) => s._weekNumber === weekNumber && s._year === year
    );
    if (weekShifts.length === 0) return 0;
    const paidWorkDays = [...new Set(weekShifts.map((s) => s.date))].filter((d) => this.isDatePaid(d));
    if (paidWorkDays.length === 0) return 0;
    return this._calculatePaidForWorkDays(paidWorkDays) / paidWorkDays.length;
  }

  calculateMonthlyDailyAverage(month, year) {
    const monthShifts = this.getCachedShifts().filter((s) => {
      const d = s._parsedDate;
      return d.getMonth() === month && d.getFullYear() === year;
    });
    if (monthShifts.length === 0) return 0;
    const paidWorkDays = [...new Set(monthShifts.map((s) => s.date))].filter((d) => this.isDatePaid(d));
    if (paidWorkDays.length === 0) return 0;
    return this._calculatePaidForWorkDays(paidWorkDays) / paidWorkDays.length;
  }

  calculateMonthlyPaidAmount(month, year) {
    const monthShifts = this.getCachedShifts().filter((s) => {
      const d = s._parsedDate;
      return d.getMonth() === month && d.getFullYear() === year;
    });
    if (monthShifts.length === 0) return 0;
    const workDays = [...new Set(monthShifts.map((s) => s.date))];
    return this._calculatePaidForWorkDays(workDays);
  }

  calculateYearlyData(year) {
    const yearShifts = this.getCachedShifts().filter((s) => s._parsedDate.getFullYear() === year);

    if (yearShifts.length === 0) {
      return { months: {}, shifts: 0, paid: 0, averageDaily: 0 };
    }

    const months = {};
    for (let i = 0; i < 12; i++) {
      const monthShifts = yearShifts.filter((s) => s._parsedDate.getMonth() === i);
      if (monthShifts.length > 0) {
        months[i] = {
          name: new Date(year, i).toLocaleDateString('en-US', { month: 'long' }),
          shifts: monthShifts.length,
          paid: this.calculateMonthlyPaidAmount(i, year),
          averageDaily: this.calculateMonthlyDailyAverage(i, year)
        };
      }
    }

    const yearWorkDays = [...new Set(yearShifts.map((s) => s.date))];
    const paidWorkDays = yearWorkDays.filter((d) => this.isDatePaid(d));
    const totalPaid = this._calculatePaidForWorkDays(yearWorkDays);
    const averageDaily = paidWorkDays.length > 0 ? totalPaid / paidWorkDays.length : 0;

    return { months, shifts: yearShifts.length, paid: totalPaid, averageDaily };
  }

  getLastMonthData() {
    const now = new Date();
    let lastMonth = now.getMonth() - 1;
    let lastYear = now.getFullYear();
    if (lastMonth < 0) {
      lastMonth = 11;
      lastYear--;
    }

    return {
      paid: this.calculateMonthlyPaidAmount(lastMonth, lastYear),
      shifts: this.getCachedShifts().filter((s) => {
        const d = s._parsedDate;
        return d.getMonth() === lastMonth && d.getFullYear() === lastYear;
      }).length
    };
  }

  invalidateCache() {
    this._paymentCache = null;
    this._periodWorkDaysMap = null;
  }
}
