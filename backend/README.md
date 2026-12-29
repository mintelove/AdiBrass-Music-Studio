# Adi Music Studio CRM — Backend

Node.js, Express, and Mongoose REST API for the **Adi Music Studio CRM** (single-Admin architecture, MongoDB Atlas, `Africa/Addis_Ababa` timezone).

## Directory Layout

```text
backend/
├── src/
│   ├── config/       # Environment loading & MongoDB Atlas connection
│   ├── controllers/  # REST route handlers
│   ├── middleware/   # Auth, Zod validation, rate limiting & error handling
│   ├── models/       # Mongoose schemas & indexes
│   ├── routes/       # Express route definitions
│   ├── services/     # Auth, audit, backup/restore, Firebase FCM, reminders, security policy
│   ├── utils/        # Phone normalization, integer-santim money math, IDs, seeders
│   ├── app.js        # Express app factory
│   └── server.js     # Process entrypoint & graceful shutdown
├── scripts/          # Syntax checker & CLI seed runner
├── tests/            # Automated unit & API route-protection tests
├── storage/          # Local backup storage (gitignored, outside frontend public dir)
├── .env.example      # Placeholder environment variable template
└── package.json
```

## Setup & Commands

```bash
npm install
cp .env.example .env   # Fill in MONGODB_URI, JWT_SECRET, and INITIAL_ADMIN_PASSWORD
npm run seed:admin     # Seeds the single primary Admin account
npm run dev            # Development server with --watch (http://localhost:5000)
npm start              # Production server
npm run check          # Syntax check across src/, scripts/, tests/
npm test               # Run Node test suite
```

## Security Notes

- Store all database credentials, JWT secrets, and Firebase Admin service-account credentials exclusively in `backend/.env`.
- Never commit `backend/.env` or `backend/storage/`.
- Single-Admin only: there are no public registration, staff, or role-management routes.
