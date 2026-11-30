import { describe, expect, it } from 'vitest';

import { parseResponse } from '../../../src/http/response/parse-response';
import { HttpErrorCode } from '../../../src/http/errors';
import { toAdapterHttpResponse } from '../../../src/http/transport/fetch-adapter';

describe('parseResponse', () => {
  it('parses JSON responses by default', async () => {
    const response = new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });

    const parsed = await parseResponse<{ ok: boolean }>(
      toAdapterHttpResponse(response, 'https://example.com'),
      'json',
      'https://example.com',
    );

    expect(parsed.data).toEqual({ ok: true });
    expect(parsed.status).toBe(200);
  });

  it('returns null data for 204 responses', async () => {
    const response = new Response(null, { status: 204 });
    const parsed = await parseResponse(
      toAdapterHttpResponse(response, 'https://example.com'),
      'json',
      'https://example.com',
    );
    expect(parsed.data).toBeNull();
  });

  it('throws on invalid JSON when responseType is json', async () => {
    const response = new Response('not-json', { status: 200 });

    await expect(
      parseResponse(
        toAdapterHttpResponse(response, 'https://example.com'),
        'json',
        'https://example.com',
      ),
    ).rejects.toMatchObject({ code: HttpErrorCode.PARSE_ERROR });
  });

  it('returns native Response when responseType is response', async () => {
    const response = new Response('ok', { status: 200 });
    const parsed = await parseResponse<Response>(
      toAdapterHttpResponse(response, 'https://example.com'),
      'response',
      'https://example.com',
    );
    expect(parsed.data).toBe(response);
  });
});
