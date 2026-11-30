# Card-free Cloudflare Pages publication
Cloudflare Pages Free serves the entire public phone, the snapshot JSON, and all
published media as static files. There is no R2 bucket or Pages Function/Worker.
The existing Next.js backend on Vercel owns authentication, private data,
contact processing and administrative mutations; Neon remains the source of truth.

## Build
- npm run build:cloudflare builds a clean, secret-free shell. CI retains this
  shell for one day, not personal content.
- npm run snapshot:pages adds sanitized public data, media bytes, the share
  preview, crawlable routes, sitemap, robots and llms.txt to cloudflare-dist.
  It requires DATABASE_URL in a trusted local environment OR CF_SOURCE_ORIGIN
  (an accessible public Vercel API). No database credentials are required by Pages.
- npm run build:pages performs both steps. Cloudflare Pages build output is
  cloudflare-dist. CF_ADMIN_ORIGIN is compiled into the shell. The snapshot is
  fetched from the same origin and no ordinary browser requests touch Vercel.
  Messaging is the only ordinary user operation that requires the backend.

## Set up
Use a dedicated free Git-integrated Pages project, build branch
cloudflare-public-snapshot until reviewed, build command npm run build:pages,
output cloudflare-dist, Node 24. Set CF_SOURCE_ORIGIN and CF_ADMIN_ORIGIN to the
backend origin. If Vercel is unavailable, generate a snapshot locally with the
existing database and upload the built assets with Wrangler. Do not commit
snapshots or media to Git. If choosing direct upload only, use a CI dispatcher
instead of a Pages deploy hook; direct upload projects cannot use Git integration.

## Automatic publication
Apply V22 before enabling PUBLIC_SNAPSHOT_ENABLED. Set PAGES_DEPLOY_HOOK on
Vercel to the Git-integrated project hook, and PAGES_PUBLIC_ORIGIN to its stable
public URL. V22 triggers transactionally mark public source changes. The owner
API queues one build per five minutes, with pending state until the active static
snapshot has the matching source revision. Admin Public delivery can retry;
the existing maintenance cron also retries. Never equate queued with published.
The build verifies source revision before completion and refuses partial bundles.
Multiple updates may be coalesced; 500 monthly builds are included.

## Privacy and cutover
Every Pages deployment has a historical URL. Use a dedicated project; delete
old deployments after each successful release with scripts/cleanup-pages-deployments.mjs
and an account-scoped Pages Edit token, retained only in the trusted deploy
pipeline. Do not enable automated publication until cleanup is connected and
tested. No old deployment should be retained for rollback if content was revoked.
Deletion cannot revoke copies already downloaded by a visitor.
Confirm the active deployment before deleting any older ones. Do not delete
unrelated projects. Test old deployment URLs and cache behavior before DNS change.
Initial preview must have the current snapshot, media, deep links and SEO verified.

Before custom domain cutover, confirm api.bchbenjamin.in is free, configure it
on Vercel, register the exact Google/LinkedIn OAuth callback, set FRONTEND_URL
to the backend and PUBLIC_FRONTEND_ORIGIN to the canonical public origin,
and test actual sign-in, TOTP and contact. Keep the old domain on Vercel until
public and private smoke tests pass. No card, R2 or paid plan is necessary.
