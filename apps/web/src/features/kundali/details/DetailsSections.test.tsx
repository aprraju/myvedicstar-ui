import {
  kundaliAvakhadaSchema,
  kundaliAvasthasSchema,
  kundaliBasicDetailsSchema,
  kundaliFriendshipSchema,
  kundaliKarakasSchema,
} from '@myvedicstar/contracts';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { axeViolations } from '../../../test/axe';
import { renderWithProviders } from '../../../test/render';
import { AvakhadaSection } from './AvakhadaSection';
import { AvasthasSection } from './AvasthasSection';
import { BasicDetailsSection } from './BasicDetailsSection';
import { dms, hms, signedMinutes, utcOffset } from './detailsText';
import { avakhada, avasthas, basicDetails, basicDetailsWithoutTime, friendship, karakas } from './fixtures';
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
  it('lists the table and every attribute without a cited source', () => {
    renderWithProviders(<AvakhadaSection section={avakhada} />);
    expect(screen.getByText('Punarvasu, pada 4')).toBeInTheDocument();
    expect(screen.getByText('Paya')).toBeInTheDocument();
    expect(screen.getByText('Ghatak (malefic) table')).toBeInTheDocument();
    expect(screen.getAllByText(/no cited source/).length).toBe(5);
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
    expect(screen.getByText('27° 35′ 46″')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Scheme'), { target: { value: 'bphs-8' } });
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
