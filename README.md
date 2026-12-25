# pinillalist

A grocery list and recipe app for one household, built around the Saturday weekly order. It runs on a home server. The spec is [`docs/spec/v1.md`](docs/spec/v1.md), and domain terms are in [`GLOSSARY.md`](GLOSSARY.md).

## Set it up with Claude

Install [Claude Code](https://claude.com/claude-code), open it in an empty folder, and paste this prompt. On Windows, run Claude Code inside WSL.

```text
Set up pinillalist from https://github.com/Pinilla/pinillalist on this computer for me.
Read its README first. Ask me when a step needs a choice, and ask before you
install system software, change the firewall or use sudo.

1. Check that git and Node 24 or later are installed. If not, help me install them. Clone the repo.
2. Run `npm install`, `npm test` and `npm run build`. Stop and tell me if one fails.
3. Have me run `npm run set-password` myself, so the household password stays out of this chat. Then start the app with `npm start`.
4. Check that http://127.0.0.1:3100 answers, and have me open it. Set PORT if something else uses 3100.
5. Ask how I want to open it, and set up only that:
   - Only on this computer. This already works.
   - From other devices on my home network. Set HOST=0.0.0.0, allow the port in the firewall for the local network only, and give me the address to open.
   - From anywhere. Keep HOST=127.0.0.1 and put a reverse proxy with HTTPS in front, on a domain I own. deploy/ has an example systemd unit and nginx block. Replace the example.com names, the certificate paths and the path to Node.
6. Ask if it should start when the computer starts, and set that up if I say yes.
7. Finish by telling me the address, how to stop, start and update it, and what to back up.

Things to know:
- Leave NODE_ENV unset unless I open the app over HTTPS. With NODE_ENV=production, browsers drop the login cookie on a plain http address.
- The stock check walks through places in the house. After the first login, have me set mine under Catalog, Edit locations, in the order I'd walk them.
- Cart links work with walmart.com and amazon.com only. The rest of the app works without them.
- Skip the AnyList import unless I say I have an AnyList export.
- What to back up: the `data` folder, or wherever PINILLALIST_DATA points.
```

## Layout

| Path | Contents |
|---|---|
| `src/shared/` | Logic the server and the phone both use: merging ingredients, reading product links, building cart links, the weekly order state |
| `src/server/` | Hono server: login, JSON API under `/api`, photos, and the built UI |
| `src/server/db/schema.ts` | Drizzle schema. Migrations are in `drizzle/` |
| `src/web/` | React app built with Vite |
| `scripts/` | Migrate, set the password, back up the database, and the one-time AnyList import |
| `tests/api/` | API tests, each on its own throwaway SQLite file |
| `tests/e2e/` | Playwright walks through the wizard on a seeded database. They read the cart links and never open a store |
| `deploy/` | Example systemd unit, nginx block and deploy script for a Linux server |

## Development

Needs Node 24.

```sh
npm install
npm run set-password          # stores the household password in data/pinillalist.db
npm run dev                   # API on :3100, Vite on :5173 with /api proxied
```

Data lives in `data/` unless `PINILLALIST_DATA` points elsewhere.

```sh
npm run typecheck
npm test                      # Vitest: shared logic, AnyList parsing, API
npm run test:e2e              # Playwright in headless Chromium
```

`npm install` also turns on a pre-commit hook, `.githooks/pre-commit`. It runs `npm run format`, stages the fixes in files you staged in full, and stops the commit if `npm run check-format` still fails.

After changing `src/server/db/schema.ts`, run `npm run db:generate` and commit the new file in `drizzle/`.

## AnyList import

The import runs once, on an empty database, from the export in `~/anylist-export/`:

```sh
PINILLALIST_DATA=/var/lib/pinillalist npm run import-anylist -- ~/anylist-export
```

It brings over recipes, collections, photos and the Weekly Essentials list. It skips Quick Things, Store and the empty My Grocery List. Near-duplicate groceries such as "Onions" and "Yellow onion" show up under Catalog, Possible duplicates, for the household to merge or keep apart.

## Deploying on a Linux server

`deploy/` has an example systemd unit, nginx block and deploy script for a Linux server. They expect Node in `/opt/node`, the app in `/opt/pinillalist` and a system user named `pinillalist`.

```sh
deploy/deploy.sh
```

The script pulls `main` into `/opt/pinillalist`, runs the tests, builds, backs up the database to `/var/lib/pinillalist/backups/`, applies migrations and restarts `pinillalist.service`. The first install also needs the `pinillalist` system user, the unit file and the nginx block from `deploy/`.
