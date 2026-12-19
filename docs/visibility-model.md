# Content and CV visibility

Only published records with public visibility are returned to the public directory, homepage, statistics and public CV. A valid Extended credential allows public and extended CV records. A valid Private credential allows all three CV visibility levels. The workspace administrator can enable or disable each credential-protected view.

A supplied access code is checked in Laravel, and a successful check stores the credential identifier in the current session. Each restricted CV request checks the identifier, mode, expiration and revocation against the database. Public requests do not receive restricted props. Protected CV and workspace routes use private, no-store response directives.

Staff can view their own submissions and download their own supporting documents. Administrators can review submissions and their evidence. Evidence files are kept in private storage and are never included in public record projections.
