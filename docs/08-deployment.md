# 08 — Deployment & Operations

Spidey Tracker ships as **one container**: the Express API, the Socket.IO gateway and the built React client are served from the same origin. MongoDB runs separately (a managed cluster such as Atlas, or the `mongo` service in `docker-compose.yml`).

---

## 1. Production Configuration

All configuration comes from environment variables, validated at startup (`server/src/shared/config/config.ts`). In `NODE_ENV=production` the process **refuses to start** when:

- `MONGODB_URI` is missing, or
- `JWT_ACCESS_SECRET` is shorter than 32 characters or still a placeholder value.

| Variable                | Required   | Default                                    | Notes                                                                                                                                                 |
| ----------------------- | ---------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`              | yes        | `development` (`production` in the image)  |                                                                                                                                                       |
| `PORT`                  | no         | `5000`                                     |                                                                                                                                                       |
| `MONGODB_URI`           | yes (prod) | `mongodb://127.0.0.1:27017/spidey_tracker` | Never commit it; never logged.                                                                                                                        |
| `JWT_ACCESS_SECRET`     | yes        | —                                          | 32+ random characters, e.g. `openssl rand -hex 32`. Rotating it signs everyone out.                                                                   |
| `JWT_ACCESS_EXPIRES_IN` | no         | `15m`                                      | Access-token lifetime. Sessions last 7 days of inactivity through the refresh cookie, so keep this short.                                             |
| `CORS_ORIGIN`           | no         | `http://localhost:5173`                    | The public URL of the app. Same-origin deployments set it to their own URL.                                                                           |
| `TRUST_PROXY`           | no         | `0`                                        | Reverse-proxy hops in front of the app. Set `1` behind one load balancer so rate limiting sees real client IPs. Never higher than the real hop count. |
| `CLIENT_DIST_DIR`       | no         | unset (`/app/client/dist` in the image)    | When set, the server serves the built client and falls back to `index.html` for client routes.                                                        |
| `UPLOADS_DIR`           | no         | `uploads` (`/app/uploads` in the image)    | Incident photos. Relative paths resolve from the working directory. Keep it on persistent storage and back it up with the database.                   |

---

## 2. Run with Docker Compose (app + MongoDB)

```bash
# Root .env is gitignored and read by Compose for every command (up, exec, logs, down)
echo "JWT_ACCESS_SECRET=$(openssl rand -hex 32)" >> .env
docker compose up --build -d
docker compose ps            # app becomes "healthy" once MongoDB is reachable
open http://localhost:5000
```

Data lives in two volumes: `mongo-data` (database) and `uploads` (incident photos). `docker compose down` keeps them; `docker compose down -v` deletes them.

## 3. Run the Image Against an External Database

```bash
docker build -t spidey-tracker .
docker run -d -p 5000:5000 \
  -e MONGODB_URI="mongodb+srv://…" \
  -e JWT_ACCESS_SECRET="…" \
  -e CORS_ORIGIN="https://tracker.example.com" \
  -e TRUST_PROXY=1 \
  -v spidey-uploads:/app/uploads \
  spidey-tracker
```

Without the volume, photos are lost whenever the container is replaced.

Pass secrets through your platform's secret store rather than shell history.

The image is a two-stage build on `node:22-alpine`: the runtime stage holds only the server's production dependencies plus the compiled `server/dist` and `client/dist`, and runs as the unprivileged `node` user. Running from a checkout instead needs Node.js 20.19 or later (required by Mongoose 9).

## 4. Create the First Admin

Registration always creates `citizen` accounts. Register through the UI, then promote the account once from a shell that can reach the database:

```bash
# Compose
docker compose exec app node server/dist/scripts/promote-admin.js admin@example.com
# Local checkout
npm run admin:promote --workspace=server -- admin@example.com
```

Further role changes are made by that admin in the **Users** console.

---

## 5. Health Checks

| Endpoint            | Meaning                                               | Use for                         |
| ------------------- | ----------------------------------------------------- | ------------------------------- |
| `GET /health`       | Process is up (always `200` while it serves requests) | Liveness probe                  |
| `GET /health/ready` | `200` when MongoDB is connected, `503` otherwise      | Readiness probe / load balancer |

The image's `HEALTHCHECK` calls `/health/ready`. If MongoDB is unreachable at startup the server keeps running and retries the connection every 5 seconds, reporting `503` until it succeeds.

## 6. Reverse Proxy Notes

- Forward WebSocket upgrades on `/socket.io/` (e.g. nginx `proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade";`).
- Terminate TLS at the proxy and set `TRUST_PROXY` to the number of proxies.
- Allow request bodies of at least 5 MB: photo uploads go up to 5 MB, and nginx rejects anything over 1 MB by default (`client_max_body_size 6m;`).
- **Serve over HTTPS.** In production the session cookie (`spidey_refresh`) is `Secure`: browsers only keep it over HTTPS (and on `http://localhost`, which is why the compose stack works). On plain HTTP users would be signed out on every reload.
- Keep the client and API on one site (the image serves both from one origin). The session cookie is `SameSite=Strict`, so a client hosted on another site never receives it.
- Socket.IO uses in-memory rooms: run **one** app instance, or add the Socket.IO Redis adapter before scaling out horizontally.

## 7. Caching

Files under `/assets/` are content-hashed by Vite and served with `Cache-Control: public, max-age=31536000, immutable`; `index.html` is served with `no-cache` so new releases are picked up immediately.

---

## 8. Continuous Integration

`.github/workflows/ci.yml` runs on every push to `main` and on pull requests:

1. **quality-gates**: `npm ci`, `npm run type-check`, `npm run lint`, `npm run format:check`, `npm test` (server integration tests on an in-memory MongoDB, client unit tests), `npm run build`
2. **e2e** (after quality-gates): `npm run test:e2e`, the Playwright suite in headless Chromium against the production build. When it fails, the report and traces are uploaded as the `playwright-report` artifact.
3. **docker-build** (after quality-gates): `docker build` of the production image

The MongoDB binary used by the tests is cached between runs.

## 9. Releases

`.github/workflows/release.yml` runs when a `v*` tag is pushed. It builds the production image, pushes it to GitHub Container Registry as `ghcr.io/<owner>/<repo>:<tag>` and `:latest`, and creates a GitHub release with generated notes.

```bash
git tag v6.2.0
git push origin v6.2.0
docker pull ghcr.io/<owner>/<repo>:v6.2.0
```

A new GHCR package is private: make it public in the package settings, or `docker login ghcr.io` before pulling.

## 10. Operational Checklist

- [ ] `JWT_ACCESS_SECRET` generated randomly and stored in a secret manager
- [ ] `MONGODB_URI` user has access to the application database only
- [ ] `CORS_ORIGIN` set to the public URL
- [ ] Served over HTTPS (the session cookie is `Secure` in production)
- [ ] `TRUST_PROXY` matches the proxy chain
- [ ] Readiness probe points at `/health/ready`
- [ ] First admin promoted; bootstrap account password is strong
- [ ] MongoDB backups enabled
- [ ] `UPLOADS_DIR` on a persistent volume, backed up with the database (photo files and their database records belong together)
- [ ] Proxy accepts 5 MB request bodies (photo uploads)
