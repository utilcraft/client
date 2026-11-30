import { describe, expect, it, vi } from 'vitest';

import {
  invokeProgressHandler,
  toHttpProgressEvent,
} from '../../../src/http/transport/progress-utils';

describe('progress utils', () => {
  it('computes percentage only when length is computable', () => {
    const event = toHttpProgressEvent({
      lengthComputable: true,
      loaded: 25,
      total: 100,
    } as ProgressEvent);

    expect(event).toEqual({
      loaded: 25,
      total: 100,
      percentage: 25,
      lengthComputable: true,
    });
  });

  it('does not fabricate percentage when total is unknown', () => {
    const event = toHttpProgressEvent({
      lengthComputable: false,
      loaded: 25,
      total: 0,
    } as ProgressEvent);

    expect(event.percentage).toBeUndefined();
    expect(event.total).toBeUndefined();
  });

  it('ignores callback exceptions', () => {
    const handler = vi.fn(() => {
      throw new Error('ui failed');
    });

    expect(() =>
      invokeProgressHandler(handler, {
        lengthComputable: false,
        loaded: 1,
        total: 0,
      } as ProgressEvent),
    ).not.toThrow();
  });
});
