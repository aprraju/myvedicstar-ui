import { kundaliYogasSchema } from '@myvedicstar/contracts';
import {
  yogasComputed,
  yogasEngineUnavailable,
  yogasRuleNotImplemented,
  yogasUnknownBirthTime,
  yogasWithTransit,
} from '@myvedicstar/testing/kundali/yogas';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { axeViolations } from '../../../test/axe';
import { renderWithProviders } from '../../../test/render';
import { YogasSection } from './YogasSection';

const zone = 'Asia/Kolkata';
const row = (name: string) => screen.getByText(name).closest('li') as HTMLElement;

describe('Yogas and doshas — unavailable states are explained', () => {
  it.each([
    [yogasRuleNotImplemented, /this is not calculated yet/],
    [yogasEngineUnavailable, /temporarily unavailable/],
    [yogasUnknownBirthTime, /no birth time is recorded/],
  ])('says why nothing is listed (%#)', async (yogas, reason) => {
    const { container } = renderWithProviders(<YogasSection yogas={yogas} timeZoneId={zone} />);
    expect(screen.getByRole('region', { name: 'Yogas and doshas' })).toBeInTheDocument();
    expect(screen.getByText(reason)).toBeInTheDocument();
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('Yogas and doshas — findings', () => {
  it('opens a present finding onto its explanation', async () => {
    renderWithProviders(<YogasSection yogas={yogasComputed} timeZoneId={zone} />);
    const kemadruma = row('Kemadruma Yoga');
    expect(within(kemadruma).getByText('Present')).toBeInTheDocument();
    expect(within(kemadruma).getByText(/neither the second nor the twelfth sign/)).not.toBeVisible();
    await userEvent.click(within(kemadruma).getByText('Kemadruma Yoga'));
    expect(within(kemadruma).getByText(/neither the second nor the twelfth sign/)).toBeVisible();
  });

  it('shows only the name and status, with nothing to open, for a finding that is not present', () => {
    renderWithProviders(<YogasSection yogas={yogasComputed} timeZoneId={zone} />);
    expect(row('Gaja Kesari Yoga')).toHaveTextContent(/^Gaja Kesari YogaNot present$/);
    expect(row('Gaja Kesari Yoga').querySelector('details')).toBeNull();
  });

  it('never opens a not-present finding, even if a payload carries text for it', () => {
    const [present, ...rest] = yogasComputed.assessments;
    const yogas = {
      ...yogasComputed,
      assessments: [{ ...present!, status: 'not-satisfied' as const }, ...rest],
    };
    renderWithProviders(<YogasSection yogas={yogas} timeZoneId={zone} />);
    expect(row('Kemadruma Yoga')).toHaveTextContent(/^Kemadruma YogaNot present$/);
  });

  it('gives a present finding without an explanation nothing to open', () => {
    renderWithProviders(<YogasSection yogas={yogasComputed} timeZoneId={zone} />);
    expect(row('Manglik Dosha')).toHaveTextContent(/^Manglik DoshaPresent$/);
    expect(row('Manglik Dosha').querySelector('details')).toBeNull();
  });

  it('says why a finding cannot be determined', () => {
    renderWithProviders(<YogasSection yogas={yogasComputed} timeZoneId={zone} />);
    expect(row('Hamsa Yoga')).toHaveTextContent(/Cannot be determined/);
    expect(row('Hamsa Yoga')).toHaveTextContent(/The birth time is not known exactly/);
  });

  it('keeps transit findings in their own dated group', () => {
    renderWithProviders(<YogasSection yogas={yogasWithTransit} timeZoneId={zone} />);
    const transit = document.querySelector('[data-scope="transit"]') as HTMLElement;
    expect(within(transit).getByRole('heading', { name: 'Transit findings' })).toBeInTheDocument();
    expect(within(transit).getByText(/Referenced at/)).toBeInTheDocument();
    expect(within(transit).queryByText('Kemadruma Yoga')).not.toBeInTheDocument();
  });

  it('shows no technical detail, from an API that still sends it too', async () => {
    const factor = [{ code: 'x', text: 'A technical factor' }];
    const older = {
      ...yogasComputed,
      families: [{ family: 'raja', available: false, reason: 'rule-not-implemented' }],
      assessments: yogasComputed.assessments.map((assessment) => ({
        ...assessment,
        family: 'arishta',
        families: ['arishta'],
        conditions: [{ code: 'c', text: 'A technical factor', truth: 'unknown' }],
        supporting: factor,
        opposing: factor,
        exceptions: factor,
        cancellations: [],
        ruleSetVersion: 'yogas-classical-3',
      })),
    };
    const parsed = kundaliYogasSchema.parse(older);
    expect(parsed).toEqual(yogasComputed);
    const { container } = renderWithProviders(<YogasSection yogas={parsed} timeZoneId={zone} />);
    expect(container).not.toHaveTextContent(
      /technical factor|Natal|Family|Tested conditions|Met|Supporting|Opposing|Exceptions|Cancellations|None recorded|Assessment coverage|Expand any/,
    );
    expect(await axeViolations(container)).toEqual([]);
  });
});
