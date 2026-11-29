# Laboratory Management System (LMS)

A multi-laboratory (multi-tenant) web application for small and medium diagnostic labs in Pakistan. It covers the full lab workflow: patient registration, test ordering, result entry, report finalization and printing, and payments.

**Version 1.0** is the first working release.

## Project status

| Phase | Status |
| --- | --- |
| Phase 0: Project Foundation | Complete |
| Phase 1: Database Foundation | Complete |
| Phase 2: Database Domain Architecture | Complete |
| Phase 3: Backend API Foundation | Complete |
| Phase 4: Frontend MVP | Complete |
| Version 1.0 release | Working |

Phase documentation is in `Docs/phases/`.

## Tech stack

- **Frontend:** React, Vite (`Client/`)
- **Backend:** Node.js, Express, REST API (`Server/`)
- **Database:** PostgreSQL with Prisma
- **Auth:** JWT
- **Analytics:** PostHog (optional)

## Core workflow

Login → Patient → Test Order → Result Entry → Report → Print/PDF → Payment

## Features

- Authentication with role-based access
- Patient registration and management
- Test catalogue (test definitions)
- Test orders with multiple tests per order
- Result entry and report finalization
- A4 medical report printing, designed for pre-printed lab stationery
- Payments and billing, including thermal receipt bills
- Support desk: labs submit tickets, support staff reply as "LMS Support Team"
- Data export from Settings → Data Management (CSV, admin only)
- Audit logging

<!-- TODO: remove anything not shipped in 1.0, add anything missing -->

## Roles

| Role | Access |
| --- | --- |
| `SUPERADMIN` | Cross-laboratory administration |
| `LAB_ADMIN` | Full access to their own laboratory |
| `LAB_TECH` | Day-to-day lab work, no sensitive financial data |
| `SUPPORT_STAFF` | Support desk only |

Laboratory data is isolated per tenant. A laboratory scope always comes from the authenticated user, never from client input.

## Repository structure

```
LMS/
├── Server/   Express, Prisma, PostgreSQL API
├── Client/   React/Vite frontend
└── Docs/     Phase records and project documentation
```

## Getting started

### Prerequisites

- Node.js (LTS)
- PostgreSQL

### Server

```bash
cd Server
npm install
cp .env.example .env
npx prisma migrate deploy
npm run dev
```

### Client

```bash
cd Client
npm install
cp .env.example .env
npm run dev
```

<!-- TODO: confirm script names and .env.example files exist -->

## Environment variables

Server and client variables are listed in each folder's `.env.example`.

<!-- TODO: list required server variables (database URL, JWT secret, etc.) -->

## PostHog analytics

The client initializes PostHog only when `VITE_POSTHOG_KEY` is configured. Set `VITE_POSTHOG_HOST` to the PostHog host for the project, or omit it to use the US Cloud default (`https://us.i.posthog.com`):

```env
VITE_POSTHOG_KEY=your-project-key
VITE_POSTHOG_HOST=https://us.i.posthog.com
```

Analytics tracks page navigation and selected successful workflow events. It uses internal user IDs plus role and laboratory scope, and does not send patient, result, credential, or token data.

## Branches

- `main`: stable code
- `Version-1.0`: Version 1.0 release line

<!-- TODO: confirm branch names -->

## Documentation

See `Docs/` for phase records and the implemented frontend MVP boundaries.

## Author

Mehmood Ejaz ([@mehmoodtanoli](https://github.com/mehmoodtanoli))
