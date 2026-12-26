import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;

// Chromium needs system libraries and fonts. Install them with
// `npx playwright install --with-deps chromium`. Where root is not available,
// a local runtime in .pw-runtime/ (git-ignored) is picked up automatically.
const runtimeDir = resolve('.pw-runtime');
const libDir = resolve(runtimeDir, 'usr/lib/x86_64-linux-gnu');
const fontConfig = resolve(runtimeDir, 'etc/fonts/fonts.conf');
const launchEnv = Object.fromEntries(
  Object.entries(process.env).filter(([, value]) => typeof value === 'string'),
);
if (existsSync(libDir)) {
  launchEnv.LD_LIBRARY_PATH = [libDir, launchEnv.LD_LIBRARY_PATH].filter(Boolean).join(':');
}
if (existsSync(fontConfig)) launchEnv.FONTCONFIG_FILE = fontConfig;

export default defineConfig({
  testDir: './tests/smoke',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: BASE_URL,
    storageState: resolve('tests/smoke/storage-state.json'),
    trace: 'retain-on-failure',
    launchOptions: { env: launchEnv },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } },
    },
  ],
  webServer: {
    command: 'node server.mjs',
    url: BASE_URL,
    env: { PORT: String(PORT), HOST: '127.0.0.1' },
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
