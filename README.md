# Money Maven

[![Checks](https://github.com/Aarshit-33/Money-Meven/actions/workflows/checks.yml/badge.svg)](https://github.com/Aarshit-33/Money-Meven/actions/workflows/checks.yml)

Track personal wallets and split shared bills with friends, flatmates or a travel group.

**Live demo:** https://money-meven.vercel.app/demo (no sign-up, the login is already filled in)

![Home screen with the total balance, a payment waiting for approval and recent transactions](docs/home.png)

<p>
  <img src="docs/group.png" width="32%" alt="A trip shared by four friends, showing who owes whom">
  <img src="docs/reports.png" width="32%" alt="Income and spending for each month">
  <img src="docs/demo.png" width="32%" alt="Demo login with four people to choose from">
</p>

**Stack:** React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui, TanStack Query, React Hook Form, Zod · NestJS 11, Prisma, PostgreSQL 16 · Jest, Supertest, GitHub Actions, Docker

## What it does

- **Wallets and transactions:** cash, bank, UPI and credit card wallets with income and expenses.
- **Groups:** split a bill equally or with custom shares, and see who owes whom.
- **Settlements:** record a payment to someone. It counts once they approve it.
- **Reports:** income and expenses per month and per category.

## Run it

You need Node.js 20.12 or newer and a PostgreSQL 16 database.

```bash
npm run setup                         # install everything
cp server/.env.example server/.env    # then fill in the values
npm run dev                           # database tables, API and app
```

Open http://localhost:5173. The API runs on http://localhost:3000/api.

**No PostgreSQL yet?** Docker can run just the database: create the `.env` file described below, then `docker compose up -d postgres`. Use port 5432 in `server/.env`. On Windows, `npm run dev` can also start a portable copy placed in `server/postgres` (programs in `pgsql`, data in `data`).

### With Docker only

Create a file named `.env` next to `docker-compose.yml`:

```bash
DB_PASSWORD=lettersAndNumbersOnly
JWT_SECRET=a-random-text-of-at-least-32-characters
```

```bash
docker compose up --build
```

Open http://localhost:8080. This starts the database, brings its tables up to date, and runs the API and the app.

## Demo accounts

**Try the demo** on the login screen opens http://localhost:5173/demo: four friends with the form already filled in. They share a flat and a trip, and some payments between them still wait for an answer.

- The first demo login creates the four accounts. The first one after an hour renews their sample data.
- Demo and real accounts can never share a group, so no bill or payment can cross over. The renewal never touches a real account.

The rules are in `server/src/demo`.

### Put it online

The app and the API run as one Vercel project (`vercel.json`), with a Neon PostgreSQL database. Set these for the project:

| Setting | Value |
|---|---|
| `DATABASE_URL` | Neon's direct (not pooled) address, because the build also runs the migrations |
| `JWT_SECRET` | A new random text of at least 32 characters |
| Function region | Singapore, the same as the database |

## Tests

```bash
npm test
```

The end-to-end tests run the real API against a real PostgreSQL database. Set `TEST_DATABASE_URL` to a separate database whose name ends in `_test`.

GitHub runs all tests, lint and both builds on every push. It also starts the Docker setup and logs in to it.

## How it is built

A request goes through a **guard** (is the user logged in?), a **DTO** (is the input valid?), a **controller**, a **service** (the rules) and **Prisma**.

```
users ──< wallets ──< wallet_transactions >── shared_expenses or settlements (optional)
  └──< ledger_members >── group_ledgers
             ├──< shared_expenses ──< expense_splits
             └──< settlements
```

| Decision | Why |
|---|---|
| Amounts are `DECIMAL(15,2)` and are added up in whole paise | Floating point can't store 0.1 exactly |
| The database adds to a balance (`balance = balance + x`) | Reading, adding and saving loses money when requests overlap |
| Edits and deletes lock the row first | A second delete waits, then sees there is nothing left to undo |
| A bill, its shares and the wallet payment are saved in one transaction | There is never half a bill |
| Group balances are calculated, not stored | They can't drift away from the bills |
| Transactions and expenses are soft-deleted | The history stays available |
| Only the person being paid can approve a settlement | Nobody can clear their own debt |
| Deleting a wallet or group that has history only archives it | Past entries, reports and other people's records stay correct |
| A group can't be archived while someone owes money, or a wallet while it holds any | Nobody can hide a debt, and no money disappears |
| People leave a group only when they are settled up, and keep their place in old bills | Nobody walks away from a debt, and the history stays complete |
| Money in a bill can't change after someone in it has left | They would get a new debt in a group they can't open |
| Different currencies are never added together | ₹100 and $7 have no meaningful total |

**Who pays whom:** the person who owes the most pays the person who is owed the most, until everyone is even. For `n` people this takes at most `n - 1` payments. It is not always the smallest possible number.

## The app

Built for phones first: the menu and the add button are at the bottom, forms slide up, and controls are at least 40 pixels high.

| Decision | Why |
|---|---|
| shadcn/ui components, kept in `client/src/components/ui` | Accessible and consistent, and the code is ours to change |
| Long lists load 30 rows at a time as you scroll | Thousands of transactions open as fast as thirty |
| One place handles loading, error and empty screens (`components/states.tsx`) | Every screen behaves the same |
| One place turns failed requests into plain words (`lib/errors.ts`) | Users see what to do next, never server details |
| A save is never repeated automatically | A payment can't be saved twice by accident |
| An expired login returns to the same screen after signing in | Nobody loses their place |

## API

All paths start with `/api`. All endpoints except sign-up, login and health need an `Authorization: Bearer <token>` header.

| Method and path | Purpose |
|---|---|
| `POST /auth/signup`, `POST /auth/login` | Get a token. 10 attempts a minute per address |
| `GET /users/me`, `PATCH /users/me` | View or change my profile |
| `POST /users/me/password` | Change my password |
| `POST /wallets`, `GET /wallets`, `GET /wallets/:id` | My wallets. `archivedAt` is set on archived ones |
| `PATCH /wallets/:id`, `POST /wallets/:id/restore` | Rename, or bring back from the archive |
| `DELETE /wallets/:id` | Delete, or archive if it has history. `?moveTo=` names the wallet that takes over the balance |
| `POST /transactions`, `PATCH /transactions/:id`, `DELETE /transactions/:id` | Add, edit or delete. `date` is optional and defaults to now |
| `GET /transactions` | List. Options: `walletId`, `type`, `search`, `limit`, `offset`. The total is in the `X-Total-Count` header |
| `GET /reports/summary` | Totals per month and category. Options: `months`, `timezone`, `currency` |
| `POST /group-ledgers`, `GET /group-ledgers`, `GET /group-ledgers/:id` | Groups |
| `PATCH /group-ledgers/:id`, `POST /group-ledgers/:id/reopen` | Rename, or reopen an archived group. Admin only |
| `DELETE /group-ledgers/:id` | Delete, or archive if it has history. Admin only, and only when everyone is settled up |
| `POST /group-ledgers/:id/members` | Add a member by email |
| `DELETE /group-ledgers/:id/members/:memberId` | Leave, or remove someone as the admin. Only for people who are settled up |
| `POST /group-ledgers/:id/members/:memberId/make-admin` | Hand the admin role over. Admin only |
| `POST /shared-expenses`, `PATCH /shared-expenses/:id`, `DELETE /shared-expenses/:id` | Group bills. `walletId` pays from your own wallet, and `date` defaults to now |
| `GET /shared-expenses?ledgerId=` | A group's bills. Options: `limit`, `offset` |
| `POST /settlements`, `GET /settlements`, `PATCH /settlements/:id` | Record, list, approve or reject payments. The list accepts `ledgerId`, `status`, `limit` and `offset`. Payer and payee can each send their own `walletId`, and both balances change on approval |
| `GET /settlements/balances?ledgerId=` | Who owes whom |
| `GET /health` | Is the API and its database up? |

## Known limits

- Login tokens last 60 minutes and can't be cancelled early.
- Any group member can add other members.
