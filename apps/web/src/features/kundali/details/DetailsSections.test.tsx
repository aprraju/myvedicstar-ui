import {
  kundaliAvakhadaSchema,
  kundaliAvasthasSchema,
  kundaliBasicDetailsSchema,
  kundaliFriendshipSchema,
  kundaliKarakasSchema,
} from '@myvedicstar/contracts';
import { dms, hms, signedMinutes, utcOffset } from '@myvedicstar/kundali-model/details-text';
import {
  avakhada,
  avasthas,
  basicDetails,
  basicDetailsWithoutTime,
  friendship,
  karakas,
} from '@myvedicstar/testing/kundali/details';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { axeViolations } from '../../../test/axe';
import { renderWithProviders } from '../../../test/render';
import { AvakhadaSection } from './AvakhadaSection';
import { AvasthasSection } from './AvasthasSection';
import { BasicDetailsSection } from './BasicDetailsSection';
import { FriendshipSection } from './FriendshipSection';
import { KarakasSection } from './KarakasSection';

describe('chart-details fixtures are valid payloads', () => {
  it('parses with the contract schemas', () => {
    expect(kundaliBasicDetailsSchema.safeParse(basicDetails).success).toBe(true);
    expect(kundaliBasicDetailsSchema.safeParse(basicDetailsWithoutTime).success).toBe(true);
    expect(kundaliAvakhadaSchema.safeParse(avakhada).success).toBe(true);
    expect(kundaliFriendshipSchema.safeParse(friendship).success).toBe(true);
    expect(kundaliKarakasSchema.safeParse(karakas).success).toBe(true);
    expect(kundaliAvasthasSchema.safeParse(avasthas).success).toBe(true);
  });

  it('rejects a withheld block that is not named in unsupported', () => {
    expect(kundaliBasicDetailsSchema.safeParse({ ...basicDetails, panchang: null }).success).toBe(false);
    expect(kundaliAvakhadaSchema.safeParse({ ...avakhada, avakhada: null }).success).toBe(false);
  });
});

describe('formatting helpers', () => {
  it('formats angles, sidereal time, offsets and corrections', () => {
    expect(dms(23.8536)).toBe('23° 51′ 13″');
    expect(hms(180)).toBe('12h 00m 00s');
    expect(utcOffset(330)).toBe('UTC+05:30');
    expect(utcOffset(-300)).toBe('UTC−05:00');
    expect(signedMinutes(-16.0532)).toBe('−16 min 03 s');
  });
});

describe('Basic details', () => {
  it('shows the birth Panchang, ishtkaal and astronomical data', () => {
    renderWithProviders(<BasicDetailsSection section={basicDetails} />);
    expect(screen.getByText(/Pratipada/)).toBeInTheDocument();
    expect(screen.getByText('Mangalavara')).toBeInTheDocument();
    expect(screen.getByText('10 ghati 25 pala')).toBeInTheDocument();
    expect(screen.getByText('Lahiri 23° 51′ 13″')).toBeInTheDocument();
    expect(screen.getByText('UTC+05:30')).toBeInTheDocument();
  });

  it('replaces a withheld Panchang with its reason, never blanks', () => {
    renderWithProviders(<BasicDetailsSection section={basicDetailsWithoutTime} />);
    expect(screen.queryByText('Mangalavara')).not.toBeInTheDocument();
    expect(screen.getAllByText(/birth time/i).length).toBeGreaterThan(0);
  });

  it('has no axe violations', async () => {
    const { container } = renderWithProviders(<BasicDetailsSection section={basicDetails} />);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('Avakhada', () => {
  it('shows Paya, Yunja, the name alphabet, favourable points and Ghatak without convention or rule-set notes', () => {
    renderWithProviders(<AvakhadaSection section={avakhada} />);
    expect(screen.getByText('Punarvasu, pada 4')).toBeInTheDocument();
    expect(screen.getByText('Birth identity from the Moon sign and nakshatra.')).toBeInTheDocument();
    expect(screen.queryByText(/Rule set/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Favourable points' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Ghatak chakra' })).toBeInTheDocument();
    const [main, favourable, ghatak] = screen.getAllByRole('table');
    const row = (table: HTMLElement, label: string) =>
      within(table).getByRole('rowheader', { name: label }).closest('tr')!;
    expect(row(main!, 'Paya')).toHaveTextContent(/^PayaCopper$/);
    expect(row(main!, 'Paya (nakshatra based)')).toHaveTextContent('Silver');
    expect(row(main!, 'Yunja')).toHaveTextContent('Madhya');
    expect(row(main!, 'Name alphabet')).toHaveTextContent('Hi (ही)');
    expect(row(favourable!, 'Lucky day')).toHaveTextContent('Monday');
    expect(row(favourable!, 'Lucky stone')).toHaveTextContent('Pearl');
    expect(row(ghatak!, 'Tithi')).toHaveTextContent('Bhadra (2, 7, 12)');
    expect(row(ghatak!, 'Lagna (opposite sex)')).toHaveTextContent('Aries');
    expect(screen.queryByText('Not shown')).not.toBeInTheDocument();
  });

  it('names a Paya withheld with the Lagna instead of leaving it blank', () => {
    const section = {
      ...avakhada,
      avakhada: { ...avakhada.avakhada!, lagna: null, lagnaLord: null, paya: null },
      unsupported: [
        { path: 'Lagna', reason: 'requires-exact-birth-time' },
        { path: 'Paya', reason: 'requires-exact-birth-time' },
      ],
    };
    expect(kundaliAvakhadaSchema.safeParse(section).success).toBe(true);
    expect(kundaliAvakhadaSchema.safeParse({ ...section, unsupported: [] }).success).toBe(false);
    renderWithProviders(<AvakhadaSection section={section} />);
    expect(screen.getByText('Not shown')).toBeInTheDocument();
    expect(screen.getAllByText('Paya').length).toBeGreaterThan(1);
  });

  it('rejects a table without the Paya, Yunja, syllable, favourable points and Ghatak fields', () => {
    const { ghatak: _ghatak, ...withoutGhatak } = avakhada.avakhada!;
    expect(kundaliAvakhadaSchema.safeParse({ ...avakhada, avakhada: withoutGhatak }).success).toBe(false);
  });

  it('has no axe violations', async () => {
    const { container } = renderWithProviders(<AvakhadaSection section={avakhada} />);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('Friendship', () => {
  it('renders three matrices with the compound relationship labelled', () => {
    renderWithProviders(<FriendshipSection section={friendship} />);
    const tables = screen.getAllByRole('table');
    expect(tables).toHaveLength(3);
    expect(within(tables[2]!).getAllByText('Great enemy')).toHaveLength(1);
  });

  it('has no axe violations', async () => {
    const { container } = renderWithProviders(<FriendshipSection section={friendship} />);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('Karakas', () => {
  it('names roles and asks for another scheme rather than re-ranking', () => {
    const onSchemeChange = vi.fn();
    renderWithProviders(<KarakasSection section={karakas} scheme="bphs-7" onSchemeChange={onSchemeChange} />);
    expect(screen.getByText('Atmakaraka')).toBeInTheDocument();
    expect(screen.queryByText('27° 35′ 46″')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Scheme/ }));
    fireEvent.click(screen.getByRole('option', { name: /Eight karakas/ }));
    expect(onSchemeChange).toHaveBeenCalledWith('bphs-8');
  });
});

describe('Avasthas', () => {
  it('shows the sign state with its overlays and names a withheld planet', () => {
    renderWithProviders(<AvasthasSection section={avasthas} />);
    expect(screen.getByText('Khala (enemy), Vikala (with a malefic), Kopa (combust)')).toBeInTheDocument();
    expect(screen.getByText(/Mars:/)).toBeInTheDocument();
  });
});
