import {
  type InterpretationDomain,
  interpretationDomainValues,
  type InterpretationEntry,
} from '@myvedicstar/contracts';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { I18nProvider } from '../../../shared/i18n/I18nProvider';
import { InterpretationsPanel } from './InterpretationsPanel';
import { type DomainRequest, narratorIsOff, toDomainView } from './sections';

/** An entry as the API sends it for one domain. */
function entry(
  domain: InterpretationDomain,
  overrides: Partial<InterpretationEntry> = {},
): InterpretationEntry {
  return {
    domain,
    status: 'not-evaluated',
    text: null,
    factors: [],
    reason: 'ai-disabled',
    unknownFactorReferences: [],
    ...overrides,
  };
}

const answered = (value: InterpretationEntry): DomainRequest => ({
  domain: value.domain as InterpretationDomain,
  state: 'answered',
  entry: value,
});

/** Production today: no narrator configured, so every domain is answered `not-evaluated` / `ai-disabled`. */
const narratorOff = (): DomainRequest[] =>
  interpretationDomainValues.map((domain) => answered(entry(domain)));

function renderPanel(requests: DomainRequest[], onRetry?: () => void) {
  return render(
    <I18nProvider>
      <InterpretationsPanel profileName="Asha" requests={requests} onRetry={onRetry} />
    </I18nProvider>,
  );
}

/** Only the per-domain regions carry `data-domain`; the panel's own section is a region too. */
function domainRegions() {
  return screen.getAllByRole('region').filter((region) => region.hasAttribute('data-domain'));
}

describe('InterpretationsPanel — the narrator is off (production today)', () => {
  it('says once that interpretations are not enabled yet, and marks every domain not-enabled', () => {
    renderPanel(narratorOff());

    expect(
      screen.getByRole('heading', { name: /interpretations are not available yet/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/not enabled on this service yet/i)).toBeInTheDocument();
    const regions = domainRegions();
    expect(regions).toHaveLength(interpretationDomainValues.length);
    for (const region of regions) expect(region).toHaveAttribute('data-status', 'not-enabled');
  });

  it('never claims anything is still loading or broken when the server refused by configuration', () => {
    renderPanel(narratorOff());
    expect(screen.queryByText(/still being prepared/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/could not be calculated/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /try again/i })).not.toBeInTheDocument();
  });

  it('shows the traditional-interpretation label regardless of what the server returns', () => {
    renderPanel(narratorOff());
    expect(screen.getByText(/not predictions, and nothing here is guaranteed/i)).toBeInTheDocument();
  });
});

describe('InterpretationsPanel — each domain renders on its own', () => {
  it('renders a ready reading and the factors it rests on', () => {
    renderPanel([
      answered(
        entry('career', {
          status: 'ready',
          text: 'Career reading text.',
          reason: null,
          factors: [{ id: 'graha.saturn.sign', description: 'Saturn in Capricorn' }],
        }),
      ),
    ]);

    const career = screen.getByRole('region', { name: 'Career' });
    expect(within(career).getByText('Career reading text.')).toBeInTheDocument();
    expect(within(career).getByText('Saturn in Capricorn')).toBeInTheDocument();
    // One domain ready means the narrator is on: no section-level "not enabled" notice.
    expect(
      screen.queryByRole('heading', { name: /interpretations are not available yet/i }),
    ).not.toBeInTheDocument();
  });

  it('keeps pending, withheld, unavailable and failed as different sentences', () => {
    renderPanel([
      { domain: 'career', state: 'loading' },
      answered(entry('marriage', { status: 'withheld', reason: 'content-rejected' })),
      answered(entry('wellbeing', { status: 'not-evaluated', reason: 'input-missing' })),
      { domain: 'finance', state: 'error' },
      answered(entry('education', { status: 'withheld', reason: 'a-future-reason' })),
    ]);

    expect(screen.getByRole('region', { name: 'Career' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('region', { name: 'Career' })).toHaveTextContent(/still being prepared/);
    expect(screen.getByRole('region', { name: 'Marriage' })).toHaveTextContent(
      /did not pass the content checks/,
    );
    expect(screen.getByRole('region', { name: 'Wellbeing' })).toHaveTextContent(
      /chart values it needs have not been calculated/,
    );
    expect(screen.getByRole('region', { name: 'Finance' })).toHaveTextContent(/could not be calculated/);
    // An unknown reason is named as unknown, never echoed.
    expect(screen.getByRole('region', { name: 'Education' })).toHaveTextContent(/does not recognise yet/);
    expect(screen.queryByText(/a-future-reason/)).not.toBeInTheDocument();
  });

  it('offers a retry only when a request failed', () => {
    let retried = 0;
    renderPanel([{ domain: 'career', state: 'error' }], () => {
      retried += 1;
    });
    screen.getByRole('button', { name: /try again/i }).click();
    expect(retried).toBe(1);
  });
});

describe('toDomainView', () => {
  it('treats a ready entry with no text as failed rather than an empty paragraph', () => {
    expect(toDomainView(answered(entry('career', { status: 'ready', text: '  ', reason: null })))).toEqual({
      domain: 'career',
      status: 'failed',
    });
  });

  it('treats a response that does not mention the domain as absent', () => {
    expect(toDomainView({ domain: 'career', state: 'answered', entry: null })).toEqual({
      domain: 'career',
      status: 'absent',
    });
  });

  it('reports the narrator off only when every domain says so', () => {
    expect(narratorIsOff(narratorOff().map(toDomainView))).toBe(true);
    const mixed = narratorOff();
    mixed[0] = { domain: 'career', state: 'loading' };
    expect(narratorIsOff(mixed.map(toDomainView))).toBe(false);
    expect(narratorIsOff([])).toBe(false);
  });
});
