import { ApiError } from '@myvedicstar/api-client';
import { describe, expect, it } from 'vitest';

import { hasBlockingError } from './query-error';

const failed = (kind: ApiError['kind'], data?: unknown) => ({
  isError: true,
  error: new ApiError({ kind }),
  data,
});

describe('hasBlockingError', () => {
  it('blocks when there is nothing else to show', () => {
    expect(hasBlockingError(failed('network'))).toBe(true);
    expect(hasBlockingError({ isError: false, error: null, data: undefined })).toBe(false);
  });

  it('keeps a loaded result when only the refresh failed', () => {
    expect(hasBlockingError(failed('network', {}))).toBe(false);
    expect(hasBlockingError(failed('server', {}))).toBe(false);
  });

  it('replaces a loaded result after a definite answer', () => {
    expect(hasBlockingError(failed('notFound', {}))).toBe(true);
    expect(hasBlockingError(failed('authorization', {}))).toBe(true);
  });
});
