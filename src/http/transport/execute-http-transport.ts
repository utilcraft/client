import type { HttpAdapter } from './adapter-types';
import type { SelectedTransport } from './transport-selector';
import { fetchHttpAdapter } from './fetch-adapter';
import { xhrHttpAdapter } from './xhr-adapter';

export function getBuiltInAdapter(transport: SelectedTransport): HttpAdapter {
  return transport === 'xhr' ? xhrHttpAdapter : fetchHttpAdapter;
}
