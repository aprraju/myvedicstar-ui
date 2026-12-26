import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { writeDailyPanchang } from './daily-panchang.ts';

const out = mkdtempSync(join(tmpdir(), 'mvs-daily-'));
let count = 0;
const read = (path: string) => JSON.parse(readFileSync(join(out, 'data/panchang', path), 'utf8'));
interface City {
  name: string;
  timeZoneLabel: string;
  sunrise: string;
  [key: string]: unknown;
}

describe('daily Panchang files', () => {
  beforeAll(() => {
    count = writeDailyPanchang(out);
  });
  afterAll(() => rmSync(out, { recursive: true, force: true }));

  it('hold four cities for each country, with their own time zone', () => {
    const us = read('us/2026-12-26.json');
    expect(us).toMatchObject({ formatVersion: 1, country: 'us', date: '2026-12-26' });
    expect(us.cities.map((city: City) => [city.name, city.timeZoneLabel])).toEqual([
      ['New York', 'EST'],
      ['Dallas', 'CST'],
      ['Denver', 'MST'],
      ['Los Angeles', 'PST'],
    ]);
    const india = read('in/2026-12-26.json');
    expect(india.cities.map((city: City) => [city.name, city.timeZoneLabel])).toEqual(
      ['Hyderabad', 'Bengaluru', 'Chennai', 'Mumbai'].map((name) => [name, 'IST']),
    );
    expect(read('us/2027-07-01.json').cities[0].timeZoneLabel).toBe('EDT');
  });

  it('hold the limbs, the good times and the times to avoid', () => {
    const dallas = read('us/2026-12-26.json').cities[1];
    expect(dallas).toMatchObject({ weekday: 'Saturday', paksha: 'Krishna Paksha' });
    expect(dallas.tithi[0]).toEqual({
      name: 'Krishna Tritiya',
      start: '2026-12-25T11:55:39-06:00',
      end: '2026-12-26T08:34:32-06:00',
    });
    expect(dallas.auspicious.map(({ kind }: { kind: string }) => kind)).toEqual([
      'BrahmaMuhurta',
      'AbhijitMuhurta',
      'AmritKalam',
    ]);
    expect(new Set(dallas.avoid.map(({ kind }: { kind: string }) => kind))).toEqual(
      new Set(['RahuKalam', 'Yamagandam', 'GulikaKalam', 'DurMuhurtam', 'Varjyam']),
    );
    // A good time that a time to avoid covers in part says so.
    const amrit = read('in/2026-12-26.json').cities[0].auspicious.at(-1);
    expect(amrit.overlaps[0].kind).toBe('Yamagandam');
  });

  it('list the dates there are', () => {
    const index = read('index.json');
    expect(count).toBeGreaterThan(0);
    for (const { path } of index.countries)
      for (const date of [index.firstDate, index.lastDate])
        expect(read(path.replace('/data/panchang/', '').replace('{yyyy-MM-dd}', date)).date).toBe(date);
  });
});
