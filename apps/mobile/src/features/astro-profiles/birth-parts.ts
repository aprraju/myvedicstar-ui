import type { LocalDate } from '@myvedicstar/date-time';
import { daysInMonth, toLocalDate } from '@myvedicstar/domain-models';

/** Typed birth date and time parts ⇄ the wire's `yyyy-MM-dd` and `HH:mm:ss`. Wall-clock only; no zone is involved. */

export interface DateParts {
  day: string;
  month: string;
  year: string;
}

export interface TimeParts {
  /** 1–12. */
  hour: string;
  minute: string;
  /** Optional; empty means :00. */
  second: string;
  half: 'am' | 'pm';
}

const pad = (value: number) => String(value).padStart(2, '0');

export function dateToParts(date: LocalDate): DateParts {
  const [year = '', month = '', day = ''] = date.split('-');
  return { day, month, year };
}

/** The date, or undefined when it is incomplete, not a real date, or after `latest`. */
export function dateFromParts(parts: DateParts, latest: LocalDate): LocalDate | undefined {
  if (!/^\d{4}$/.test(parts.year) || !parts.month || !parts.day) return undefined;
  const [year, month, day] = [Number(parts.year), Number(parts.month), Number(parts.day)];
  if (year < 1000 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return undefined;
  const date = toLocalDate(year, month, day);
  return date <= latest ? date : undefined;
}

export function timeToParts(time: string): TimeParts {
  const [hour, minute = '', second = ''] = time.split(':');
  if (!hour) return { hour: '', minute: '', second: '', half: 'am' };
  const hours = Number(hour);
  return { hour: String(hours % 12 || 12), minute, second, half: hours < 12 ? 'am' : 'pm' };
}

/** `HH:mm:ss`, or undefined when incomplete or out of range. 12 AM is 00, 12 PM is 12. */
export function timeFromParts({ hour, minute, second, half }: TimeParts): string | undefined {
  if (!hour || !minute) return undefined;
  const [h, m, s] = [Number(hour), Number(minute), Number(second || '0')];
  if (h < 1 || h > 12 || m > 59 || s > 59) return undefined;
  return `${pad((h % 12) + (half === 'pm' ? 12 : 0))}:${pad(m)}:${pad(s)}`;
}
