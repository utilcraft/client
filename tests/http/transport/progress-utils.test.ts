import { describe, expect, it, vi } from 'vitest';

import {
  createProgressMetricsState,
  invokeProgressHandler,
  toHttpProgressEvent,
} from '../../../src/http/transport/progress-utils';

describe('progress utils', () => {
  it('computes percentage and percent only when length is computable and total > 0', () => {
    const metrics = createProgressMetricsState(0);
    vi.spyOn(performance, 'now').mockReturnValue(1000);

    const event = toHttpProgressEvent(
      {
        lengthComputable: true,
        loaded: 25,
        total: 100,
      } as ProgressEvent,
      metrics,
    );

    expect(event).toMatchObject({
      loaded: 25,
      total: 100,
      percentage: 25,
      percent: 25,
      lengthComputable: true,
      speed: 25,
      elapsed: 1,
      estimatedRemaining: 3,
    });
  });

  it('does not fabricate percentage or ETA when total is unknown', () => {
    const metrics = createProgressMetricsState(500);
    vi.spyOn(performance, 'now').mockReturnValue(1500);

    const event = toHttpProgressEvent(
      {
        lengthComputable: false,
        loaded: 25,
        total: 0,
      } as ProgressEvent,
      metrics,
    );

    expect(event.percentage).toBeUndefined();
    expect(event.percent).toBeUndefined();
    expect(event.total).toBeUndefined();
    expect(event.estimatedRemaining).toBeUndefined();
    expect(event.speed).toBe(25);
    expect(event.elapsed).toBe(1);
  });

  it('handles zero-byte transfers without dividing by zero', () => {
    const metrics = createProgressMetricsState(100);
    vi.spyOn(performance, 'now').mockReturnValue(100);

    const event = toHttpProgressEvent(
      {
        lengthComputable: true,
        loaded: 0,
        total: 0,
      } as ProgressEvent,
      metrics,
    );

    expect(event.loaded).toBe(0);
    expect(event.total).toBe(0);
    expect(event.percentage).toBeUndefined();
    expect(event.speed).toBe(0);
    expect(event.elapsed).toBe(0);
    expect(event.estimatedRemaining).toBeUndefined();
  });

  it('sets ETA to zero when the transfer has finished', () => {
    const metrics = createProgressMetricsState(0);
    vi.spyOn(performance, 'now').mockReturnValue(2000);

    const event = toHttpProgressEvent(
      {
        lengthComputable: true,
        loaded: 100,
        total: 100,
      } as ProgressEvent,
      metrics,
    );

    expect(event.percentage).toBe(100);
    expect(event.estimatedRemaining).toBe(0);
    expect(event.speed).toBe(50);
  });

  it('omits ETA when speed is zero', () => {
    const now = performance.now();
    const metrics = createProgressMetricsState(now);
    vi.spyOn(performance, 'now').mockReturnValue(now);

    const event = toHttpProgressEvent(
      {
        lengthComputable: true,
        loaded: 0,
        total: 100,
      } as ProgressEvent,
      metrics,
    );

    expect(event.speed).toBe(0);
    expect(event.estimatedRemaining).toBeUndefined();
  });

  it('ignores callback exceptions', () => {
    const handler = vi.fn(() => {
      throw new Error('ui failed');
    });
    const metrics = createProgressMetricsState();

    expect(() =>
      invokeProgressHandler(
        handler,
        {
          lengthComputable: false,
          loaded: 1,
          total: 0,
        } as ProgressEvent,
        metrics,
      ),
    ).not.toThrow();
  });
});