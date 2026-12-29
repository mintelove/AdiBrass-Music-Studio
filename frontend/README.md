# Adi Music Studio CRM — Frontend

React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, and Recharts web application for **Adi Music Studio CRM**.

## Directory Layout

```text
frontend/
├── public/
│   ├── assets/       # Official transparent Adi Music Studio logos & login backdrop
│   └── manifest.json
├── src/
│   ├── assets/       # Bundled frontend assets
│   ├── components/   # Reusable UI, navigation, splash screen, modals & logo components
│   ├── contexts/     # Auth & Preferences (EN/AM + Ethiopian/Gregorian calendar + theme)
│   ├── hooks/        # Custom React hooks
│   ├── layouts/      # Protected dashboard shell
│   ├── locales/      # English & Amharic dictionaries
│   ├── pages/        # Lazy-loaded CRM pages
│   ├── services/     # API client & typed service modules
│   ├── types/        # TypeScript domain types
│   ├── utils/        # Calendar conversion, money formatting, timezone & nav config
│   ├── App.tsx       # Route definitions & auth guards
│   ├── index.css     # Tailwind layers, glassmorphism tokens & print styles
│   └── main.tsx      # React entrypoint
├── .env.example      # Frontend-safe env template (VITE_API_BASE_URL only)
├── index.html
├── tailwind.config.js
├── tsconfig.json
├── vite.config.ts
└── package.json
```

## Setup & Commands

```bash
npm install
cp .env.example .env   # Optional: leave VITE_API_BASE_URL empty in dev to use Vite proxy
npm run dev            # Vite dev server (http://localhost:5173, proxies /api -> :5000)
npm run typecheck      # TypeScript validation (tsc --noEmit)
npm run build          # Type-check + production bundle into frontend/dist/
npm run preview        # Preview the production build locally
```

## Environment Variables

- `VITE_API_BASE_URL` — leave blank in local development so Vite proxies `/api` to `http://localhost:5000`. Set to the deployed backend origin in production.
- Never place MongoDB URIs, JWT secrets, or Firebase private keys in frontend `.env` files.
