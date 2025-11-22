import parser from 'cron-parser';

export class CronParser {
  validateExpression(expression: string): boolean {
    try {
      parser.parseExpression(expression);
      return true;
    } catch {
      return false;
    }
  }

  getNextDate(expression: string, timezone = 'UTC'): Date {
    try {
      const interval = parser.parseExpression(expression, {
        tz: timezone,
      });
      return interval.next().toDate();
    } catch (error) {
      throw new Error(`Invalid cron expression: ${expression}`);
    }
  }

  getNextDates(expression: string, count: number, timezone = 'UTC'): Date[] {
    try {
      const interval = parser.parseExpression(expression, {
        tz: timezone,
      });

      const dates: Date[] = [];
      for (let i = 0; i < count; i++) {
        dates.push(interval.next().toDate());
      }
      return dates;
    } catch (error) {
      throw new Error(`Invalid cron expression: ${expression}`);
    }
  }

  getPreviousDate(expression: string, timezone = 'UTC'): Date {
    try {
      const interval = parser.parseExpression(expression, {
        tz: timezone,
      });
      return interval.prev().toDate();
    } catch (error) {
      throw new Error(`Invalid cron expression: ${expression}`);
    }
  }

  getDescription(expression: string): string {
    const parts = expression.split(' ');
    if (parts.length < 5 || parts.length > 6) {
      return 'Invalid expression';
    }

    const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;

    const descriptions: string[] = [];

    // Special cases
    if (expression === '* * * * *') {
      return 'Every minute';
    }
    if (expression === '0 * * * *') {
      return 'Every hour';
    }
    if (expression === '0 0 * * *') {
      return 'Every day at midnight';
    }
    if (expression === '0 0 * * 0') {
      return 'Every Sunday at midnight';
    }
    if (expression === '0 0 1 * *') {
      return 'First day of every month at midnight';
    }

    // Build description
    if (minute !== '*') {
      if (minute.includes('/')) {
        descriptions.push(`every ${minute.split('/')[1]} minutes`);
      } else {
        descriptions.push(`at minute ${minute}`);
      }
    }

    if (hour !== '*') {
      if (hour.includes('/')) {
        descriptions.push(`every ${hour.split('/')[1]} hours`);
      } else {
        descriptions.push(`at ${hour}:00`);
      }
    }

    if (dayOfMonth !== '*') {
      descriptions.push(`on day ${dayOfMonth}`);
    }

    if (month !== '*') {
      const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
      ];
      const monthIndex = parseInt(month, 10) - 1;
      if (monthIndex >= 0 && monthIndex < 12) {
        descriptions.push(`in ${monthNames[monthIndex]}`);
      }
    }

    if (dayOfWeek !== '*') {
      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const dayIndex = parseInt(dayOfWeek, 10);
      if (dayIndex >= 0 && dayIndex < 7) {
        descriptions.push(`on ${dayNames[dayIndex]}`);
      }
    }

    return descriptions.length > 0 ? descriptions.join(', ') : 'Custom schedule';
  }

  static fromInterval(value: number, unit: 'minutes' | 'hours' | 'days'): string {
    switch (unit) {
      case 'minutes':
        return `*/${value} * * * *`;
      case 'hours':
        return `0 */${value} * * *`;
      case 'days':
        return `0 0 */${value} * *`;
      default:
        throw new Error(`Unknown unit: ${unit}`);
    }
  }

  static daily(hour: number, minute = 0): string {
    return `${minute} ${hour} * * *`;
  }

  static weekly(dayOfWeek: number, hour: number, minute = 0): string {
    return `${minute} ${hour} * * ${dayOfWeek}`;
  }

  static monthly(dayOfMonth: number, hour: number, minute = 0): string {
    return `${minute} ${hour} ${dayOfMonth} * *`;
  }
}
