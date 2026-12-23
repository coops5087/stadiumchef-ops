# Cost a Menu
Integrated from the supplied Cost an Item bundle. The contents of _module/costing.js and _module/prices.js are unchanged. The supplied screen was adapted to use authenticated APIs; quantities and costing calculations remain the original client logic.

## Deployment boundaries
The preview branch uses COSTING_ENV=preview, preview-only COSTING_SESSION_SECRET, COSTING_CHEF_HASH, and COSTING_ADMIN_HASH. The storage namespace is isolated from production. Do not publish or upload real prices to the test version. Production is disabled until COSTING_ENV=production, COSTING_SESSION_SECRET and a new strong COSTING_CHEF_HASH are configured in the production environment. The existing SC admin password and session authorize the production upload page. Credential values must never be committed. Rotate the session secret to invalidate all costing sessions.

## Shared persistence and upload
Stadium Ops has private Vercel Blob storage, not a connected relational database. The costing store uses two private JSON documents (current prices and shared recipe list) with ETag conditional writes so conflicting updates cannot silently overwrite one another. All pricing and recipes are returned only after a server-side session check. Preview and production use different paths. Shared item changes are refreshed automatically on the costing screen, and a saved item is confirmed only on successful persistence.

An administrator uploads the MBS weekly vendor and MOG workbooks together. The files are split into chunks to avoid the serverless request-size limit, staged privately with expiration, validated, parsed with SheetJS and the unchanged prices.js build function, and deleted after processing. Failed imports leave the current price list intact. The maximum allowed workbook size is 16 MB; larger archives require a reviewed increase. Both files must contain valid price rows, and production rejects a combined list with fewer than 100 items or a large unexpected drop in rows. Reopen Cost a Menu after a new pricing upload. No workbooks or actual vendor prices are in source, public assets, or Git.

## Test
Preview sign-in and upload use distinct temporary passwords. Only fictional workbooks should be used for testing. Check anonymous/chef/admin access, MOG precedence, pack conversion, save/read from another independent session, stale-version conflict, and sign-out. No production release until the owner approves.
