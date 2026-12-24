import { karakas } from '@myvedicstar/testing/kundali/details';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { createInMemoryAuthClient } from '../../../shared/auth';
import { TEST_API_BASE_URL } from '../../../test/msw/handlers';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { JaiminiPage } from './JaiminiPage';

const api = (path: string) => `${TEST_API_BASE_URL}/api/v1${path}`;

describe('Jaimini page', () => {
  it('asks for the Jaimini points under the karaka scheme the reader picks in the Karakas section', async () => {
    const jaiminiSchemes: (string | null)[] = [];
    server.use(
      http.get(api('/kundali/:profileId/sections/karakas'), ({ request }) =>
        HttpResponse.json({
          ...karakas,
          scheme: new URL(request.url).searchParams.get('scheme') ?? 'bphs-7',
        }),
      ),
      http.get(api('/kundali/:profileId/sections/jaimini'), ({ request }) => {
        jaiminiSchemes.push(new URL(request.url).searchParams.get('scheme'));
        return HttpResponse.json(null, { status: 404 });
      }),
      http.get(api('/kundali/:profileId/sections/upagrahas'), () => HttpResponse.json(null, { status: 404 })),
    );
    renderWithProviders(<JaiminiPage profileId="00000000-0000-4000-8000-000000000001" />, {
      auth: createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Reader' } }),
    });

    await waitFor(() => expect(jaiminiSchemes).toContain('bphs-7'));
    fireEvent.click(await screen.findByRole('button', { name: /^Scheme/ }));
    fireEvent.click(screen.getByRole('option', { name: /Eight karakas/ }));
    await waitFor(() => expect(jaiminiSchemes).toContain('bphs-8'));
  });
});
