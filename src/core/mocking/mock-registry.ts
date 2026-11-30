import { CoreErrorCode } from '../errors/error-code';
import { UtilCraftError } from '../errors/utilcraft-error';

import type { MockRegistryOptions } from './mock-options';
import type { MockRegistration, MockRegistry } from './mock-types';

let nextMockId = 0;

function createId(provided?: string): string {
  if (provided) {
    return provided;
  }
  nextMockId += 1;
  return `mock-${nextMockId}`;
}

export function createMockRegistry<THandler>(
  options: MockRegistryOptions = {},
): MockRegistry<THandler> {
  const { allowDuplicateIds = false, enabled: initialEnabled = true } = options;
  const registrations = new Map<string, MockRegistration<THandler>>();
  let globallyEnabled = initialEnabled;

  return {
    get enabled() {
      return globallyEnabled;
    },

    setEnabled(enabled: boolean): void {
      globallyEnabled = enabled;
    },

    register(handler: THandler, id?: string): string {
      const registrationId = createId(id);
      const duplicate = registrations.has(registrationId);

      if (duplicate && !allowDuplicateIds) {
        throw new UtilCraftError('Mock registration id already exists', {
          code: CoreErrorCode.MOCK_DUPLICATE,
          details: { id: registrationId },
        });
      }

      registrations.set(registrationId, {
        id: registrationId,
        handler,
        enabled: true,
      });

      return registrationId;
    },

    remove(id: string): boolean {
      return registrations.delete(id);
    },

    get(id: string): THandler | undefined {
      const registration = registrations.get(id);
      if (!registration || !globallyEnabled || !registration.enabled) {
        return undefined;
      }
      return registration.handler;
    },

    getRegistration(id: string): MockRegistration<THandler> | undefined {
      const registration = registrations.get(id);
      return registration ? { ...registration } : undefined;
    },

    enable(id: string): boolean {
      const registration = registrations.get(id);
      if (!registration) {
        return false;
      }
      registration.enabled = true;
      return true;
    },

    disable(id: string): boolean {
      const registration = registrations.get(id);
      if (!registration) {
        return false;
      }
      registration.enabled = false;
      return true;
    },

    listIds(): string[] {
      return [...registrations.keys()];
    },

    reset(): void {
      registrations.clear();
      globallyEnabled = initialEnabled;
    },
  };
}
