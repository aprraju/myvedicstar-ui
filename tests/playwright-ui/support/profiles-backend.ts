import {
  type ReplaceVedicProfileRequest,
  replaceVedicProfileRequestSchema,
  type VedicProfile,
  type VedicProfileRequest,
  vedicProfileRequestSchema,
} from '@myvedicstar/contracts';
import type { Page } from '@playwright/test';

/** A made-up person; no real birth details. */
export const SAVED_PROFILE: VedicProfile = {
  id: '6f1e2a4c-8b7d-4f3e-9a21-5c0d8e7b4a13',
  name: 'Asha Test',
  dateOfBirth: '1990-04-12',
  birthTimeMode: 'Known',
  birthTime: '06:45:00',
  birthTimeFrom: '06:45:00',
  birthTimeTo: '06:45:00',
  timeAccuracyNote: null,
  locationName: 'Hyderabad, India',
  latitude: 17.385,
  longitude: 78.4867,
  timezoneId: 'Asia/Kolkata',
  gender: 'Female',
  occupation: null,
  relationship: 'Self',
  customRelationship: null,
  revision: 0,
};

/**
 * Astro Profiles that remember what is saved, so a journey can create, change and delete them. Requests are checked
 * against the shared contract, and a stale revision is refused as the real service does.
 */
export async function withProfilesBackend(page: Page, initial: VedicProfile[] = []) {
  const profiles = new Map(initial.map((profile) => [profile.id, profile]));
  const created: VedicProfileRequest[] = [];
  const replaced: ReplaceVedicProfileRequest[] = [];
  const deleted: string[] = [];

  await page.route('**/api/v1/vedic-profiles**', async (route) => {
    const request = route.request();
    const id = /\/vedic-profiles\/([0-9a-f-]+)$/.exec(new URL(request.url()).pathname)?.[1];
    if (!id) {
      if (request.method() !== 'POST') return route.fulfill({ json: [...profiles.values()] });
      const body = vedicProfileRequestSchema.strict().parse(request.postDataJSON());
      created.push(body);
      const number = String(created.length).padStart(12, '0');
      const profile = { ...body, id: `00000000-0000-4000-8000-${number}`, revision: 0 };
      profiles.set(profile.id, profile);
      return route.fulfill({ status: 201, json: profile });
    }

    const current = profiles.get(id);
    if (!current) return route.fulfill({ status: 404, json: { title: 'Not found', status: 404 } });
    if (request.method() === 'DELETE') {
      deleted.push(id);
      profiles.delete(id);
      return route.fulfill({ status: 204 });
    }
    if (request.method() === 'PUT') {
      const { revision, ...body } = replaceVedicProfileRequestSchema.strict().parse(request.postDataJSON());
      replaced.push({ ...body, revision });
      if (revision !== current.revision)
        return route.fulfill({ status: 409, json: { title: 'Conflict', status: 409 } });
      const profile = { ...body, id, revision: revision + 1 };
      profiles.set(id, profile);
      return route.fulfill({ json: profile });
    }
    return route.fulfill({ json: current });
  });

  return {
    created,
    replaced,
    deleted,
    /** The same profile is saved from another device. */
    changeElsewhere(id: string, change: Partial<VedicProfile>) {
      const current = profiles.get(id);
      if (current) profiles.set(id, { ...current, ...change, revision: current.revision + 1 });
    },
  };
}
