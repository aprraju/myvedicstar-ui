import type { KarakaScheme, KundaliAvakhada, KundaliBasicDetails } from '@myvedicstar/contracts';
import { karakaSchemeValues } from '@myvedicstar/contracts';
import { conventionLabel } from '@myvedicstar/kundali-model/convention-labels';
import {
  detailsReason,
  dms,
  grahaName,
  hms,
  signedMinutes,
  utcOffset,
  vocabulary,
} from '@myvedicstar/kundali-model/details-text';
import { View } from 'react-native';

import { AppText, ChoiceChips } from '../../../shared/components';
import { useTranslation } from '../../../shared/i18n';
import { useTheme } from '../../../shared/theme';
import { useFormatters } from '../../../shared/useFormatters';
import { DataTable, type Fact, Facts, Lines, QuerySection, SubHeading } from '../kit';
import { useAvakhada, useAvasthas, useBasicDetails, useFriendship, useKarakas } from '../queries';

export function BasicView({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const basic = useBasicDetails(profileId);
  const avakhada = useAvakhada(profileId);
  return (
    <>
      <QuerySection
        tone="details"
        title={t('kundali.details.basic.title')}
        intro={t('kundali.details.basic.intro')}
        query={basic}
      >
        {(section) => <BasicDetails section={section} />}
      </QuerySection>
      <QuerySection
        tone="avakhada"
        title={t('kundali.details.avakhada.title')}
        intro={t('kundali.details.avakhada.intro')}
        query={avakhada}
      >
        {(section) => <Avakhada section={section} />}
      </QuerySection>
    </>
  );
}

function BasicDetails({ section }: { section: KundaliBasicDetails }) {
  const translator = useTranslation();
  const { t } = translator;
  const format = useFormatters();
  const { birth, panchang, astronomy } = section;
  const zone = birth.timezoneId;
  const withheld = (path: string) =>
    detailsReason(
      translator,
      section.unsupported.find((entry) => entry.path === path)?.reason ?? 'engine-unavailable',
    );
  const clock = (instant: string | null) => (instant === null ? null : format.clock(instant, zone));
  return (
    <>
      <SubHeading>{t('kundali.details.basic.birthTitle')}</SubHeading>
      <Facts
        rows={[
          [t('kundali.details.basic.date'), birth.date],
          [t('kundali.details.basic.time'), birth.time],
          [t('kundali.details.basic.weekday'), birth.civilWeekday],
          [t('kundali.details.basic.place'), birth.place],
          [t('kundali.details.basic.latitude'), dms(birth.latitude)],
          [t('kundali.details.basic.longitude'), dms(birth.longitude)],
          [t('kundali.details.basic.timezone'), zone],
          [
            t('kundali.details.basic.zoneOffset'),
            birth.zoneOffsetMinutes === null ? null : utcOffset(birth.zoneOffsetMinutes),
          ],
          [
            t('kundali.details.basic.lmtCorrection'),
            birth.localMeanTimeCorrectionMinutes === null
              ? null
              : signedMinutes(birth.localMeanTimeCorrectionMinutes),
          ],
          [
            t('kundali.details.basic.lmt'),
            birth.localMeanTime === null ? null : birth.localMeanTime.replace('T', ' ').slice(0, 19),
          ],
          [
            t('kundali.details.basic.utc'),
            birth.utc === null ? null : `${format.date(birth.utc, 'UTC')}, ${format.clock(birth.utc, 'UTC')}`,
          ],
        ]}
      />
      <SubHeading>{t('kundali.details.basic.panchangTitle')}</SubHeading>
      {panchang === null ? (
        <AppText>{withheld('Panchang')}</AppText>
      ) : (
        <>
          <Facts
            rows={[
              [t('kundali.details.basic.tithi'), panchang.tithi],
              [t('kundali.details.basic.paksha'), panchang.paksha],
              [t('kundali.details.basic.yoga'), panchang.yoga],
              [t('kundali.details.basic.karana'), panchang.karana],
              [t('kundali.details.basic.vara'), panchang.vara],
              [t('kundali.details.basic.sunrise'), clock(panchang.sunrise)],
              [t('kundali.details.basic.sunset'), clock(panchang.sunset)],
              [
                t('kundali.details.basic.dayDuration'),
                panchang.dayDurationMinutes === null
                  ? null
                  : t('kundali.details.basic.hoursMinutes', {
                      hours: Math.floor(panchang.dayDurationMinutes / 60),
                      minutes: Math.round(panchang.dayDurationMinutes % 60),
                    }),
              ],
              [
                t('kundali.details.basic.ishtkaal'),
                panchang.ishtkaalGhati === null || panchang.ishtkaalPala === null
                  ? null
                  : t('kundali.details.basic.ghatiPala', {
                      ghati: panchang.ishtkaalGhati,
                      pala: panchang.ishtkaalPala,
                    }),
              ],
            ]}
          />
          {section.unsupported.some((entry) => entry.path === 'Panchang.Sunrise') && (
            <AppText variant="secondary">{detailsReason(translator, 'no-sunrise')}</AppText>
          )}
        </>
      )}
      <SubHeading>{t('kundali.details.basic.astronomyTitle')}</SubHeading>
      {astronomy === null ? (
        <AppText>{withheld('Astronomy')}</AppText>
      ) : (
        <Facts
          rows={[
            [
              t('kundali.details.basic.ayanamsa'),
              `${conventionLabel(translator, 'ayanamsa', astronomy.ayanamsa)} ${dms(astronomy.ayanamsaDegrees)}`,
            ],
            [t('kundali.details.basic.julianDay'), astronomy.julianDayUt.toFixed(5)],
            [t('kundali.details.basic.obliquity'), dms(astronomy.trueObliquityDegrees)],
            [t('kundali.details.basic.siderealTime'), hms(astronomy.localSiderealTimeDegrees)],
          ]}
        />
      )}
    </>
  );
}

function Avakhada({ section }: { section: KundaliAvakhada }) {
  const translator = useTranslation();
  const { t } = translator;
  const table = section.avakhada;
  const others = section.unsupported.filter((entry) => entry.path !== 'Avakhada');
  if (table === null) {
    const reason = section.unsupported.find((entry) => entry.path === 'Avakhada')?.reason;
    return <AppText>{detailsReason(translator, reason ?? 'engine-unavailable')}</AppText>;
  }
  const favourable = table.favourablePoints;
  const ghatak = table.ghatak;
  const rows: Fact[] = [
    [t('kundali.details.avakhada.varna'), table.varna],
    [t('kundali.details.avakhada.vashya'), table.vashya],
    [t('kundali.details.avakhada.yoni'), table.yoni],
    [t('kundali.details.avakhada.gana'), table.gana],
    [t('kundali.details.avakhada.nadi'), table.nadi],
    [t('kundali.details.avakhada.tatva'), table.tatva],
    [t('kundali.details.avakhada.moonSign'), table.moonSign],
    [t('kundali.details.avakhada.moonSignLord'), table.moonSignLord],
    [
      t('kundali.details.avakhada.nakshatra'),
      t('kundali.details.avakhada.pada', { nakshatra: table.nakshatra, pada: table.nakshatraPada }),
    ],
    [t('kundali.details.avakhada.nakshatraLord'), table.nakshatraLord],
    [t('kundali.details.avakhada.lagna'), table.lagna],
    [t('kundali.details.avakhada.lagnaLord'), table.lagnaLord],
    [t('kundali.details.avakhada.sunSidereal'), table.sunSignSidereal],
    [t('kundali.details.avakhada.sunTropical'), table.sunSignTropical],
    [t('kundali.details.avakhada.paya'), table.paya?.value],
    [t('kundali.details.avakhada.payaByNakshatra'), table.payaByNakshatra.value],
    [t('kundali.details.avakhada.yunja'), table.yunja.value],
    [
      t('kundali.details.avakhada.namakshar'),
      t('kundali.details.avakhada.syllable', {
        syllable: table.namakshar.syllable,
        devanagari: table.namakshar.devanagari,
      }),
    ],
  ];
  return (
    <>
      <Facts rows={rows} />
      {favourable && (
        <>
          <SubHeading>{t('kundali.details.avakhada.favourable.title')}</SubHeading>
          <Facts
            rows={[
              [t('kundali.details.avakhada.favourable.weekday'), favourable.weekday],
              [t('kundali.details.avakhada.favourable.number'), String(favourable.number)],
              [t('kundali.details.avakhada.favourable.colour'), favourable.colour],
              [t('kundali.details.avakhada.favourable.gem'), favourable.gem],
              [t('kundali.details.avakhada.favourable.direction'), favourable.direction],
              [t('kundali.details.avakhada.favourable.deity'), favourable.deity],
            ]}
          />
        </>
      )}
      {ghatak && (
        <>
          <SubHeading>{t('kundali.details.avakhada.ghatak.title')}</SubHeading>
          <Facts
            rows={[
              [t('kundali.details.avakhada.ghatak.month'), ghatak.month],
              [
                t('kundali.details.avakhada.ghatak.tithi'),
                t('kundali.details.avakhada.ghatak.tithiValue', {
                  group: ghatak.tithiGroup,
                  tithis: ghatak.tithis.join(', '),
                }),
              ],
              [t('kundali.details.avakhada.ghatak.weekday'), ghatak.weekday],
              [t('kundali.details.avakhada.ghatak.nakshatra'), ghatak.nakshatra],
              [t('kundali.details.avakhada.ghatak.yoga'), ghatak.yoga],
              [t('kundali.details.avakhada.ghatak.karana'), ghatak.karana],
              [t('kundali.details.avakhada.ghatak.prahar'), String(ghatak.prahar)],
              [t('kundali.details.avakhada.ghatak.moonSignMale'), ghatak.moonSignMale],
              [t('kundali.details.avakhada.ghatak.moonSignFemale'), ghatak.moonSignFemale],
              [t('kundali.details.avakhada.ghatak.lagnaSameSex'), ghatak.lagnaSameSex],
              [t('kundali.details.avakhada.ghatak.lagnaOppositeSex'), ghatak.lagnaOppositeSex],
            ]}
          />
        </>
      )}
      {others.length > 0 && (
        <>
          <SubHeading>{t('kundali.details.avakhada.withheldTitle')}</SubHeading>
          <Lines
            items={others.map(
              (entry) =>
                `${vocabulary(translator, 'avakhada.attribute', entry.path)}: ${detailsReason(translator, entry.reason)}`,
            )}
          />
        </>
      )}
    </>
  );
}

export function FriendshipSection({ profileId }: { profileId: string }) {
  const translator = useTranslation();
  const { t } = translator;
  const theme = useTheme();
  const query = useFriendship(profileId);
  const colors: Record<string, string> = {
    'great-friend': theme.colors.favorable,
    friend: theme.colors.favorable,
    enemy: theme.colors.caution,
    'great-enemy': theme.colors.caution,
  };
  return (
    <QuerySection
      tone="friendship"
      title={t('kundali.details.friendship.title')}
      intro={t('kundali.details.friendship.intro')}
      query={query}
    >
      {(section) => (
        <>
          {(['natural', 'temporal', 'compound'] as const).map((kind) => {
            const title = t(`kundali.details.friendship.${kind}`);
            const value = (row: string, column: string) =>
              section.relations.find((entry) => entry.graha === row && entry.towards === column)?.[kind];
            return (
              <View key={kind} style={{ gap: 8 }}>
                <SubHeading>{title}</SubHeading>
                <DataTable
                  label={title}
                  columns={['', ...section.grahas.map((graha) => grahaName(translator, graha))]}
                  rows={section.grahas.map((row) => ({
                    key: row,
                    head: grahaName(translator, row),
                    cells: section.grahas.map((column) => {
                      if (row === column) return '—';
                      const relation = value(row, column);
                      return relation
                        ? vocabulary(translator, 'friendship.relation', relation)
                        : t('kundali.details.notAvailable');
                    }),
                    colors: section.grahas.map((column) => colors[value(row, column) ?? '']),
                  }))}
                />
              </View>
            );
          })}
          {section.unsupported.length > 0 && (
            <Lines
              items={section.unsupported.map(
                (entry) => `${entry.path}: ${detailsReason(translator, entry.reason)}`,
              )}
            />
          )}
        </>
      )}
    </QuerySection>
  );
}

export function AvasthasSection({ profileId }: { profileId: string }) {
  const translator = useTranslation();
  const { t } = translator;
  const query = useAvasthas(profileId);
  const state = (code: string) => vocabulary(translator, 'avasthas.state', code);
  const title = t('kundali.details.avasthas.title');
  return (
    <QuerySection tone="avasthas" title={title} intro={t('kundali.details.avasthas.intro')} query={query}>
      {(section) => (
        <>
          <DataTable
            label={title}
            columns={[
              t('kundali.details.avasthas.planet'),
              t('kundali.details.avasthas.baladi'),
              t('kundali.details.avasthas.jagradadi'),
              t('kundali.details.avasthas.deeptadi'),
            ]}
            rows={section.grahas.map((graha) => ({
              key: graha.graha,
              head: grahaName(translator, graha.graha),
              cells: [
                state(graha.baladi),
                state(graha.jagradadi),
                [graha.deeptadi, ...graha.deeptadiOverlays].map(state).join(', '),
              ],
            }))}
          />
          {section.unsupported.length > 0 && (
            <Lines
              items={section.unsupported.map(
                (entry) => `${grahaName(translator, entry.path)}: ${detailsReason(translator, entry.reason)}`,
              )}
            />
          )}
        </>
      )}
    </QuerySection>
  );
}

export function KarakasSection({
  profileId,
  scheme,
  onSchemeChange,
}: {
  profileId: string;
  scheme: KarakaScheme;
  onSchemeChange: (scheme: KarakaScheme) => void;
}) {
  const translator = useTranslation();
  const { t } = translator;
  const query = useKarakas(profileId, scheme);
  return (
    <QuerySection
      tone="jaimini"
      title={t('kundali.details.karakas.title')}
      intro={t('kundali.details.karakas.intro')}
      query={query}
    >
      {(section) => (
        <>
          <ChoiceChips
            label={t('kundali.details.karakas.scheme')}
            value={scheme}
            options={karakaSchemeValues.map((value) => ({
              value,
              label: vocabulary(translator, 'karakas.schemeOption', value),
            }))}
            onChange={onSchemeChange}
          />
          <SubHeading>{t('kundali.details.karakas.chara')}</SubHeading>
          {section.chara.length === 0 ? (
            <AppText>
              {detailsReason(
                translator,
                section.unsupported.find((entry) => entry.path === 'Chara')?.reason ?? 'engine-unavailable',
              )}
            </AppText>
          ) : (
            <Facts
              rows={section.chara.map((karaka): Fact => [
                vocabulary(translator, 'karakas.role', karaka.role),
                grahaName(translator, karaka.graha) +
                  (karaka.tiedWithPrevious ? ` (${t('kundali.details.karakas.tied')})` : ''),
              ])}
            />
          )}
          <SubHeading>{t('kundali.details.karakas.sthira')}</SubHeading>
          <Facts
            rows={section.sthira.map((karaka): Fact => [
              grahaName(translator, karaka.graha),
              [vocabulary(translator, 'karakas.signification', karaka.signifies), karaka.note]
                .filter(Boolean)
                .join('. '),
            ])}
          />
        </>
      )}
    </QuerySection>
  );
}
