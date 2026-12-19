import { defineConfig } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const directory = mkdtempSync(join(tmpdir(), 'portfolio-browser-'));
const database = join(directory, 'test.sqlite');
writeFileSync(database, '');
process.env.PORTFOLIO_BROWSER_PASSWORD ??= randomBytes(24).toString('hex');

const baseURL = 'http://127.0.0.1:8017';
export default defineConfig({
  testDir: 'tests/Browser',
  workers: 1,
  use: {
    baseURL,
    viewport: { width: 1440, height: 1000 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command:
      'php -d extension=pdo_sqlite tests/Browser/bootstrap.php && cd public && php -d extension=pdo_sqlite -S 127.0.0.1:8017 ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php',
    url: baseURL + '/up',
    env: {
      APP_ENV: 'testing',
      APP_KEY: 'base64:' + randomBytes(32).toString('base64'),
      APP_URL: baseURL,
      SESSION_DRIVER: 'database',
      SESSION_SECURE_COOKIE: 'false',
      CACHE_STORE: 'database',
      DB_CONNECTION: 'sqlite',
      DB_DATABASE: database,
      PORTFOLIO_EVIDENCE_ROOT: join(directory, 'evidence'),
      LOG_CHANNEL: 'stderr',
    },
  },
  reporter: [['list'], ['html', { open: 'never' }]],
});
