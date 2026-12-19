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

Create the first account interactively with `php artisan portfolio:admin owner@example.org "Portfolio Administrator" portfolio-admin`. The public routes work immediately. Add verified identity, records, testimonials and media through the dashboard before announcing the website. The `--demo` import and `portfolio:samples` are reserved for local or test databases. Use a clean production database or remove the `[QA]` records from any database you promote.

Back up the MySQL database, evidence, and uploaded media together. Verify HTTPS, the `/up` health endpoint, login and logout, protected evidence downloads, publishing a verified record, contact delivery to the inbox, and CV credential revocation on the deployed server.

### Contact form reCAPTCHA

Create Google reCAPTCHA v2 checkbox keys for the production domain and set `RECAPTCHA_SITE_KEY` and `RECAPTCHA_SECRET_KEY` in the Laravel environment. Keep the secret on the server. Refresh the Laravel configuration cache after setting the keys. Contact submissions in production require both keys. Outside production, adding either setting enables the requirement, so configure both keys if testing the widget locally.
