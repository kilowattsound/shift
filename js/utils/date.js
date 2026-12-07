export class DateUtils {
  static formatDateForInput(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  static parseDateFromInput(dateString) {
    if (typeof dateString !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      return new Date(NaN);
    }
    const [year, month, day] = dateString.split('-').map(Number);
    const parsed = new Date(year, month - 1, day);
    if (
      parsed.getFullYear() !== year ||
      parsed.getMonth() !== month - 1 ||
      parsed.getDate() !== day
    ) {
      return new Date(NaN);
    }
    return parsed;
  }

  static compareDateStrings(a, b) {
    return DateUtils.parseDateFromInput(a).getTime() - DateUtils.parseDateFromInput(b).getTime();
  }

  static formatDateForDisplay(dateString) {
    const date = DateUtils.parseDateFromInput(dateString);
    if (Number.isNaN(date.getTime())) return String(dateString || '');
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  static getDayName(date, format = 'short') {
    return date.toLocaleDateString('en-US', { weekday: format });
  }

  static getWeekNumber(date) {
    const d = new Date(date.getTime());
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 4 - (d.getDay() || 7));
    const yearStart = new Date(d.getFullYear(), 0, 1);
    return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  }

  static getWeekYear(date) {
    const d = new Date(date.getTime());
    d.setDate(d.getDate() + 4 - (d.getDay() || 7));
    return d.getFullYear();
  }

  static getWeeksInYear(year) {
    const d = new Date(year, 11, 31);
    const week = DateUtils.getWeekNumber(d);
    return week === 1 ? 52 : week;
  }

  static getWeekRange(year, weekNumber) {
    const simple = new Date(year, 0, 1 + (weekNumber - 1) * 7);
    const dayOfWeek = simple.getDay();
    const isoWeekStart = new Date(simple);

    if (dayOfWeek <= 4) {
      isoWeekStart.setDate(simple.getDate() - simple.getDay() + 1);
    } else {
      isoWeekStart.setDate(simple.getDate() + 8 - simple.getDay());
    }

    const start = new Date(isoWeekStart);
    start.setHours(0, 0, 0, 0);

    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);

    return { start, end };
  }

  /**
   * Uses Thursday of the ISO week (the canonical ISO week anchor) so week 1 / 52
   * boundary dates never pair a December month with the next ISO year.
   */
  static getWeekHeaderMonthYear(year, weekNumber) {
    const { start } = DateUtils.getWeekRange(year, weekNumber);
    const thursday = new Date(start);
    thursday.setDate(start.getDate() + 3);
    const monthName = thursday.toLocaleDateString('en-US', { month: 'long' });
    return {
      month: thursday.getMonth(),
      year: thursday.getFullYear(),
      label: `${monthName} ${thursday.getFullYear()}`
    };
  }

  static isDateInRange(date, start, end) {
    const checkDate = new Date(date.getTime());
    checkDate.setHours(0, 0, 0, 0);

    const startDate = new Date(start.getTime());
    startDate.setHours(0, 0, 0, 0);

    const endDate = new Date(end.getTime());
    endDate.setHours(23, 59, 59, 999);

    return checkDate >= startDate && checkDate <= endDate;
  }
}
