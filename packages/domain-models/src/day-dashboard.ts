import type {
  DailyPanchang,
  GuidanceFactor,
  PanchangElement,
  PanchangResponse,
  PeriodOverlapInfo,
  TimePeriod,
} from '@myvedicstar/contracts';
import { isWithin, todayIn, toEpochMs } from '@myvedicstar/date-time';

import { buildDaySummaryForDay, type DaySummary, elementAt, type ElementNow, pakshaOf } from './day-summary';

/** The part of a favorable period inside an unfavorable one, as resolved by the backend (`overlaps`). */
export type PeriodOverlap = Omit<PeriodOverlapInfo, 'startDisplay' | 'endDisplay'>;

/** A period as the UI shows it: times are formatted here, so the backend's display texts are not needed. */
export type Period = Pick<TimePeriod, 'kind' | 'name' | 'classification' | 'start' | 'end'> & {
  overlaps?: PeriodOverlap[] | undefined;
};

/**
 * View model for the authenticated Today dashboard. Like the day summary, everything comes from the backend response;
 * the UI only adds the current instant (what is in force now, what is past) and positions on a 0–1 timeline.
 */

/**
 * `warning`: a favorable period with an unfavorable overlap (resolved conflict) — never shown as an unqualified good
 * time anywhere in the app.
 */
export type PeriodTone = 'favorable' | 'warning' | 'neutral' | 'caution';
export type PeriodState = 'past' | 'now' | 'upcoming';

export interface PeriodItem {
  period: Period;
  tone: PeriodTone;
  state: PeriodState;
  /** For auspicious periods: the backend-resolved overlaps with unfavorable periods (then `tone` is `warning`). */
  overlaps: PeriodOverlap[];
}

export interface TimelineEntry extends PeriodItem {
  /** Position of the start / end on the timeline, 0 (sunrise) to 1 (next sunrise), clamped. */
  from: number;
  to: number;
}

export interface DayTimeline {
  start: string;
  end: string;
  sunset: string;
  /** Sunset's position on the timeline (0–1). */
  sunsetAt: number;
  /** The current instant's position, or undefined when it is outside this day (another date, before sunrise…). */
  nowAt: number | undefined;
  entries: TimelineEntry[];
}

export type LimbKey = 'tithi' | 'nakshatra' | 'yoga' | 'karana';

type Limb = Pick<PanchangElement, 'number' | 'name' | 'start' | 'end'>;

/** The parts of a day that its Panchang and auspicious times need; a `DailyPanchang` has them all. */
export type DayOverviewSource = Pick<
  DailyPanchang,
  'date' | 'weekdayName' | 'sunrise' | 'sunset' | 'nextSunrise'
> &
  Record<'tithis' | 'nakshatras' | 'yogas' | 'karanas', Limb[]> & {
    auspiciousPeriods: Period[];
    inauspiciousPeriods: Period[];
  };

/** A day's Panchang and auspicious times, without its rating. A `DayDashboard` has them all. */
export interface DayOverview {
  summary: Pick<DaySummary, 'date' | 'paksha'>;
  weekdayName: string;
  sunrise: string;
  sunset: string;
  nextSunrise: string;
  limbs: Record<LimbKey, ElementNow<Limb> | undefined>;
  auspicious: PeriodItem[];
  avoid: PeriodItem[];
}

export interface DayDashboard {
  summary: DaySummary;
  weekdayName: string;
  sunrise: string;
  sunset: string;
  nextSunrise: string;
  limbs: Record<LimbKey, ElementNow | undefined>;
  /** Auspicious periods (e.g. Amrit Kalam, Abhijit), in time order. */
  auspicious: PeriodItem[];
  /** Periods traditionally avoided or approached with caution (Rahu Kalam, Yamagandam, …), in time order. */
  avoid: PeriodItem[];
  timeline: DayTimeline;
  /** Why the day has its rating: one entry per Panchanga limb, from the backend's guidance. */
  ratingName: string;
  factors: GuidanceFactor[];
}

const TONE_BY_CLASSIFICATION: Record<string, PeriodTone> = {
  HighlyFavorable: 'favorable',
  Favorable: 'favorable',
  Neutral: 'neutral',
  Caution: 'caution',
  Avoid: 'caution',
};

export function toneForClassification(classification: string): PeriodTone {
  return TONE_BY_CLASSIFICATION[classification] ?? 'neutral';
}

/** Builds the dashboard for the first day in the response. */
export function buildDayDashboard(
  response: PanchangResponse,
  now: number = Date.now(),
): DayDashboard | undefined {
  const day = response.days[0];
  if (!day) return undefined;
  return buildDayDashboardForDay(day, response.location.timeZone, now);
}

export function buildDayDashboardForDay(day: DailyPanchang, timeZone: string, now: number): DayDashboard {
  const summary = buildDaySummaryForDay(day, timeZone, now);
  const reference = summary.isToday ? now : toEpochMs(day.sunrise);
  const auspicious = periodItems(day.auspiciousPeriods, summary.isToday, now);
  const avoid = periodItems(day.inauspiciousPeriods, summary.isToday, now);

  return {
    summary,
    weekdayName: day.weekdayName,
    sunrise: day.sunrise,
    sunset: day.sunset,
    nextSunrise: day.nextSunrise,
    limbs: limbsAt(day, reference),
    auspicious,
    avoid,
    timeline: buildTimeline(day, [...auspicious, ...avoid], summary.isToday ? now : undefined),
    ratingName: day.guidance.ratingName,
    factors: day.guidance.factors,
  };
}

/** The day's Panchang and auspicious times alone, for a page that has no rating to show (the public home page). */
export function buildDayOverview(
  day: DayOverviewSource,
  timeZone: string,
  now: number,
  previous?: DayOverviewSource,
): DayOverview {
  const isToday = todayIn(timeZone, now) === day.date;
  const limbs = limbsAt(
    withLimbsInForce(day, timeZone, now, previous),
    isToday ? now : toEpochMs(day.sunrise),
  );
  return {
    summary: { date: day.date, paksha: pakshaOf(limbs.tithi?.current) },
    weekdayName: day.weekdayName,
    sunrise: day.sunrise,
    sunset: day.sunset,
    nextSunrise: day.nextSunrise,
    limbs,
    auspicious: periodItems(day.auspiciousPeriods, isToday, now),
    avoid: periodItems(
      isBeforeSunrise(day, timeZone, now)
        ? joinNight(previous?.inauspiciousPeriods ?? [], day.inauspiciousPeriods, now)
        : day.inauspiciousPeriods,
      isToday,
      now,
    ),
  };
}

/** Whether it is this day at the location but its sun has not risen yet, so the day before still holds. */
export function isBeforeSunrise(
  day: Pick<DailyPanchang, 'date' | 'sunrise'>,
  timeZone: string,
  now: number,
): boolean {
  return todayIn(timeZone, now) === day.date && now < toEpochMs(day.sunrise);
}

/**
 * The day with the limbs that hold now. A day's limbs start with the one in force at its sunrise, so before sunrise
 * the day before's are put in front of them. Without that day (`previous`), a limb that has not started yet is left
 * out rather than shown as the current one. At any other time the day is returned as it is.
 */
export function withLimbsInForce<T extends DayOverviewSource>(
  day: T,
  timeZone: string,
  now: number,
  previous?: T,
): T {
  if (!isBeforeSunrise(day, timeZone, now)) return day;
  const join = <L extends Limb>(before: readonly L[] = [], after: readonly L[]): L[] => {
    const last = before.at(-1);
    // The limb in force at the sunrise between the two days is in both of them.
    const joined = last
      ? [...before, ...after.filter(({ start }) => toEpochMs(start) > toEpochMs(last.start))]
      : [...after];
    return joined.some(({ start, end }) => isWithin(now, start, end)) ? joined : [];
  };
  return {
    ...day,
    tithis: join(previous?.tithis, day.tithis),
    nakshatras: join(previous?.nakshatras, day.nakshatras),
    yogas: join(previous?.yogas, day.yogas),
    karanas: join(previous?.karanas, day.karanas),
  };
}

/**
 * The day as it stands now. Before sunrise it has the limbs in force (`withLimbsInForce`) and also the day before's
 * times to avoid that are still running or still to come that night. One that lasts past sunrise is in both days.
 */
export function withNightBefore(
  day: DailyPanchang,
  timeZone: string,
  now: number,
  previous?: DailyPanchang,
): DailyPanchang {
  const current = withLimbsInForce(day, timeZone, now, previous);
  if (!previous || !isBeforeSunrise(day, timeZone, now)) return current;
  const join = (before: readonly TimePeriod[], after: readonly TimePeriod[]) => joinNight(before, after, now);
  return {
    ...current,
    inauspiciousPeriods: join(previous.inauspiciousPeriods, day.inauspiciousPeriods),
    guidance: {
      ...day.guidance,
      avoidWindows: join(previous.guidance.avoidWindows, day.guidance.avoidWindows),
      cautionWindows: join(previous.guidance.cautionWindows, day.guidance.cautionWindows),
    },
  };
}

/** The night's periods that are not over at `now`, then the day's. One in both is taken from the day. */
function joinNight<T extends Period>(before: readonly T[], after: readonly T[], now: number): T[] {
  return [
    ...before.filter(
      ({ kind, start, end }) =>
        toEpochMs(end) > now &&
        !after.some((other) => other.kind === kind && toEpochMs(other.start) === toEpochMs(start)),
    ),
    ...after,
  ];
}

/** The limbs in force at `at`: now for today, sunrise for another date. */
function limbsAt<T extends Limb>(
  day: Record<'tithis' | 'nakshatras' | 'yogas' | 'karanas', T[]>,
  at: number,
): Record<LimbKey, ElementNow<T> | undefined> {
  return {
    tithi: elementAt(day.tithis, at),
    nakshatra: elementAt(day.nakshatras, at),
    yoga: elementAt(day.yogas, at),
    karana: elementAt(day.karanas, at),
  };
}

/** Periods in time order. On another date than today every period is upcoming. */
function periodItems(periods: readonly Period[], isToday: boolean, now: number): PeriodItem[] {
  return [...periods]
    .sort((a, b) => toEpochMs(a.start) - toEpochMs(b.start))
    .map((period) => {
      const overlaps = period.overlaps ?? [];
      return {
        period,
        tone: overlaps.length > 0 ? 'warning' : toneForClassification(period.classification),
        state: isToday ? periodState(period, now) : 'upcoming',
        overlaps,
      };
    });
}

export function periodState(period: Pick<TimePeriod, 'start' | 'end'>, now: number): PeriodState {
  if (isWithin(now, period.start, period.end)) return 'now';
  return toEpochMs(period.end) <= now ? 'past' : 'upcoming';
}

/** Sunrise → next sunrise, with each period placed proportionally. */
function buildTimeline(
  day: DailyPanchang,
  items: readonly PeriodItem[],
  now: number | undefined,
): DayTimeline {
  const start = toEpochMs(day.sunrise);
  const span = Math.max(toEpochMs(day.nextSunrise) - start, 1);
  const at = (instant: string | number) => {
    const ms = typeof instant === 'number' ? instant : toEpochMs(instant);
    return Math.min(Math.max((ms - start) / span, 0), 1);
  };
  const entries = items
    .map((entry) => ({ ...entry, from: at(entry.period.start), to: at(entry.period.end) }))
    .filter((entry) => entry.to > entry.from)
    .sort((a, b) => a.from - b.from);
  const nowAt = now !== undefined && now >= start && now <= start + span ? at(now) : undefined;
  return {
    start: day.sunrise,
    end: day.nextSunrise,
    sunset: day.sunset,
    sunsetAt: at(day.sunset),
    nowAt,
    entries,
  };
}
