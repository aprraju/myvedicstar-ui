import { z } from 'zod';

import { divisionalChartResponseSchema } from './kundali-charts';

/**
 * Shodashvarga (sixteen divisional charts) contract.
 *
 * `GET /api/v1/kundali/{profileId}/sections/vargas` returns every varga of the BPHS ch. 6 scheme in one response, each
 * in exactly the shape of the single-chart endpoint (`divisionalChartResponseSchema`). One request, one engine run:
 * the grid of sixteen charts and the planet-by-varga table are both drawn from this payload, so the table can never
 * disagree with a chart.
 *
 * Each entry keeps its own `precision`, so a provisional division (D60, ADR-0016) is flagged on its own chart and in
 * its own table column; the section is not all-or-nothing.
 */

/** The sixteen vargas, in the order BPHS ch. 6 lists them. The order is the grid and table column order. */
export const shodashvargaValues = [
  'D1',
  'D2',
  'D3',
  'D4',
  'D7',
  'D9',
  'D10',
  'D12',
  'D16',
  'D20',
  'D24',
  'D27',
  'D30',
  'D40',
  'D45',
  'D60',
] as const;
export type Shodashvarga = (typeof shodashvargaValues)[number];

export const kundaliVargasSchema = z
  .object({
    vargas: z.array(divisionalChartResponseSchema).min(1),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    for (const varga of value.vargas) {
      if (seen.has(varga.divisional)) {
        ctx.addIssue({ code: 'custom', message: `duplicate varga ${varga.divisional}` });
      }
      seen.add(varga.divisional);
      if (varga.divisional === 'BhavaChalit') {
        // The Chalit is a house frame, not a varga; it has its own section (kundali-bhavas.ts).
        ctx.addIssue({ code: 'custom', message: 'BhavaChalit is not a varga' });
      }
    }
  });
export type KundaliVargas = z.infer<typeof kundaliVargasSchema>;
