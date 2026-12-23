import { createContext, useContext } from 'react';

/**
 * Whether the Kundali sections below fold behind their headings, and whether they start open. Off by default (every
 * section open, no toggle): only the phone layout turns it on, so long pages read as a list of headings there.
 */
export interface SectionDisclosure {
  collapsible: boolean;
  /** Whether a section starts open: all, none, or the sections with these heading ids. */
  defaultOpen: boolean | readonly string[];
}

export const startsOpen = (disclosure: SectionDisclosure, titleId: string): boolean =>
  typeof disclosure.defaultOpen === 'boolean'
    ? disclosure.defaultOpen
    : disclosure.defaultOpen.includes(titleId);

export const SectionDisclosureContext = createContext<SectionDisclosure>({
  collapsible: false,
  defaultOpen: true,
});

export const useSectionDisclosure = () => useContext(SectionDisclosureContext);
