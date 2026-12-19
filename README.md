# Academic Portfolio & Digital CV

Laravel 13, Inertia, React and MySQL power the public portfolio and the protected editorial workspace. Public pages use published records. Workspace users can submit academic entries, and administrators handle reviews, public profile settings, CV credentials, testimonials, contact messages and accounts.

## Local setup

Use PHP 8.3+ with PDO MySQL, Composer, and Node 22.12+ or a compatible newer version.

```powershell
composer install
Copy-Item .env.example .env
php artisan key:generate
npm ci
npm run build
```

For a new installation, configure the database connection in `.env`, then run:

```powershell
php artisan migrate
php artisan portfolio:initialize
php artisan portfolio:admin owner@example.org "Portfolio Administrator" portfolio-admin
.\start.ps1
```

The administrator command prompts for a password and its confirmation. Sign in with the username or email. Open http://127.0.0.1:8015 and sign in at http://127.0.0.1:8015/login. For a local sandbox with illustrative content, point the app at a separate database and run `php artisan portfolio:initialize --demo`.

## Manage portfolio content

Use **News** in the sidebar to manage news and events. Select **Academic Modules** for the other academic records. Open a module to view its submissions and published records, create a draft, or edit its public page title and description. Add supporting evidence before submitting a draft in modules other than News. An Administrator can approve the pending review to publish it.

Use **Media Library** for public photos and videos. Select an uploaded file in the portrait or news form. The evidence upload on a submission uses private storage.

To add labeled preview records on a local database that already has an Administrator, run `php artisan portfolio:samples portfolio-admin` with the account's actual username. The command populates sample public records, credential-protected CV examples, submissions, and the inbox. Existing profile data and accounts retain their values.

## Configure workspace roles

Open **Dashboard → Role Management** as an Administrator. Create a role or edit the default Staff permissions. Select workspace pages, academic modules and permitted actions. Then assign the role under **User Management → Edit account**.

For a News reviewer, enable **Pending Verification**, **News**, and **Approve and publish submissions**. Grant rejection or cancellation separately. Cancelling a pending submission returns it to its owner's drafts and records the action in the review history. The Administrator role retains full access, and each role can reach Overview.

## Verification

```powershell
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
php -d extension=pdo_sqlite vendor/bin/pest
php vendor/bin/pint --test
npx playwright install chromium
npm run test:e2e
```

The Feature tests use SQLite in memory. Playwright starts its own local server on port 8017 with a separate SQLite file and test users. On Windows, set `PLAYWRIGHT_BROWSERS_PATH` to a writable directory if the user-profile cache is unavailable. Use ordinary `php vendor/bin/pest` if PDO SQLite is already enabled.

See [deployment](docs/deployment.md) for production configuration, [architecture](docs/architecture.md) for the data flow, and [verification history](docs/implementation-progress.md) for release checks.
