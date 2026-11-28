# Ahet Store

[![CI](https://github.com/ahettt/ahet-store/actions/workflows/ci.yml/badge.svg)](https://github.com/ahettt/ahet-store/actions/workflows/ci.yml)

An online electronics store with a built-in support helpdesk: storefront, cart and
checkout for customers, and a ticket queue, analytics and audit log for staff. The UI is
available in English and Ukrainian.

**Demo:** https://django-ecommerce.overpro.fit/?lang=en. Sign in with one click on the login page
as a customer, a support operator or the owner (password for all: `demo2026`). The
catalog is real product data in Ukrainian; the interface switches between UA and EN.

![Storefront](docs/screenshots/storefront.png)

## Features

**Storefront**
- Nested category tree with counts, search with suggestions, price filter, sorting
- Product pages with a gallery and reviews with staff replies
- Wishlist, and a cart that merges correctly when a guest signs in
- Discounts, stock tracking and a bonus-points loyalty program
- Checkout with stock locked in the database, so items cannot be oversold

**Accounts**
- Email and password, Google sign-in, password reset
- Two-factor authentication through a Telegram bot (tap to approve, with a match code)
  or an e-mailed code
- "Log out everywhere" invalidates every issued token at once

**Support helpdesk**
- Ticket queue with SLA tracking; overdue tickets surface automatically
- Canned replies with placeholders, customer tags, agent presence
- Read-only "view as customer" for reproducing a customer's issue
- Approval flow for bonus grants and a full audit log (owner only)

**Analytics**
- Revenue, top sellers, average order value, low-stock warnings
- Support metrics: open and closed tickets, SLA breaches, satisfaction

![Product page](docs/screenshots/product.png)

![Support panel](docs/screenshots/support.png)

## Tech stack

- **Backend:** Python 3.12, Django 5, Django Ninja, PostgreSQL, JWT. Runs in Docker
  behind nginx and gunicorn.
- **Frontend:** React 19, TypeScript, Vite, TanStack Query, Tailwind CSS, i18next.
- **API client:** generated from the backend's OpenAPI schema with Orval, so a backend
  change that breaks the frontend fails the TypeScript build:

```
Django Ninja -> backend/openapi.json -> Orval -> frontend/src/api/generated/
```

## Project structure

```
backend/
  apps/
    accounts/    auth, JWT, 2FA (Telegram, e-mail), Google sign-in, profiles
    catalog/     products, categories, search
    cart/        cart and guest-to-user merge
    orders/      checkout, stock locking, bonuses
    reviews/     reviews and replies
    support/     tickets, macros, tags, impersonation, audit log
    analytics/   dashboards
    wishlist/
    core/        API router, shared permissions
  locale/        English translations of API messages
frontend/
  src/
    api/generated/   generated API client (do not edit)
    i18n/            translations (uk, en)
    pages/ components/ hooks/ context/ lib/
```

## Run locally

**Backend** (needs PostgreSQL)

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp ../.env.example .env        # fill in the DB_* values
python manage.py migrate
python manage.py seed_demo     # demo accounts, tickets and reviews
python manage.py runserver
```

**Frontend**

```bash
cd frontend
npm install
npm run dev
```

After changing the API, regenerate the client with `npm run api:generate`.

## Tests

```bash
cd backend
pip install -r requirements-dev.txt
python -m pytest                    # SQLite, no setup needed
TEST_DB=postgres python -m pytest   # Postgres from the DB_* settings
```

CI runs the suite against PostgreSQL, including the parts that use Postgres-only
features (trigram search, the trending score).

## Deployment

The backend ships as a Docker image (`docker compose up -d --build`). nginx serves the
built frontend (`npm run build`) and media files and proxies `/api` to gunicorn.
