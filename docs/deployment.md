# Deploy the academic portfolio

## Environment

- Provision a supported MySQL release such as MySQL 8.4 LTS. Configure a dedicated application account restricted to this schema and use separate credentials for migrations when possible. The development LAN host uses MySQL 5.7.30 and the supplied local credentials. Set `DB_SSL_CA` to the trusted CA file for a networked production database configured for TLS.
- Set `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL` to the canonical HTTPS URL, and `SESSION_SECURE_COOKIE=true`. Generate the app key once for a new environment and keep it in the deployment secret store. Preserve it across releases.
- Point Apache or Nginx at the Laravel `public` directory. Grant the web process write access to `storage` and `bootstrap/cache`. The evidence disk defaults to `storage/app/private`. Keep it outside the document root. Choose a persistent path with `PORTFOLIO_EVIDENCE_ROOT` if deployments replace releases.
- Allow upload requests larger than 20 MB including multipart overhead in PHP and the web server. Set `upload_max_filesize=20M` and a larger `post_max_size`. Evidence files are limited to 10 MB. Evidence is served only through its authenticated download route.
- Contact form submissions are stored in the database and appear under Messages in the dashboard. Submission requires no SMTP configuration.
- Upload authorized public images and videos in Dashboard → Media Library. Select the resulting path in the profile or news form. Files already deployed under `public/images` and `public/videos` can also be selected by relative path. Use the private evidence workflow for sensitive files.

## Release

Build the frontend with `npm ci` and `npm run build`, and include `public/build` in the release artifact. Install production PHP dependencies with `composer install --no-dev --prefer-dist --optimize-autoloader`. From a new release, run:

```sh
php artisan migrate --force
php artisan portfolio:initialize
php artisan optimize
```

Create the first account interactively with `php artisan portfolio:admin owner@example.org "Portfolio Administrator" portfolio-admin`. The public routes work immediately. Add verified identity, records, testimonials and media through the dashboard before announcing the website. Use the staging seeder for demonstration data outside production. Use a clean production database or remove the `[QA]` records from any database you promote.

Back up the MySQL database, evidence, and uploaded media together. Verify HTTPS, the `/up` health endpoint, login and logout, protected evidence downloads, publishing a verified record, contact delivery to the inbox, and CV credential revocation on the deployed server.

## Restore encrypted repository snapshot

Pull the release and run the following commands.

```sh
php artisan portfolio:snapshot-unlock
APP_ENV=staging php artisan db:seed --class=PortfolioSnapshotSeeder --force
```

Enter the base64 snapshot key at the hidden prompt. Retrieve it separately from the source computer's ignored `storage/app/portfolio-snapshot.key` file. The repository contains only the encrypted archive. Run the seeder after applying migrations to a fresh target database. The inline environment applies only to the seed command.

To publish a refreshed archive, export the current snapshot with `php artisan portfolio:snapshot`, run `php artisan portfolio:snapshot-lock` with the same key, and commit only the encrypted archive.

## Restore current portfolio data to staging

Export the source application's data and attachments with `php artisan portfolio:snapshot`. Transfer `storage/app/portfolio-snapshot.json` privately to the same relative path in the staging release. The ignored artifact contains private records, password hashes, CV credential digests, and file contents. Keep it outside the web root.

Set `APP_ENV=staging`, point the release at a fresh staging database, and run:

```sh
php artisan migrate --seed --seeder=PortfolioSnapshotSeeder --force
```

The snapshot copies all application rows with their identifiers and restores media and supporting evidence to the configured private disk. Login sessions, cache, remember-me tokens, and migration history are recreated by the target application as needed. A repeat of the same snapshot leaves the imported database untouched. An import into a database containing other application records is rejected to avoid overwriting work or attaching files to conflicting IDs.

## Staging demo data

Set `APP_ENV=staging` and point the release at the staging database. Deploy the bundled images under `public/images` and keep the local storage disk writable. To apply the schema and seed the demo workspace, run:

```sh
php artisan migrate --seed --force
```

Run `php artisan db:seed --force` to reseed an existing staging schema. The seeder adds the academic fixtures, full News articles, sample media, editorial submissions, testimonials, inbox messages, demo accounts, and restricted CV codes. It preserves existing account passwords and edited article bodies and backfills missing bodies on known demo articles. Newly created demo passwords and CV codes are printed once. Run the command from a private terminal. The seeder is available in local, staging, and testing environments.

Attach an MP4 or WebM to a News draft through Media Library to show the video player on the public detail page after publishing.

### Contact form reCAPTCHA

Create Google reCAPTCHA v2 checkbox keys for the production domain and set `RECAPTCHA_SITE_KEY` and `RECAPTCHA_SECRET_KEY` in the Laravel environment. Keep the secret on the server. Refresh the Laravel configuration cache after setting the keys. Contact submissions in production require both keys. Outside production, adding either setting enables the requirement, so configure both keys if testing the widget locally.
