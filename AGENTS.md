# Academic Portfolio

Maintain a Laravel 13, Inertia 3 and React academic portfolio with strict TypeScript, a public CV and a staff editorial workspace. Public UI copy is English. Illustrative academic fixtures are available for local development and testing.

## Ownership and invariants

- AcademicContentRepository is the read boundary. Laravel selects explicit page datasets and applies public visibility before serialization. Production data comes from the database.
- Laravel owns authentication, authorization, submission transitions, evidence downloads and CV credential checks. React local state manages UI interactions. Keep private workspaces out of public navigation.
- Preserve stable public slugs, separate drafts from published entries and protect evidence outside the public document root.
- Features own domain UI. Shared components and CSS own reusable semantics and design tokens. Use the existing framework and dependencies where possible.
- Preserve light appearance, accessible controls, keyboard focus, reduced motion, responsiveness and the printable CV.

## Checks

Run npm typecheck, lint, format:check, test, build and test:e2e. Run PHP Feature tests and Pint with PHP 8.3+ and PDO SQLite for testing. Record checks and verified limitations in docs/implementation-progress.md.
