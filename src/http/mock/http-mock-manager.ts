import { createMockRegistry } from '../../core/mocking/mock-registry';
import { CoreErrorCode } from '../../core/errors/error-code';
import { UcClientError } from '../../core/errors/uc-client-error';
import { NetworkError } from '../errors/network-error';
import type { AdapterHttpResponse } from '../transport/adapter-types';

import { sanitizeUrlForHistory } from './history-sanitize';
import { waitWithAbort } from './mock-delay';
import { matchesHttpMockDefinition } from './match-request';
import { mockResponseToAdapter } from './mock-response';
import type {
  HttpMockDefinition,
  HttpMockHistoryEntry,
  HttpMockManager,
  HttpMockOptions,
  HttpMockRequest,
  HttpMockResponse,
  HttpMockResponseResolver,
  HttpMockUnmatchedPolicy,
} from './mock-types';

type StoredHttpMock = {
  definition: HttpMockDefinition;
};

export type HttpMockExecution =
  { kind: 'response'; adapter: AdapterHttpResponse } | { kind: 'network' };

export interface HttpMockExecutor {
  readonly manager: HttpMockManager;
  tryExecute(
    request: HttpMockRequest,
    signal: AbortSignal,
  ): Promise<HttpMockExecution | null>;
  recordPassthrough(request: HttpMockRequest): void;
}

function isResolver<T>(
  value: HttpMockResponse<T> | HttpMockResponseResolver<T>,
): value is HttpMockResponseResolver<T> {
  return typeof value === 'function';
}

function createHistoryId(): string {
  return `hist-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createHttpMockExecutor(
  options: HttpMockOptions = {},
): HttpMockExecutor {
  const onUnmatched: HttpMockUnmatchedPolicy = options.onUnmatched ?? 'error';
  const maxHistory = options.maxHistory ?? 50;
  const initialEnabled = options.enabled ?? false;

  const registry = createMockRegistry<StoredHttpMock>({
    enabled: initialEnabled,
  });

  const historyEntries: HttpMockHistoryEntry[] = [];

  function pushHistory(entry: HttpMockHistoryEntry): void {
    historyEntries.push({
      ...entry,
      url: sanitizeUrlForHistory(entry.url),
    });
    while (historyEntries.length > maxHistory) {
      historyEntries.shift();
    }
  }

  function resolveMockResponse(
    definition: HttpMockDefinition,
    request: HttpMockRequest,
  ): Promise<HttpMockResponse> {
    if (isResolver(definition.response)) {
      return Promise.resolve(definition.response(request));
    }
    return Promise.resolve(definition.response);
  }

  const manager: HttpMockManager = {
    get enabled() {
      return registry.enabled;
    },

    setEnabled(enabled: boolean): void {
      registry.setEnabled(enabled);
    },

    register<T>(definition: HttpMockDefinition<T>, id?: string): string {
      return registry.register({ definition }, id ?? definition.id);
    },

    remove(id: string): boolean {
      return registry.remove(id);
    },

    enable(id: string): boolean {
      return registry.enable(id);
    },

    disable(id: string): boolean {
      return registry.disable(id);
    },

    clear(): void {
      for (const id of registry.listIds()) {
        registry.remove(id);
      }
    },

    reset(): void {
      registry.reset();
      historyEntries.length = 0;
    },

    get size(): number {
      return registry.listIds().length;
    },

    history(): readonly HttpMockHistoryEntry[] {
      return [...historyEntries];
    },

    clearHistory(): void {
      historyEntries.length = 0;
    },
  };

  async function tryExecute(
    request: HttpMockRequest,
    signal: AbortSignal,
  ): Promise<HttpMockExecution | null> {
    if (!registry.enabled) {
      return null;
    }

    const started = Date.now();
    for (const id of registry.listIds()) {
      const registration = registry.getRegistration(id);
      if (!registration || !registration.enabled) {
        continue;
      }

      const stored = registration.handler;
      if (!matchesHttpMockDefinition(stored.definition, request)) {
        continue;
      }

      if (stored.definition.networkError) {
        pushHistory({
          id: createHistoryId(),
          timestamp: started,
          durationMs: Date.now() - started,
          method: request.method,
          url: request.url,
          matched: true,
          handlerId: id,
          outcome: 'mocked',
        });
        return { kind: 'network' };
      }

      const mockResponse = await resolveMockResponse(
        stored.definition,
        request,
      );

      if (mockResponse.delay !== undefined && mockResponse.delay > 0) {
        await waitWithAbort(mockResponse.delay, signal);
      }

      const adapter = mockResponseToAdapter(mockResponse, request.url);

      pushHistory({
        id: createHistoryId(),
        timestamp: started,
        durationMs: Date.now() - started,
        method: request.method,
        url: request.url,
        matched: true,
        handlerId: id,
        status: adapter.status,
        outcome: 'mocked',
      });

      return { kind: 'response', adapter };
    }

    pushHistory({
      id: createHistoryId(),
      timestamp: started,
      durationMs: Date.now() - started,
      method: request.method,
      url: request.url,
      matched: false,
      outcome: onUnmatched === 'passthrough' ? 'passthrough' : 'unmatched',
    });

    if (onUnmatched === 'passthrough') {
      return null;
    }

    throw new UcClientError('No matching HTTP mock handler for request', {
      code: CoreErrorCode.MOCK_NOT_FOUND,
      details: { method: request.method, url: request.url },
    });
  }

  return {
    manager,
    tryExecute,
    recordPassthrough(): void {
      // Reserved for forward-compatible passthrough instrumentation.
    },
  };
}

export function throwMockNetworkError(url: string): never {
  throw new NetworkError('Simulated network request failure', { url });
}
