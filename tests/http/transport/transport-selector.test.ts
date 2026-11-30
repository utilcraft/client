import { describe, expect, it, vi } from 'vitest';

import { HttpErrorCode } from '../../../src/http/errors';
import { selectTransport } from '../../../src/http/transport/transport-selector';

describe('selectTransport', () => {
  it('selects Fetch when no progress callbacks are provided', () => {
    expect(selectTransport({})).toBe('fetch');
  });

  it('rejects progress on runtimes without XMLHttpRequest', () => {
    vi.stubGlobal('XMLHttpRequest', undefined);

    try {
      selectTransport({ onUploadProgress: () => undefined });
      expect.fail('expected transport selection to throw');
    } catch (error) {
      expect(error).toMatchObject({
        code: HttpErrorCode.TRANSPORT_UNSUPPORTED,
      });
    }

    vi.unstubAllGlobals();
  });

  it('selects XHR when progress is requested and XMLHttpRequest exists', () => {
    class FakeXHR {}
    vi.stubGlobal('XMLHttpRequest', FakeXHR);

    expect(selectTransport({ onUploadProgress: () => undefined })).toBe('xhr');

    vi.unstubAllGlobals();
  });

  it('rejects explicit Fetch when progress is requested', () => {
    try {
      selectTransport({
        transport: 'fetch',
        onDownloadProgress: () => undefined,
      });
      expect.fail('expected transport selection to throw');
    } catch (error) {
      expect(error).toMatchObject({
        code: HttpErrorCode.TRANSPORT_UNSUPPORTED,
      });
    }
  });
});
