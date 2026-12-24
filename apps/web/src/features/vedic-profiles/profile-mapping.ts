/** Astro Profile form rules and wire mapping, shared with the mobile app through the domain models. */
export {
  accountDisplayName,
  birthTimeBody,
  birthTimeFromProfile,
  DEFAULT_GENDER,
  EMPTY_DRAFT,
  GENDER_LABEL_KEYS,
  GENDER_VALUES,
  type GenderValue,
  isDraftComplete,
  type ProfileDraft,
  RELATIONSHIP_VALUES,
  type RelationshipValue,
  toDraft,
  toReplaceRequest,
  toRequest,
} from '@myvedicstar/domain-models';
