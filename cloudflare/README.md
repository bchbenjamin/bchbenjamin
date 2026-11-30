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
The dedicated direct-upload Pages project bchbenjamin-portfolio was provisioned
without R2 or a payment card. Its initial public release is at
https://bchbenjamin-portfolio.pages.dev. Git-integrated deploy hooks are not
supported by direct-upload projects.

## Automatic publication
After review, merge the branch to main and apply V22. Configure the GitHub
Actions variables CF_SOURCE_ORIGIN, CF_ADMIN_ORIGIN, CLOUDFLARE_ACCOUNT_ID.
Configure the account-scoped Cloudflare Pages Edit token as the GitHub Actions
secret CLOUDFLARE_PAGES_TOKEN. Store the same random callback secret in GitHub
Actions and Vercel as PAGES_PUBLISH_CALLBACK_SECRET. On Vercel set
PAGES_PUBLIC_ORIGIN to the stable Pages URL and a repository-restricted
fine-grained GitHub token with Actions write as PAGES_GITHUB_DISPATCH_TOKEN.
Only enable PUBLIC_SNAPSHOT_ENABLED after verifying these settings.
The owner API dispatches the workflow; it builds, checks the current revision,
deploys, removes old deployments, and acknowledges completion via an
authenticated callback. A failed step never acknowledges publication.
The existing maintenance cron and manual retry can dispatch pending changes.
Do not store private data or database credentials in GitHub Actions artifacts.
Vercel currently returns 402; use a trusted local export for initial/manual
deployment until the API is restored.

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
