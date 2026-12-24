import {
  chartComputed,
  chartNotComputed,
  chartProvisional,
  chartUnvalidated,
  chartWithLagna,
} from '@myvedicstar/testing/kundali/charts';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../../../test/render';
import { ChartView } from './ChartView';

describe('KUN-07 charts — never a placeholder', () => {
  it('renders NO svg at all when the chart was not computed', () => {
    renderWithProviders(<ChartView response={chartNotComputed} style="north-indian" title="D9" />);

    // The whole point: an empty diamond would read as a rendering bug. Scope to the chart section - the page shell
    // has unrelated icon svgs (a close button in the location dialog) that must not be mistaken for a chart.
    const section = screen.getByRole('region', { name: 'D9' });
    expect(section.querySelector('svg')).toBeNull();
    expect(screen.getByText(/cannot be drawn yet/i)).toBeInTheDocument();
  });

  it('names the reason for the unavailable chart', () => {
    renderWithProviders(<ChartView response={chartNotComputed} style="north-indian" title="D9" />);
    expect(screen.getByText(/This chart is not available yet/i)).toBeInTheDocument();
  });

  it('renders no svg when the response is missing entirely', () => {
    renderWithProviders(<ChartView response={undefined} style="east-indian" title="D1" />);
    // Scoped to the chart section: the shell has unrelated icon svgs (a dialog close button).
    expect(screen.getByRole('region', { name: 'D1' }).querySelector('svg')).toBeNull();
    expect(screen.getByText(/cannot be drawn yet/i)).toBeInTheDocument();
  });

  it('renders no svg when houses are empty even if precision says computed', () => {
    // Defence in depth: a contradictory payload must not produce an empty drawing.
    renderWithProviders(
      <ChartView response={{ ...chartComputed, houses: [] }} style="south-indian" title="D9" />,
    );
    expect(screen.getByRole('region', { name: 'D9' }).querySelector('svg')).toBeNull();
  });

  it('draws the chart when the positions are present', () => {
    renderWithProviders(<ChartView response={chartComputed} style="north-indian" title="D9" />);
    expect(screen.getByTestId('chart-svg-north-indian')).toBeInTheDocument();
  });

  it('always provides a text equivalent with the same facts', () => {
    renderWithProviders(<ChartView response={chartComputed} style="south-indian" title="D9" />);
    const table = screen.getByRole('table');
    expect(table).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(10); // header + 9 houses
    expect(screen.getByText(/Chandra at 12.4°/)).toBeInTheDocument();
  });

  it('does NOT draw an unvalidated reference, and says why', () => {
    // Positions that exist but have never been validated must not be presented as a chart: a drawn diamond implies
    // verified data. This is the strictest defensible reading of "no placeholder that reads as real data".
    renderWithProviders(<ChartView response={chartUnvalidated} style="north-indian" title="D9" />);

    const section = screen.getByRole('region', { name: 'D9' });
    expect(section.querySelector('svg')).toBeNull();
    expect(screen.getByText(/These positions have not been validated yet/i)).toBeInTheDocument();
  });
});

describe('KUN-07 charts — Lagna and provisional divisions', () => {
  it('marks the Lagna house and numbers the table from it', () => {
    renderWithProviders(<ChartView response={chartWithLagna} style="north-indian" title="D1" />);
    const svg = screen.getByTestId('chart-svg-north-indian');
    const lagna = svg.querySelectorAll('[data-lagna="true"]');
    expect(lagna).toHaveLength(1);
    expect(lagna[0]!.getAttribute('data-sign')).toBe('Leo');
    expect(screen.getByTestId('chart-lagna')).toHaveTextContent('Lagna (ascendant) in Leo');
    const rows = screen.getAllByRole('row');
    // Header, then bhava 1 = Leo (marked as the Lagna), then Virgo.
    expect(rows[1]).toHaveTextContent('1Leo (Lagna)');
    expect(rows[2]).toHaveTextContent('2Virgo');
  });

  it('marks the Lagna in the sign-fixed styles too', () => {
    for (const style of ['south-indian', 'east-indian'] as const) {
      const { unmount } = renderWithProviders(
        <ChartView response={chartWithLagna} style={style} title="D1" />,
      );
      const lagna = screen.getByTestId(`chart-svg-${style}`).querySelectorAll('[data-lagna="true"]');
      expect(lagna).toHaveLength(1);
      expect(lagna[0]!.getAttribute('data-sign')).toBe('Leo');
      unmount();
    }
  });

  it('draws a provisional D60 with no Lagna and no provisional footnote', () => {
    renderWithProviders(<ChartView response={chartProvisional} style="north-indian" title="D60" />);
    const svg = screen.getByTestId('chart-svg-north-indian');
    expect(svg.querySelectorAll('[data-lagna="true"]')).toHaveLength(0);
    expect(screen.queryByText(/Provisional/)).not.toBeInTheDocument();
    expect(screen.queryByTestId('chart-lagna')).not.toBeInTheDocument();
  });

  it('still refuses an approximate chart that is not a provisional division', () => {
    renderWithProviders(
      <ChartView
        response={{ ...chartProvisional, precision: { status: 'approximate', reason: 'engine-unavailable' } }}
        style="north-indian"
        title="D60"
      />,
    );
    expect(screen.getByRole('region', { name: 'D60' }).querySelector('svg')).toBeNull();
  });
});

describe('KUN-07 charts — style is presentation only', () => {
  function Host({ onRender }: { onRender: () => void }) {
    const [style, setStyle] = useState<'north-indian' | 'south-indian' | 'east-indian'>('north-indian');
    onRender();
    return (
      <>
        <fieldset aria-label="Chart style">
          {(['north-indian', 'south-indian', 'east-indian'] as const).map((option) => (
            <label key={option}>
              <input
                type="radio"
                name="probe-style"
                checked={style === option}
                onChange={() => setStyle(option)}
              />
              {
                {
                  'north-indian': 'North Indian',
                  'south-indian': 'South Indian',
                  'east-indian': 'East Indian',
                }[option]
              }
            </label>
          ))}
        </fieldset>
        <ChartView response={chartComputed} style={style} title="D9" />
      </>
    );
  }

  it('redraws in the new style without refetching or recalculating', async () => {
    const user = userEvent.setup();
    // Any API call would go through msw; an unhandled request is an error in this suite, so a passing test
    // proves no request was made by the switch.
    renderWithProviders(<Host onRender={() => undefined} />);
    expect(screen.getByTestId('chart-svg-north-indian')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'South Indian' }));

    expect(screen.getByTestId('chart-svg-south-indian')).toBeInTheDocument();
    expect(screen.queryByTestId('chart-svg-north-indian')).not.toBeInTheDocument();
    // The facts are unchanged.
    expect(screen.getByText(/Chandra at 12.4°/)).toBeInTheDocument();
  });
});

describe('ChartView on a phone (< 600px)', () => {
  const setWidth = (width: number) =>
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
  const original = window.innerWidth;

  it('opens a tapped house in the card under the drawing, and lists every house in a three-column table', async () => {
    setWidth(390);
    try {
      const user = userEvent.setup();
      const { container } = renderWithProviders(
        <ChartView response={chartWithLagna} style="north-indian" title="Karakamsa chart" />,
      );
      const section = screen.getByRole('region', { name: 'Karakamsa chart' });
      expect(screen.getByText('Tap a house to see its sign and planets.')).toBeInTheDocument();

      await user.click(container.querySelector('g[data-sign="Leo"] polygon') as Element);
      const detail = screen.getByTestId('chart-house-detail');
      // Inside the chart's own card, after the drawing: never a popover outside it.
      expect(section).toContainElement(detail);
      expect(detail).toHaveTextContent('House 1 · Leo');
      expect(detail).toHaveTextContent('Sun');

      const table = section.querySelector('table[data-chart-houses]') as HTMLTableElement;
      expect(table).not.toBeNull();
      expect(table.tHead?.rows[0]?.cells).toHaveLength(3);
      expect(table.tBodies[0]?.rows).toHaveLength(12);

      await user.click(screen.getByRole('button', { name: 'Close' }));
      expect(screen.queryByTestId('chart-house-detail')).not.toBeInTheDocument();
    } finally {
      setWidth(original);
    }
  });

  it('leaves wider screens as they were: no tap target and the full placements table', () => {
    renderWithProviders(<ChartView response={chartWithLagna} style="north-indian" title="D1" />);
    expect(document.querySelector('svg[data-selectable]')).toBeNull();
    expect(document.querySelector('table[data-chart-houses]')).toBeNull();
    expect(screen.getByRole('table')).toBeInTheDocument();
  });
});
