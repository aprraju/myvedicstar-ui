import type { KarakaScheme, SignChart } from '@myvedicstar/contracts';
import { dms } from '@myvedicstar/kundali-model/kp-format';
import { useState } from 'react';

import { AppText } from '../../../shared/components';
import { useTranslation } from '../../../shared/i18n';
import { ChartView } from '../ChartView';
import { DataTable, QuerySection, SubHeading } from '../kit';
import { useJaimini, useUpagrahas } from '../queries';
import { KarakasSection } from './DetailsViews';

export function JaiminiView({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const [scheme, setScheme] = useState<KarakaScheme>('bphs-7');
  const jaimini = useJaimini(profileId, scheme);
  const upagrahas = useUpagrahas(profileId);
  return (
    <>
      <KarakasSection profileId={profileId} scheme={scheme} onSchemeChange={setScheme} />
      <QuerySection
        tone="jaimini"
        title={t('kundali.jaimini.title')}
        intro={t('kundali.jaimini.intro')}
        query={jaimini}
        state={(section) => section}
      >
        {(section) => {
          const atmakaraka =
            section.atmakaraka ?? section.karakas?.find((row) => row.karaka === 'atmakaraka');
          return (
            <>
              <AppText>
                {t('kundali.jaimini.conventions', {
                  atmakaraka: atmakaraka ? t(`kundali.kp.lord.${atmakaraka.planet}`) : '',
                  karakamsa: section.karakamsaSign ?? '',
                })}
              </AppText>
              <SignChartView chart={section.karakamsaChart} title={t('kundali.jaimini.karakamsaChart')} />
              <SignChartView chart={section.swamsaChart} title={t('kundali.jaimini.swamsaChart')} />
              <SubHeading>{t('kundali.jaimini.padasTitle')}</SubHeading>
              <DataTable
                label={t('kundali.jaimini.padasTitle')}
                columns={[
                  t('kundali.jaimini.pada'),
                  t('kundali.jaimini.house'),
                  t('kundali.jaimini.sign'),
                  t('kundali.jaimini.lord'),
                ]}
                rows={(section.arudhaPadas ?? []).map((row) => ({
                  key: row.pada,
                  head: row.pada === 'A12' ? t('kundali.jaimini.upapada', { pada: row.pada }) : row.pada,
                  cells: [String(row.house), row.sign, t(`kundali.kp.lord.${row.lord}`)],
                }))}
              />
              <SignChartView chart={section.arudhaChart} title={t('kundali.jaimini.arudhaChart')} />
            </>
          );
        }}
      </QuerySection>
      <QuerySection
        tone="jaimini"
        title={t('kundali.upagrahas.title')}
        intro={t('kundali.upagrahas.intro')}
        query={upagrahas}
        state={(section) => section}
      >
        {(section) => (
          <>
            {section.timeBasedReason && <AppText>{t('kundali.upagrahas.timeWithheld')}</AppText>}
            <SubHeading>{t('kundali.upagrahas.tableTitle')}</SubHeading>
            <DataTable
              label={t('kundali.upagrahas.tableTitle')}
              columns={[
                t('kundali.upagrahas.name'),
                t('kundali.upagrahas.basis'),
                t('kundali.kp.longitude'),
                t('kundali.kp.sign'),
                t('kundali.upagrahas.degree'),
                t('kundali.kp.nakshatra'),
              ]}
              rows={(section.upagrahas ?? []).map((row) => ({
                key: row.name,
                head: t(`kundali.upagrahas.point.${row.name}`),
                cells: [
                  t(`kundali.upagrahas.basisName.${row.basis}`),
                  dms(row.longitude),
                  row.sign,
                  dms(row.degree),
                  t('kundali.upagrahas.nakshatraPada', { nakshatra: row.nakshatra, pada: row.pada }),
                ],
              }))}
            />
            <SignChartView chart={section.chart} title={t('kundali.upagrahas.chartTitle')} />
          </>
        )}
      </QuerySection>
    </>
  );
}

function SignChartView({ chart, title }: { chart: SignChart | null | undefined; title: string }) {
  if (!chart) return null;
  return (
    <ChartView
      title={title}
      response={{
        divisional: 'D1',
        method: 'sign-chart',
        houses: chart.houses,
        precision: { status: 'computed' },
        ascendantSign: chart.ascendantSign,
      }}
    />
  );
}
