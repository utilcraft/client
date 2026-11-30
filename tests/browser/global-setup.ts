import { startBrowserTestServer } from './test-server';

export default async function globalSetup(): Promise<void> {
  const server = await startBrowserTestServer();
  process.env.UC_BROWSER_TEST_BASE_URL = server.baseUrl;

  globalThis.__ucBrowserTestServer = {
    close: server.close,
  };
}

declare global {
  var __ucBrowserTestServer: { close: () => Promise<void> };
}
