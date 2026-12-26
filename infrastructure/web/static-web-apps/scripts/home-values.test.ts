import { describe, expect, it } from 'vitest';

import { homeValuesHtml } from './home-values.ts';

const text = (html: string) => html.replace(/<[^>]+>/g, '\n');

describe("the home page's Panchang in plain HTML", () => {
  // 6:00 AM in Dallas and 5:30 PM in Hyderabad, both on December 26.
  const html = homeValuesHtml(Date.parse('2026-12-26T12:00:00Z'));

  it('names the date, the city and its clock, for today and tomorrow in all eight cities', () => {
    expect(html.match(/<h3>/g)).toHaveLength(16);
    expect(html).toContain('<h3>Panchang for Saturday, December 26, 2026 in Hyderabad (IST)</h3>');
    expect(html).toContain('<h3>Panchang for Sunday, December 27, 2026 in Hyderabad (IST)</h3>');
    expect(html).toContain('<h3>Panchang for Saturday, December 26, 2026 in Dallas (CST)</h3>');
  });

  it("has the day's limbs, sun times, auspicious times and times to avoid", () => {
    const dallas = text(html.split('in Dallas (CST)</h3>')[1]!.split('<h3>')[0]!);
    expect(dallas).toContain(
      'Tithi: Krishna Tritiya until 08:34 AM, then Krishna Chaturthi until 05:42 AM on December 27, then Krishna Panchami until 03:27 AM on December 28',
    );
    expect(dallas).toContain('Sunrise: 07:27 AM');
    expect(dallas).toMatch(/Auspicious times: .*Abhijit Muhurta 12:07 PM – 12:47 PM/);
    expect(dallas).toMatch(/Times to avoid: .*Rahu Kalam/);
    for (const name of ['Nakshatra', 'Yoga', 'Karana', 'Sunset']) expect(dallas).toContain(`${name}: `);
  });

  it("uses each city's own date", () => {
    // Already December 27 in India, still December 26 in the United States.
    const late = homeValuesHtml(Date.parse('2026-12-26T20:00:00Z'));
    expect(late).not.toContain('December 26, 2026 in Hyderabad');
    expect(late).toContain('December 28, 2026 in Hyderabad (IST)');
    expect(late).toContain('December 26, 2026 in New York (EST)');
  });

  it('is left out after the last day of the data', () => {
    expect(homeValuesHtml(Date.parse('2031-01-01T12:00:00Z'))).toBe('');
  });
});
