import { afterEach, describe, expect, it, vi } from 'vitest';

import { CoreErrorCode } from '../../../src/core/errors';
import { createHttpClient } from '../../../src/http/client/create-http-client';
import { matchHttpMockDefinition } from '../../../src/http/mock/match-request';
import type { HttpMockRequest } from '../../../src/http/mock/mock-types';
import { installFetchMock, uninstallFetchMock } from '../helpers/mock-fetch';

type HttpMockRequestInput = Pick<HttpMockRequest, 'method' | 'url'> &
  Partial<Omit<HttpMockRequest, 'method' | 'url' | 'pathname' | 'params'>>;

function httpMockRequest(partial: HttpMockRequestInput): HttpMockRequest {
  return {
    headers: new Headers(),
    responseType: 'json',
    ...partial,
    pathname: new URL(partial.url).pathname,
    params: {},
  };
}

describe('HTTP mock when predicate', () => {
  afterEach(() => {
    uninstallFetchMock();
  });

  it('evaluates when after URL match for route, exact, regex, and auto', () => {
    const base = httpMockRequest({
      method: 'GET',
      url: 'https://api.example.com/users/7?tenant=acme',
      headers: new Headers({ 'x-tenant': 'acme' }),
    });

    const modes = ['route', 'exact', 'regex', 'auto'] as const;

    for (const match of modes) {
      const when = vi.fn(() => true);
      const url =
        match === 'route'
          ? '/users/:id'
          : match === 'exact'
            ? '/users/7'
            : match === 'regex'
              ? /^\/users\/\d+$/
              : '/users/:id';

      expect(
        matchHttpMockDefinition(
          {
            method: 'GET',
            url,
            match,
            when,
            response: {},
          },
          base,
        ).matched,
      ).toBe(true);
      expect(when).toHaveBeenCalledOnce();
      when.mockClear();
    }
  });

  it('returns false when when returns false without throwing', () => {
    const request = httpMockRequest({
      method: 'GET',
      url: 'https://api.example.com/users/1',
    });

    expect(
      matchHttpMockDefinition(
        {
          method: 'GET',
          url: '/users/:id',
          match: 'route',
          when: () => false,
          response: {},
        },
        request,
      ).matched,
    ).toBe(false);
  });

  it('reads headers, query, body, and route params in when', () => {
    const when = vi.fn((req: HttpMockRequest) => {
      return (
        req.headers.get('x-tenant') === 'acme' &&
        new URL(req.url).searchParams.get('q') === 'x' &&
        (req.data as { ok: boolean }).ok === true &&
        req.params.id === '9'
      );
    });

    const request = httpMockRequest({
      method: 'POST',
      url: 'https://api.example.com/users/9?q=x',
      headers: new Headers({ 'x-tenant': 'acme' }),
      data: { ok: true },
    });

    expect(
      matchHttpMockDefinition(
        {
          method: 'POST',
          url: '/users/:id',
          match: 'route',
          when,
          response: {},
        },
        request,
      ).matched,
    ).toBe(true);
    expect(when.mock.calls[0]?.[0]?.params).toEqual({ id: '9' });
  });

  it('does not call when when method or URL does not match', () => {
    const when = vi.fn(() => true);
    const request = httpMockRequest({
      method: 'GET',
      url: 'https://api.example.com/other',
    });

    matchHttpMockDefinition(
      {
        method: 'POST',
        url: '/users/:id',
        match: 'route',
        when,
        response: {},
      },
      request,
    );
    expect(when).not.toHaveBeenCalled();

    when.mockClear();

    matchHttpMockDefinition(
      {
        method: 'GET',
        url: '/users/:id',
        match: 'route',
        when,
        response: {},
      },
      request,
    );
    expect(when).not.toHaveBeenCalled();
  });

  it('propagates errors thrown from when', async () => {
    const api = createHttpClient({
      baseURL: 'https://api.example.com',
      mock: { enabled: true },
    });

    api.mock.register({
      method: 'GET',
      url: '/users',
      match: 'exact',
      when: () => {
        throw new Error('predicate failed');
      },
      response: { data: null },
    });

    await expect(api.get('/users')).rejects.toThrow('predicate failed');
  });

  it('skips a handler when when is false and selects the next eligible candidate', async () => {
    const api = createHttpClient({
      baseURL: 'https://api.example.com',
      mock: { enabled: true },
    });

    api.mock.register({
      method: 'GET',
      url: '/users/1',
      match: 'exact',
      when: () => false,
      response: { data: { winner: 'first' } },
    });
    api.mock.register({
      method: 'GET',
      url: '/users/:id',
      match: 'route',
      response: { data: { winner: 'second' } },
    });

    const response = await api.get<{ winner: string }>('/users/1');
    expect(response.data.winner).toBe('second');
  });

  it('applies tenant header predicate in integration', async () => {
    installFetchMock(
      () => new Response(JSON.stringify({ live: true }), { status: 200 }),
    );

    const api = createHttpClient({
      baseURL: 'https://api.example.com',
      mock: { enabled: true },
    });

    api.mock.register({
      method: 'GET',
      url: '/users/:id',
      match: 'route',
      when: (request) => request.headers.get('x-tenant') === 'acme',
      response: (request) => ({
        data: {
          id: request.params.id,
          tenant: request.headers.get('x-tenant'),
        },
      }),
    });

    const response = await api.get<{ id: string; tenant: string }>('/users/5', {
      headers: { 'x-tenant': 'acme' },
    });
    expect(response.data).toEqual({ id: '5', tenant: 'acme' });

    await expect(
      api.get('/users/5', { headers: { 'x-tenant': 'other' } }),
    ).rejects.toMatchObject({
      code: CoreErrorCode.MOCK_NOT_FOUND,
    });
  });
});