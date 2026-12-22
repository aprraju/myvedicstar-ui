import type { KundaliOverview } from '@myvedicstar/contracts';

import { AstroDetails } from './AstroDetails';
import { BirthDetails } from './BirthDetails';
import { ConventionsLine } from './ConventionsLine';

/**
 * KUN-03/04 overview as a section of the Kundali page. OverviewPage is the standalone form with its own h1 and
 * breadcrumb; inside the Kundali page the page already owns the h1, so this renders the same two sections and the
 * conventions line without repeating them.
 */
export function OverviewSection({ overview }: { overview: KundaliOverview }) {
  return (
    <>
      <BirthDetails details={overview.birthDetails} />
      <AstroDetails overview={overview} />
      <ConventionsLine conventions={overview.conventions} />
    </>
  );
}
