import { type KundaliGochar, type KundaliTransitsSection, varshaphalState } from '@myvedicstar/contracts';
import { deviceTimeZone } from '@myvedicstar/date-time';
import { degreeInSign, transitChart } from '@myvedicstar/kundali-model/derived-charts';
import { reasonKey } from '@myvedicstar/kundali-model/reason-text';
import { varshaphalPathLabel, varshaphalValueText } from '@myvedicstar/kundali-model/varshaphal-labels';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button } from '../../../shared/components';
import { useTranslation } from '../../../shared/i18n';
import { useFormatters } from '../../../shared/useFormatters';
import { BirthDateField, TimeInput } from '../../astro-profiles/BirthFields';
import { ChartView } from '../ChartView';
import {
  Badge,
  DataTable,
  type Fact,
  Facts,
  Grid,
  Lines,
  QueryBody,
  QuerySection,
  SectionCard,
  SubHeading,
} from '../kit';
import { useChart, useGochar, useTransits, useVarshaphal } from '../queries';

export function TransitsView({ profileId }: { profileId: string }) {
  return (
    <>
      <GocharSection profileId={profileId} />
      <TransitsSection profileId={profileId} />
      <VarshaphalSection profileId={profileId} />
    </>
  );
}

const pad = (value: number) => String(value).padStart(2, '0');
/** An instant as the phone's own wall-clock date and time. */
const localParts = (at: Date) => ({
  date: `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`,
  time: `${pad(at.getHours())}:${pad(at.getMinutes())}:00`,
});

function GocharSection({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const format = useFormatters();
  /** The chosen instant; null means now. */
  const [at, setAt] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ date: string; time: string } | null>(null);
  const query = useGochar(profileId, at);
  const step = (days: number) => {
    const next = at === null ? new Date() : new Date(at);
    // By calendar day, so the clock time survives a daylight-saving change.
    next.setDate(next.getDate() + days);
    setAt(next.toISOString());
    setDraft(null);
  };
  return (
    <SectionCard tone="transits" title={t('kundali.gochar.title')} intro={t('kundali.gochar.intro')}>
      <View style={styles.steps}>
        <Button
          variant="secondary"
          icon="chevron-back"
          label=""
          accessibilityLabel={t('goodTime.previousDay')}
          onPress={() => step(-1)}
        />
        <Button
          variant="secondary"
          icon="chevron-forward"
          label=""
          accessibilityLabel={t('goodTime.nextDay')}
          onPress={() => step(1)}
        />
        <Button
          variant="secondary"
          icon="calendar-outline"
          label={t('kundali.gochar.dateLabel')}
          expanded={draft !== null}
          onPress={() => setDraft(draft ? null : localParts(at === null ? new Date() : new Date(at)))}
        />
        <Button
          variant="secondary"
          label={t('kundali.gochar.now')}
          disabled={at === null}
          onPress={() => {
            setAt(null);
            setDraft(null);
          }}
        />
      </View>
      {draft && (
        <View style={styles.gap}>
          <BirthDateField
            label={t('kundali.gochar.date')}
            value={draft.date}
            timeZone={deviceTimeZone()}
            latest="2199-12-31"
            onChange={(date) => setDraft((current) => current && { ...current, date })}
          />
          <TimeInput
            label={t('kundali.gochar.time')}
            value={draft.time}
            onChange={(time) => setDraft((current) => current && { ...current, time })}
          />
          <Button
            label={t('kundali.gochar.show')}
            disabled={!draft.date || !draft.time}
            onPress={() => {
              setAt(new Date(`${draft.date}T${draft.time}`).toISOString());
              setDraft(null);
            }}
          />
        </View>
      )}
      <QueryBody title={t('kundali.gochar.title')} query={query}>
        {(section) => (
          <>
            <AppText accessibilityLiveRegion="polite">
              {t('kundali.gochar.at', {
                at: format.dateTimeWithYear(section.at, section.displayTimezone),
                zone: section.displayTimezone,
              })}
            </AppText>
            <Gochar profileId={profileId} section={section} />
          </>
        )}
      </QueryBody>
    </SectionCard>
  );
}

function Gochar({ profileId, section }: { profileId: string; section: KundaliGochar }) {
  const { t } = useTranslation();
  const natal = useChart(profileId, 1);
  const { tara, chandraBala } = section;
  return (
    <>
      <Grid>
        <View style={styles.gap}>
          <SubHeading>{t('kundali.gochar.taraTitle')}</SubHeading>
          {tara ? (
            <>
              <AppText>{t('kundali.gochar.taraValue', { position: tara.position, name: tara.name })}</AppText>
              <View style={styles.row}>
                <Badge
                  tone={
                    tara.quality === 'favourable'
                      ? 'good'
                      : tara.quality === 'unfavourable'
                        ? 'bad'
                        : 'neutral'
                  }
                >
                  {t(`kundali.gochar.quality.${tara.quality}`)}
                </Badge>
              </View>
              <AppText variant="secondary">
                {t('kundali.gochar.taraFrom', { janma: tara.janmaNakshatra, transit: tara.transitNakshatra })}
              </AppText>
            </>
          ) : (
            <AppText>{t('kundali.gochar.unavailable')}</AppText>
          )}
        </View>
        <View style={styles.gap}>
          <SubHeading>{t('kundali.gochar.chandraTitle')}</SubHeading>
          {chandraBala ? (
            <>
              <AppText>{t('kundali.gochar.chandraValue', { house: chandraBala.houseFromMoon })}</AppText>
              <View style={styles.row}>
                <Badge tone={chandraBala.favourable ? 'good' : 'bad'}>
                  {chandraBala.favourable
                    ? t('kundali.gochar.quality.favourable')
                    : t('kundali.gochar.quality.unfavourable')}
                </Badge>
              </View>
            </>
          ) : (
            <AppText>{t('kundali.gochar.unavailable')}</AppText>
          )}
        </View>
      </Grid>
      <Grid>
        <ChartView response={transitChart(section)} title={t('kundali.gochar.transitChart')} />
        <QueryBody title={t('kundali.gochar.natalChart')} query={natal}>
          {(chart) => <ChartView response={chart} title={t('kundali.gochar.natalChart')} />}
        </QueryBody>
      </Grid>
      <DataTable
        label={t('kundali.gochar.tableLabel')}
        columns={[
          t('kundali.gochar.column.graha'),
          t('kundali.gochar.column.sign'),
          t('kundali.gochar.column.degree'),
          t('kundali.gochar.column.nakshatra'),
          t('kundali.gochar.column.motion'),
          t('kundali.gochar.column.fromLagna'),
          t('kundali.gochar.column.fromMoon'),
          t('kundali.gochar.column.sav'),
          t('kundali.gochar.column.bav'),
        ]}
        rows={section.grahas.map((graha) => ({
          key: graha.graha,
          head: graha.graha,
          cells: [
            graha.sign,
            degreeInSign(graha.longitude),
            t('kundali.gochar.nakshatraPada', { nakshatra: graha.nakshatra, pada: graha.pada }),
            graha.isRetrograde ? t('kundali.gochar.retrograde') : t('kundali.gochar.direct'),
            String(graha.houseFromLagna ?? '—'),
            String(graha.houseFromMoon),
            String(graha.savBindus ?? '—'),
            String(graha.bavBindus ?? '—'),
          ],
        }))}
      />
    </>
  );
}

/** Transit events are dated in UTC, as on web. */
const ZONE = 'UTC';

function TransitsSection({ profileId }: { profileId: string }) {
  const { t, tDynamic } = useTranslation();
  const format = useFormatters();
  const query = useTransits(profileId);
  const event = (type: string, sign: string) =>
    tDynamic(`kundali.transits.event.${type.toLowerCase().split('-').pop() ?? ''}`, { sign }, type);
  return (
    <QuerySection
      tone="transits"
      title={t('kundali.transits.title')}
      intro={(section) =>
        t('kundali.transits.freshness', {
          reference: format.dateTimeWithYear(section.referenceInstant, ZONE),
        })
      }
      query={query}
    >
      {(section) => (
        <>
          <SubHeading>{t('kundali.transits.grahasTitle')}</SubHeading>
          <Graha label={t('kundali.transits.saturn')} graha={section.saturn} />
          <Graha label={t('kundali.transits.jupiter')} graha={section.jupiter} />
          <SubHeading>{t('kundali.transits.sadeSatiTitle')}</SubHeading>
          <SadeSati section={section} />
          <SubHeading>{t('kundali.transits.datedTitle')}</SubHeading>
          {section.datedTransits.length === 0 ? (
            <AppText>{t('kundali.transits.noDated')}</AppText>
          ) : (
            <DataTable
              label={t('kundali.transits.datedTableLabel')}
              columns={[
                t('kundali.transits.column.graha'),
                t('kundali.transits.column.event'),
                t('kundali.transits.column.sign'),
                t('kundali.transits.column.at'),
              ]}
              rows={section.datedTransits.map((item) => ({
                key: `${item.graha}-${item.eventType}-${item.atUtc}`,
                head: item.graha,
                cells: [
                  event(item.eventType, item.sign),
                  item.sign,
                  format.dateTimeWithYear(item.atUtc, ZONE),
                ],
              }))}
            />
          )}
          {section.unsupported.length > 0 && (
            <>
              <SubHeading>{t('kundali.transits.unsupportedTitle')}</SubHeading>
              <Lines
                items={section.unsupported.map((entry) =>
                  t('kundali.transits.unsupportedItem', { path: entry.path, reason: entry.reason }),
                )}
              />
            </>
          )}
        </>
      )}
    </QuerySection>
  );
}

function Graha({ label, graha }: { label: string; graha: KundaliTransitsSection['saturn'] }) {
  const { t } = useTranslation();
  const format = useFormatters();
  if (graha === null) {
    return (
      <>
        <AppText variant="label">{label}</AppText>
        <AppText>{t('kundali.transits.grahaAbsent', { graha: label })}</AppText>
      </>
    );
  }
  const absent = t('kundali.transits.valueAbsent');
  return (
    <>
      <AppText variant="label">{label}</AppText>
      <Facts
        rows={[
          [t('kundali.transits.sign'), graha.sign],
          [
            t('kundali.transits.longitude'),
            graha.longitude === null ? absent : `${graha.longitude.toFixed(2)}°`,
          ],
          [
            t('kundali.transits.motion'),
            graha.isRetrograde === null
              ? absent
              : graha.isRetrograde
                ? t('kundali.transits.retrograde')
                : t('kundali.transits.direct'),
          ],
        ]}
      />
      {graha.windows.length > 0 && (
        <DataTable
          label={t('kundali.transits.windowTableLabel', { graha: label })}
          columns={[
            t('kundali.transits.column.sign'),
            t('kundali.transits.column.from'),
            t('kundali.transits.column.until'),
          ]}
          rows={graha.windows.map((window) => ({
            key: `${window.sign}-${window.startUtc}`,
            head: window.sign,
            cells: [format.date(window.startUtc, ZONE), format.date(window.endUtc, ZONE)],
          }))}
        />
      )}
    </>
  );
}

function SadeSati({ section }: { section: KundaliTransitsSection }) {
  const { t, tDynamic } = useTranslation();
  const format = useFormatters();
  const { sadeSati, unsupported } = section;
  const gap = unsupported.find(
    (entry) => entry.path === 'SadeSati' && entry.reason !== 'no-interval-in-span',
  )?.reason;
  const phaseName = (phase: string) =>
    tDynamic(`kundali.transits.sadeSatiPhase.${phase.toLowerCase()}`, undefined, phase);
  if (gap) return <AppText>{t('kundali.transits.sadeSatiUnavailable', { reason: gap })}</AppText>;
  if (sadeSati === null) return <AppText>{t('kundali.transits.sadeSatiNoneInSpan')}</AppText>;
  if (unsupported.some((entry) => entry.path === 'SadeSati.Active' && entry.reason === 'not-yet-active')) {
    return (
      <AppText>
        {t('kundali.transits.sadeSatiBeginsOn', { date: format.date(sadeSati.startUtc, ZONE) })}
      </AppText>
    );
  }
  if (!sadeSati.active) return <AppText>{t('kundali.transits.sadeSatiNotActive')}</AppText>;
  return (
    <>
      <Facts
        rows={[
          [t('kundali.transits.phase'), phaseName(sadeSati.phase)],
          [t('kundali.transits.moonSign'), sadeSati.moonSign],
          [t('kundali.transits.status'), t('kundali.transits.active')],
          [
            t('kundali.transits.observed'),
            t('kundali.transits.range', {
              from: format.date(sadeSati.startUtc, ZONE),
              to: format.date(sadeSati.endUtc, ZONE),
            }),
          ],
        ]}
      />
      {sadeSati.isPartial && <AppText variant="secondary">{t('kundali.transits.sadeSatiPartial')}</AppText>}
      {sadeSati.phases.length > 0 && (
        <DataTable
          label={t('kundali.transits.phaseTableLabel')}
          columns={[
            t('kundali.transits.column.phase'),
            t('kundali.transits.column.sign'),
            t('kundali.transits.column.from'),
            t('kundali.transits.column.until'),
          ]}
          rows={sadeSati.phases.map((phase) => ({
            key: `${phase.phase}-${phase.startUtc}`,
            head: phaseName(phase.phase),
            cells: [phase.sign, format.date(phase.startUtc, ZONE), format.date(phase.endUtc, ZONE)],
          }))}
        />
      )}
    </>
  );
}

function VarshaphalSection({ profileId }: { profileId: string }) {
  const translator = useTranslation();
  const { t } = translator;
  const query = useVarshaphal(profileId);
  return (
    <QuerySection tone="varshaphal" title={t('kundali.varshaphal.title')} query={query}>
      {(response) => {
        const state = varshaphalState(response);
        if (state.kind !== 'chart') {
          return (
            <AppText>
              {state.kind === 'capability-gap'
                ? t('kundali.varshaphal.capabilityGap', { reason: t(reasonKey(state.reason)) })
                : t('kundali.varshaphal.unavailable')}
            </AppText>
          );
        }
        const { chart } = state;
        return (
          <>
            <AppText>{t('kundali.varshaphal.annualYear', { year: String(chart.annualYear) })}</AppText>
            {chart.annualAscendant !== undefined && (
              <AppText>{t('kundali.varshaphal.ascendant', { value: chart.annualAscendant })}</AppText>
            )}
            <Facts
              rows={chart.values.map((entry): Fact => [
                varshaphalPathLabel(entry.path, t),
                varshaphalValueText(entry.path, entry.value, translator),
              ])}
            />
            {chart.withheld.length > 0 && (
              <Lines
                items={chart.withheld.map((entry) =>
                  t('kundali.varshaphal.withheld.item', {
                    path: varshaphalPathLabel(entry.path, t),
                    reason: t(reasonKey(entry.reason)),
                  }),
                )}
              />
            )}
          </>
        );
      }}
    </QuerySection>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 6 },
  row: { flexDirection: 'row' },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
