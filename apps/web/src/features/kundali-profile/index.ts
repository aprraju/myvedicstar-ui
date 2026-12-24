/**
 * Which Astro Profile the Kundali is for: the owned-profile list, the URL parameter carrying the choice, the primary
 * profile default and the header chooser. Kept apart from the Kundali feature so the site header can show the chooser
 * without pulling the lazily loaded Kundali page into the main bundle.
 */
export { KundaliHeaderProfile, KundaliPhoneProfile } from './KundaliHeaderProfile';
export { PROFILE_PARAM } from './profileParam';
export { useKundaliProfile } from './useKundaliProfile';
export { primaryProfile } from '@myvedicstar/kundali-model/primary-profile';
