import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { axeViolations } from '../../../test/axe';
import { renderWithProviders } from '../../../test/render';
import {
  yogasComputed,
  yogasEngineUnavailable,
  yogasFromRuleEngine,
  yogasPartiallyImplemented,
  yogasRuleNotImplemented,
  yogasUnknownBirthTime,
} from './fixtures';
import { YogasSection } from './YogasSection';

const zone = 'Asia/Kolkata';

describe('KUN-10 yogas — unsupported states are rendered, not omitted', () => {
  it('states rule-not-implemented with its reason code and renders no assessment list', () => {
    renderWithProviders(<YogasSection yogas={yogasRuleNotImplemented} timeZoneId={zone} />);

    expect(screen.getByText('Not available yet')).toBeInTheDocument();
    // The section-level explanation carries the reason; coverage repeats it per family, so scope to the panel.
    expect(screen.getAllByText(/the rule set for this is not implemented yet/).length).toBeGreaterThanOrEqual(
      1,
    );
    expect(screen.getByText(/rule-not-implemented/)).toBeInTheDocument();
    // No fabricated rows: no disclosure (an assessment row) and no table may exist. Family names appear only in the
    // coverage list, which states they are unavailable.
    expect(document.querySelectorAll('details')).toHaveLength(0);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('distinguishes an engine outage from a missing rule set', () => {
    renderWithProviders(<YogasSection yogas={yogasEngineUnavailable} timeZoneId={zone} />);
    expect(screen.getAllByText(/temporarily unavailable/).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/not implemented yet/)).not.toBeInTheDocument();
  });

  it('explains an unknown birth time as its own reason', () => {
    renderWithProviders(<YogasSection yogas={yogasUnknownBirthTime} timeZoneId={zone} />);
    expect(screen.getAllByText(/no birth time is recorded/).length).toBeGreaterThanOrEqual(1);
  });

  it('lists every owned family with its own availability in the unsupported state', () => {
    renderWithProviders(<YogasSection yogas={yogasRuleNotImplemented} timeZoneId={zone} />);

    // Even when the section itself is unavailable, coverage still names every family rather than showing nothing.
    // Nine now: arishta and graha-samyoga were added for api#325 so kemadruma/budha-aditya stop being forced under raja.
    const coverageTitle = screen.getByText('Assessment coverage');
    const coverage = coverageTitle.parentElement;
    expect(coverage).not.toBeNull();
    for (const family of [
      'Raja Yoga',
      'Dhana Yoga',
      'Gaja Kesari Yoga',
      'Pancha Mahapurusha Yoga',
      'Manglik Dosha',
      'Kaal Sarp Dosha',
      'Pitra Dosha',
      'Arishta Yoga',
      'Graha Samyoga',
    ]) {
      expect(within(coverage as HTMLElement).getByText(family)).toBeInTheDocument();
    }
  });
});

describe('KUN-10 yogas — evidence', () => {
  it('renders each assessment as an expandable disclosure with its conditions', async () => {
    renderWithProviders(<YogasSection yogas={yogasComputed} timeZoneId={zone} />);

    // Coverage also names the family, so target the disclosure heading specifically.
    const summary = screen.getAllByText('Gaja Kesari Yoga').find((el) => el.closest('summary') !== null)!;
    expect(summary.closest('summary')).not.toBeNull();

    const disclosure = summary.closest('details') as HTMLDetailsElement;
    // The evidence is present in the DOM whether or not the row is open.
    expect(within(disclosure).getByText('Jupiter in a kendra from the Moon')).toBeInTheDocument();
    expect(within(disclosure).getByText('Jupiter in the 4th from the Moon')).toBeInTheDocument();
    expect(within(disclosure).queryByText(/Rule set/)).not.toBeInTheDocument();

    // And the disclosure actually opens from the keyboard.
    const user = userEvent.setup();
    const summaryElement = summary.closest('summary') as HTMLElement;
    expect(disclosure.open).toBe(false);
    // Clicking the summary is the same code path Enter takes on a focused summary; jsdom does not emulate the browser's
    // default keyboard activation for <summary>, so this asserts the control is reachable and toggles.
    summaryElement.focus();
    expect(document.activeElement).toBe(summaryElement);
    await user.click(summaryElement);
    expect(disclosure.open).toBe(true);
  });

  it('distinguishes present, not present and cannot-be-determined in words', () => {
    renderWithProviders(<YogasSection yogas={yogasComputed} timeZoneId={zone} />);

    expect(screen.getAllByText('Present').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Cannot be determined/).length).toBeGreaterThanOrEqual(1);

    const kaalSarp = screen
      .getAllByText('Kaal Sarp Yoga')
      .find((el) => el.closest('details'))!
      .closest('details') as HTMLElement;
    // An indeterminate row shows the unknown condition as its explanation rather than a bare verdict.
    expect(within(kaalSarp).getByText('All planets between Rahu and Ketu')).toBeInTheDocument();
  });

  it('renders exceptions and cancellations as their own categories', () => {
    renderWithProviders(<YogasSection yogas={yogasComputed} timeZoneId={zone} />);

    const manglik = screen
      .getAllByText('Manglik Dosha')
      .find((el) => el.closest('details'))!
      .closest('details') as HTMLElement;
    expect(within(manglik).getByText('Exceptions')).toBeInTheDocument();
    expect(within(manglik).getByText('Cancellations')).toBeInTheDocument();
    expect(within(manglik).getByText(/Cancelled: Mars in its own sign/)).toBeInTheDocument();
  });

  it('says "none recorded" for an empty category instead of hiding it', () => {
    renderWithProviders(<YogasSection yogas={yogasComputed} timeZoneId={zone} />);
    const gaja = screen
      .getAllByText('Gaja Kesari Yoga')
      .find((el) => el.closest('details'))!
      .closest('details') as HTMLElement;
    // opposing, exceptions and cancellations are all empty for this assessment; each says so explicitly.
    expect(within(gaja).getAllByText('None recorded.').length).toBe(3);
    expect(within(gaja).getByText('Supporting placements')).toBeInTheDocument();
  });
});

describe('KUN-10 yogas — natal versus transit', () => {
  it('keeps transit findings in their own group, dated, and never as natal', () => {
    renderWithProviders(<YogasSection yogas={yogasComputed} timeZoneId={zone} />);

    const transitGroup = document.querySelector('[data-scope="transit"]') as HTMLElement;
    expect(transitGroup).not.toBeNull();
    expect(within(transitGroup).getByText(/not permanent natal findings/)).toBeInTheDocument();
    expect(within(transitGroup).getByText(/Referenced at/)).toBeInTheDocument();

    const natalGroup = document.querySelector('[data-scope="natal"]') as HTMLElement;
    expect(within(natalGroup).queryByText('Raja Yoga (transit activation)')).not.toBeInTheDocument();
  });
});

describe('KUN-10 yogas — coverage', () => {
  it('shows a partially implemented engine as some available and some explained', () => {
    renderWithProviders(<YogasSection yogas={yogasPartiallyImplemented} timeZoneId={zone} />);

    // Raja has no rule set yet in this payload.
    const coverage = screen.getByText('Assessment coverage').parentElement as HTMLElement;
    expect(
      within(coverage).getAllByText(/Not available: the rule set for this is not implemented yet/).length,
    ).toBeGreaterThanOrEqual(4);
    expect(within(coverage).getAllByText('Available').length).toBe(2);
  });
});

describe('KUN-10 yogas — accessibility', () => {
  it('has no axe violations in the computed state', async () => {
    const { container } = renderWithProviders(<YogasSection yogas={yogasComputed} timeZoneId={zone} />);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('renders the assessment family label (ui#183)', () => {
    renderWithProviders(<YogasSection yogas={yogasComputed} timeZoneId={zone} />);

    const summary = screen.getAllByText('Gaja Kesari Yoga').find((el) => el.closest('summary') !== null)!;
    const disclosure = summary.closest('details') as HTMLElement;
    // The family used to be invisible: only the coverage list named families. A cached payload with no `families`
    // array still shows its single `family`.
    expect(within(disclosure).getByText('Family: Gaja Kesari Yoga')).toBeInTheDocument();
  });

  it('renders BOTH family labels for an assessment that belongs to more than one (ui#183)', () => {
    const multiFamilyYogas: typeof yogasComputed = {
      ...yogasComputed,
      assessments: [
        {
          ...yogasComputed.assessments[0]!,
          family: 'arishta',
          families: ['arishta', 'raja'],
        },
      ],
    };
    renderWithProviders(<YogasSection yogas={multiFamilyYogas} timeZoneId={zone} />);

    const label = screen.getByText(/^Family:/).closest('p') as HTMLElement;
    // Not truncated to one: the whole point of the additive families[] field is that an assessment can belong to
    // more than one family, and a single-family render is exactly the half-delivery this issue is about. Both labels
    // appear on the one comma/·-separated line.
    expect(label).toHaveTextContent('Family: Arishta Yoga · Raja Yoga');
  });
  it('renders the api#325 corrected families from a payload shaped exactly as the API now emits it', () => {
    // Built to mirror KundaliYogaAssessmentResponse after api#325: the single `family` is FamiliesOf(code)[0] and
    // `families` is the same list. kemadruma -> arishta, budha-aditya -> graha-samyoga; neither is raja any more.
    const apiShaped: typeof yogasComputed = {
      ...yogasComputed,
      assessments: [
        {
          ...yogasComputed.assessments[0]!,
          key: 'kemadruma',
          family: 'arishta',
          families: ['arishta'],
          code: 'kemadruma',
          name: 'Kemadruma',
        },
        {
          ...yogasComputed.assessments[0]!,
          key: 'budha-aditya',
          family: 'graha-samyoga',
          families: ['graha-samyoga'],
          code: 'budha-aditya',
          name: 'Budha-Aditya',
        },
      ],
      families: [
        { family: 'arishta', available: true, ruleSetVersion: 'yoga-2026.1' },
        { family: 'graha-samyoga', available: true, ruleSetVersion: 'yoga-2026.1' },
      ],
    };
    renderWithProviders(<YogasSection yogas={apiShaped} timeZoneId={zone} />);

    const kemadruma = screen.getByText('Kemadruma').closest('details') as HTMLElement;
    expect(within(kemadruma).getByText(/Family:/)).toHaveTextContent('Family: Arishta Yoga');
    // Not the old forced classification.
    expect(within(kemadruma).queryByText(/Raja Yoga/)).not.toBeInTheDocument();

    const budha = screen.getByText('Budha-Aditya').closest('details') as HTMLElement;
    expect(within(budha).getByText(/Family:/)).toHaveTextContent('Family: Graha Samyoga');
    expect(within(budha).queryByText(/Raja Yoga/)).not.toBeInTheDocument();
  });
  it('has no axe violations in the unsupported state', async () => {
    const { container } = renderWithProviders(
      <YogasSection yogas={yogasRuleNotImplemented} timeZoneId={zone} />,
    );
    expect(await axeViolations(container)).toEqual([]);
  });

  it('renders one section heading with an accessible name', () => {
    renderWithProviders(<YogasSection yogas={yogasRuleNotImplemented} timeZoneId={zone} />);
    expect(screen.getByRole('region', { name: 'Yogas and doshas' })).toBeInTheDocument();
  });
});

describe('Rule Engine results — source label and citation under each yoga or dosha', () => {
  // The yoga's own card: the name inside a summary (a family of the same name also appears in the coverage list).
  const card = (name: string) =>
    (
      screen
        .getAllByText(name)
        .find((el) => el.closest('summary'))!
        .closest('details') as HTMLElement
    ).parentElement as HTMLElement;

  it('shows the interpretation, the classical label and the citation without expanding the row', () => {
    renderWithProviders(<YogasSection yogas={yogasFromRuleEngine} timeZoneId={zone} />);

    const kemadruma = card('Kemadruma Yoga');
    expect(within(kemadruma).getByText(/neither the second nor the twelfth sign/)).toBeVisible();
    expect(within(kemadruma).getByText('From the classical texts')).toBeVisible();
    expect(within(kemadruma).getByText(/^Source:/)).toHaveTextContent(
      'Source: The Brihat jataka of Varaha Mihira, chapter 13, verse 5-6, page 140',
    );
  });

  it('gives the reason for a rule that cannot be determined', () => {
    renderWithProviders(<YogasSection yogas={yogasFromRuleEngine} timeZoneId={zone} />);

    const hamsa = card('Hamsa Yoga');
    expect(within(hamsa).getAllByText('Cannot be determined').length).toBeGreaterThanOrEqual(1);
    expect(within(hamsa).getByText(/^Why:/)).toHaveTextContent(
      'Why: The birth time is not known exactly, so the houses cannot be fixed.',
    );
  });

  it('labels the modern Kaal Sarp definition as not from the classical texts', () => {
    renderWithProviders(<YogasSection yogas={yogasFromRuleEngine} timeZoneId={zone} />);

    const kaalSarp = card('Kaal Sarp Yoga');
    expect(within(kaalSarp).getByText('Modern (not from classical texts)')).toBeInTheDocument();
    expect(within(kaalSarp).queryByText('From the classical texts')).not.toBeInTheDocument();
    expect(within(kaalSarp).getByText(/^Source:/)).toHaveTextContent(
      'Source: MyVedicStar Kaal Sarp specification',
    );
  });

  it("labels Star's own rules and shows no citation for them", () => {
    renderWithProviders(<YogasSection yogas={yogasFromRuleEngine} timeZoneId={zone} />);

    const gaja = card('Gaja Kesari Yoga');
    expect(within(gaja).getByText('MyVedicStar calculation')).toBeInTheDocument();
    expect(within(gaja).queryByText(/^Source:/)).not.toBeInTheDocument();
  });

  it('renders a row without a source exactly as before', () => {
    renderWithProviders(<YogasSection yogas={yogasComputed} timeZoneId={zone} />);
    expect(screen.queryByText(/^Source:/)).not.toBeInTheDocument();
    expect(screen.queryByText('From the classical texts')).not.toBeInTheDocument();
  });

  it('has no axe violations with source notes', async () => {
    const { container } = renderWithProviders(<YogasSection yogas={yogasFromRuleEngine} timeZoneId={zone} />);
    expect(await axeViolations(container)).toEqual([]);
  });
});
