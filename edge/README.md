# Cloudflare preview

Build with Node 22.23.2, npm ci and npm run build. Run npm run check:edge. With an authenticated Cloudflare account, deploy from this folder with npx wrangler@4.173.1 deploy. Set HOST_PASSWORD separately with npx wrangler@4.173.1 secret put HOST_PASSWORD. Keep this value out of Git. Only use an account with free capacity. Use a distinct Worker name for an independent deployment.

The Worker serves dist/client. Each six-digit code routes to a SQLite-backed GameRoom Durable Object. Room state expires seven days after the last change. Local games and credentials stay separate. The host must create a new room on the published site. Verify /api/health, open a test room and confirm a vote from another browser. Revert to the previous compatible Worker version if verification fails. The first migration creates storage, so retain it across versions. Temporary accounts expire unless the owner claims them.
