import { vi } from 'vitest';

type XhrListener = (() => void) | null;

export class MockXMLHttpRequest {
  static readonly instances: MockXMLHttpRequest[] = [];

  open = vi.fn();
  send = vi.fn();
  setRequestHeader = vi.fn();
  abort = vi.fn(() => {
    queueMicrotask(() => this.onabort?.());
  });

  status = 200;
  statusText = 'OK';
  responseText = '';
  response: string | ArrayBuffer | Blob = '';
  responseURL = '';
  responseType: XMLHttpRequestResponseType = '';
  withCredentials = false;

  upload = {
    onprogress: null as ((event: ProgressEvent) => void) | null,
    onload: null as ((event: ProgressEvent) => void) | null,
  };

  onprogress: ((event: ProgressEvent) => void) | null = null;
  onload: XhrListener = null;
  onerror: XhrListener = null;
  onabort: XhrListener = null;

  constructor() {
    MockXMLHttpRequest.instances.push(this);
    this.send.mockImplementation(() => {
      queueMicrotask(() => this.onload?.());
    });
  }

  getAllResponseHeaders(): string {
    return 'content-type: application/json\r\n';
  }

  static latest(): MockXMLHttpRequest {
    const instance = MockXMLHttpRequest.instances.at(-1);
    if (!instance) {
      throw new Error('No MockXMLHttpRequest instance was created.');
    }
    return instance;
  }

  static reset(): void {
    MockXMLHttpRequest.instances.length = 0;
  }
}

let xhrInstalled = false;

export function installXhrMock(): void {
  if (xhrInstalled) {
    return;
  }
  MockXMLHttpRequest.reset();
  vi.stubGlobal('XMLHttpRequest', MockXMLHttpRequest);
  xhrInstalled = true;
}

export function uninstallXhrMock(): void {
  if (!xhrInstalled) {
    return;
  }
  vi.unstubAllGlobals();
  MockXMLHttpRequest.reset();
  xhrInstalled = false;
}
