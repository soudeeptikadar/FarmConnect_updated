# FarmConnect

FarmConnect is a marketplace that connects farmers directly with buyers. Farmers can list crops and respond to buyer demand, while buyers can browse produce, post requests, and manage offers and orders.

## Features

- Farmer dashboard for managing crop listings
- Buyer marketplace and demand posting
- Offer, order, and delivery workflows
- Farmer, buyer, and admin views
- English and Hindi interface
- FastAPI backend with SQLite persistence

## Tech stack

- React, TypeScript, and Vite
- Python and FastAPI
- SQLite

## Getting started

### Prerequisites

- Node.js and npm
- Python 3.10 or later

### Install

From the project directory, open PowerShell and run:

```powershell
npm install
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
Copy-Item .env.example .env
```

Set `SECRET_KEY` in `.env` to a long, random value. Keep `.env` private and never commit it.
Keep `OTP_DEV_MODE=true` only for local development. Set it to `false` in any deployed environment and configure a real SMS provider before enabling phone sign-in. One-click demo login for farmer, buyer, and administrator roles is enabled by `DEMO_ROLE_LOGIN_ENABLED` by default; set it to `false` to disable demo access. Demo administrator login is intentionally unrestricted while this switch is enabled. `ADMIN_PHONES` is a comma-separated list of 10-digit phone numbers that may use the admin role for phone sign-in.

### Run the app

Open two terminals in the project directory. Activate the Python environment in the API terminal, then start the backend:

```powershell
.\.venv\Scripts\Activate.ps1
npm run api
```

In the other terminal, start the frontend:

```powershell
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The API runs at [http://127.0.0.1:8000](http://127.0.0.1:8000), and its interactive docs are at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

For local development, sign in with the login screen's **Send OTP** button. With the default `.env.example` settings, the development OTP is `4829`. This is a development-only flow; real SMS delivery requires an SMS provider.

## Configuration

The backend reads settings from `.env`:

| Variable | Purpose |
| --- | --- |
| `SECRET_KEY` | Secret used to sign login tokens; replace the example value. |
| `OTP_DEV_MODE` | Enables the development OTP flow when set to `true`. |
| `DEMO_ROLE_LOGIN_ENABLED` | Enables one-click demo login for farmer, buyer, and administrator roles; defaults to `true` independently of OTP mode. |
| `DEV_OTP` | Development OTP code; defaults to `4829`. |
| `ADMIN_PHONES` | Comma-separated phone numbers allowed to create or sign in to admin accounts. |
| `TOKEN_TTL_SECONDS` | Login session lifetime in seconds. |
| `DATABASE_PATH` | SQLite database file path. |
| `FRONTEND_ORIGIN` | Frontend origin allowed by the API. |

The Vite development server proxies `/api` requests to `http://127.0.0.1:8000`. Set `API_PROXY_TARGET` if your API runs at a different address. For a deployed frontend, configure `VITE_API_URL` and set `FRONTEND_ORIGIN` for the deployed site.

## Useful commands

```powershell
npm run dev    # Start the frontend
npm run api    # Start the backend
npm run build  # Build the frontend for production
npm run lint   # Run the TypeScript check
```

## API overview

- `GET /api/health` — health check
- `POST /api/auth/request-otp` and `POST /api/auth/verify-otp` — authentication
- `GET /api/auth/me` — current authenticated account
- `GET /api/state` and `PUT /api/state` — account application data (bearer token required)

New accounts are initialized with sample FarmConnect data so the app screens are populated during development.
