# Adi Music Studio CRM

Full-stack studio management CRM for **Adi Music Studio**, cleanly split into independent `backend/` and `frontend/` applications.

## Project Structure

```text
AdiBrass Music Studio/
├── backend/          # Node.js + Express + Mongoose API, scripts, tests & local storage
├── frontend/         # React + TypeScript + Vite + Tailwind CRM web app & branding assets
├── .gitignore
├── package.json      # Convenience workspace runner scripts
└── README.md
```

See [backend/README.md](backend/README.md) and [frontend/README.md](frontend/README.md) for detailed module layouts and configuration notes.

## Quick Start

```bash
# 1. Install dependencies for both apps
npm run install:all

# 2. Configure environments
#    - Copy backend/.env.example -> backend/.env and fill in MONGODB_URI, JWT_SECRET, INITIAL_ADMIN_PASSWORD
#    - Copy frontend/.env.example -> frontend/.env (optional; blank uses Vite /api proxy in dev)

# 3. Seed the single primary Admin account
npm run seed:admin

# 4. Run backend & frontend (in separate terminals)
npm run dev:backend
npm run dev:frontend
```

## Root Scripts

| Command | Description |
| --- | --- |
| `npm run dev:backend` | Starts the Express API with `--watch` on port `5000` |
| `npm run start:backend` | Starts the Express API for production |
| `npm run check:backend` | Runs `node --check` on all backend JS files |
| `npm run test:backend` | Runs backend unit & route-protection tests |
| `npm run seed:admin` | Seeds the single primary Admin account |
| `npm run dev:frontend` | Starts the Vite dev server on port `5173` |
| `npm run typecheck:frontend` | Runs TypeScript check (`tsc --noEmit`) |
| `npm run build:frontend` | Builds the production frontend into `frontend/dist/` |
| `npm run preview:frontend` | Serves `frontend/dist/` locally |
| `npm run install:all` | Installs dependencies in both `frontend/` and `backend/` |

## Security

- Strict **single-Admin** architecture (no staff accounts, public registration, or RBAC).
- All secrets (`MONGODB_URI`, `JWT_SECRET`, Firebase Admin credentials) live strictly in `backend/.env` and are excluded from Git.
- Local backups are stored in `backend/storage/backups/`, strictly outside publicly served frontend directories.
