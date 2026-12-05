# Standalone Portfolio Backend — staging

Node/Fastify + native SQLite, compiled by npm run build:backend. The existing Next/PostgreSQL implementation is retained for rollback and feature parity work. This is a staging candidate, not a production replacement.

- Public snapshot: GET /data/portfolio.json (only published site data).
- Admin: /admin, /login, /oauth/callback; OIDC authorization code + PKCE, exact issuer/audience/nonce and owner subject checks. Cookie sessions expire after one hour. Bearer MCP uses private introspection and exact portfolio resource audience.
- SQLite: separate website draft, published document, private résumé evidence and PDF history. Optimistic draft revisions prevent stale overwrites. Publishing is explicit. Public static media must be shipped under public/media; generated PDFs are never copied there.
- Private evidence and PDFs are protected by portfolio:resume. Owner UI has a separate private evidence editor. The MCP tools can read and edit drafts, generate general/JD-ranked PDFs and retrieve private PDFs.
- Local build: npm run typecheck; npm test; npm run build:backend.
- Local smoke: set PORTFOLIO_SQLITE_PATH to a dedicated staging database and run npm run start:backend. Without OAuth configuration, login and private routes fail closed.
- Static frontend: npm run build:cloudflare; PORTFOLIO_SQLITE_PATH=/path/to/staging.db npm run snapshot:sqlite. For CI use CF_SOURCE_ORIGIN with the public snapshot endpoint instead of copying the private database. Publish static output only after checking content and media references.
- Deployment templates under deployment/ assume a dedicated portfolio account and loopback port 8780. The GCP Node executable path and resource limits must be verified. Install runtime dependencies from a locked build; never deploy development caches or source credentials.
- Central Coneale issuer currently accepts only the existing /pi/mcp/mcp resource and has no portfolio scopes or client registration. Before production, add a separate portfolio audience, registered exact callback URI and resource-specific scope policy, dedicated introspection credentials, and test owner TOTP, consent, revoke and callback. Do not repurpose the existing MCP token or expose introspection publicly.
- Remaining parity gates: preserve existing verified contact inbox and SMTP flow, analytics, LinkedIn publishing, media management and CDN publication acknowledgements; wire the Pages workflow to the new export; test visual editing and actual browser playback; verify production OIDC and GCP resource consumption. Keep the existing application and databases until those gates pass.
