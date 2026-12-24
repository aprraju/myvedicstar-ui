import { dateFromParts, dateToParts, timeFromParts, timeToParts } from './birth-parts';

const latest = '2026-10-01';

describe('birth date parts', () => {
  it('round-trips a stored date', () =>
    expect(dateFromParts(dateToParts('1990-04-05'), latest)).toBe('1990-04-05'));
  it('accepts a leap day only in a leap year', () => {
    expect(dateFromParts({ day: '29', month: '2', year: '2000' }, latest)).toBe('2000-02-29');
    expect(dateFromParts({ day: '29', month: '2', year: '2001' }, latest)).toBeUndefined();
  });
  it.each([
    [{ day: '', month: '4', year: '1990' }],
    [{ day: '1', month: '13', year: '1990' }],
    [{ day: '0', month: '1', year: '1990' }],
    [{ day: '1', month: '1', year: '90' }],
    [{ day: '2', month: '10', year: '2026' }],
  ])('rejects %j', (parts) => expect(dateFromParts(parts, latest)).toBeUndefined());
});

describe('birth time parts', () => {
  it.each(['00:00:00', '00:30:15', '06:05:00', '12:00:00', '12:59:59', '23:45:10'])(
    'round-trips %s unchanged',
    (time) => expect(timeFromParts(timeToParts(time))).toBe(time),
  );
  it('treats 12 AM as midnight, 12 PM as noon, and empty seconds as zero', () => {
    expect(timeFromParts({ hour: '12', minute: '5', second: '', half: 'am' })).toBe('00:05:00');
    expect(timeFromParts({ hour: '12', minute: '5', second: '', half: 'pm' })).toBe('12:05:00');
  });
  it('rejects 24-hour input and impossible minutes', () => {
    expect(timeFromParts({ hour: '13', minute: '00', second: '', half: 'pm' })).toBeUndefined();
    expect(timeFromParts({ hour: '1', minute: '60', second: '', half: 'pm' })).toBeUndefined();
    expect(timeToParts('')).toEqual({ hour: '', minute: '', second: '', half: 'am' });
  });
});
