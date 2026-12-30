# Money Maven

[![Checks](https://github.com/Aarshit-33/Money-Meven/actions/workflows/checks.yml/badge.svg)](https://github.com/Aarshit-33/Money-Meven/actions/workflows/checks.yml)

Who paid for dinner in Goa, and who still owes whom? Money Maven keeps your own wallets and the bills you share with friends in one place, so nobody has to do the maths or send awkward reminders.

**[Try the live demo](https://money-meven.vercel.app/demo)**. No sign-up: pick one of four friends, and the login is already filled in.

![Home screen with the total balance, a payment waiting for approval and recent transactions](docs/home.png)

<p>
  <img src="docs/group.png" width="32%" alt="A trip shared by four friends, showing who owes whom">
  <img src="docs/reports.png" width="32%" alt="Income and spending for each month">
  <img src="docs/demo.png" width="32%" alt="Demo login with four people to choose from">
</p>

## What you can do

- **Keep your wallets in order.** Cash, bank, UPI and credit card, with everything that comes in and goes out.
- **Split a bill** with flatmates or a travel group, equally or with your own shares.
- **See who pays whom.** The app works out a short list of payments that makes everyone even.
- **Pay back, and have it confirmed.** A payment counts once the other person approves it.
- **Look back.** Reports show your income and spending by month and by category.

### Take a two minute tour

1. Open the [demo](https://money-meven.vercel.app/demo) and log in as **Rahul** or **Sneha**.
2. Open **Groups**, then **Goa trip**, then **Balances** to see who owes whom.
3. Go to **Home**. A friend says they paid you. Approve it, and watch your wallet change.

Change anything you like. The sample data is shared with other visitors, and made new when someone logs in after an hour.

### Good to know

- **Your wallets are private.** People in your group see the group's bills and payments, never your wallets or which one you paid from.
- **You can't leave a group while you owe money** or are owed some. Settle up first.
- **Wallets and groups with a history don't disappear.** Deleting puts them into the archive, and you can bring them back.
- **Demo and real accounts never mix.** They can't be in the same group, so no bill or payment can cross over.

## How a shared bill works

![Rahul pays 1,200 rupees for four people, so Aman owes 300. Aman records a payment, which waits. When Rahul approves it, both wallets change together.](docs/shared-bill.svg)

**Who pays whom:** the person who owes the most pays the person who is owed the most, and so on until everyone is even. A group of 4 never needs more than 3 payments. It is a short list, but not always the shortest possible one.

## Run it on your PC

### With Docker

Create a file named `.env` next to `docker-compose.yml`:

```bash
DB_PASSWORD=lettersAndNumbersOnly
JWT_SECRET=a-random-text-of-at-least-32-characters
```

```bash
docker compose up --build   # then open http://localhost:8080
```

This starts the database, creates its tables, and runs the API and the app.

### For changing the code

You need Node.js 20.12 or newer and a PostgreSQL 16 database.

```bash
npm run setup                         # install everything
cp server/.env.example server/.env    # then fill in the values
npm run dev                           # then open http://localhost:5173
```

**No PostgreSQL?** Docker can run just the database: create the `.env` file from above, then run `docker compose up -d postgres`, and use port 5432 in `server/.env`. On Windows, `npm run dev` can also start a portable copy in `server/postgres` (programs in `pgsql`, data in `data`).

## How it works

![The app sends a request with a login token. In the API it passes a guard, an input check, a controller and a service with the money rules, before Prisma saves it in PostgreSQL.](docs/architecture.svg)

| Part | Built with |
|---|---|
| App (`client`) | React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui, TanStack Query, React Hook Form, Zod |
| API (`server`) | NestJS 11, Prisma |
| Database | PostgreSQL 16 on the PC, Neon online |
| Tests | Jest and Supertest, run by GitHub Actions on every push |

### No rupee gets lost

![Two requests change a balance of 1,000 rupees at once. If each reads, adds and saves, one change is lost. If the database does the adding, the result is right.](docs/safe-balance.svg)

What if two people save something at the same moment? In many simple apps, one change quietly wipes out the other. Here the database does the adding itself, one request after the other.

These rules follow the same idea:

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

### The database

![Users have wallets, and wallets have transactions. Users join groups as members. Groups have shared bills, split into shares, and settlements. Bills and settlements can create wallet transactions.](docs/data-model.svg)

### The app

It is made for phones first: the menu and the add button are at the bottom, forms slide up, and buttons are easy to hit with a thumb.

| Decision | Why |
|---|---|
| Ready-made shadcn/ui components, kept in `client/src/components/ui` | They are accessible and look the same everywhere, and we can still change them |
| Long lists load 30 rows at a time | Thousands of transactions open as fast as thirty |
| One place handles loading, errors and empty screens (`components/states.tsx`) | Every screen behaves the same |
| One place turns failed requests into plain words (`lib/errors.ts`) | You read what to do next, never server details |
| A save is never repeated automatically | A payment can't be saved twice by accident |
| After an expired login you return to the same screen | You don't lose your place |

All endpoints are listed in [docs/api.md](docs/api.md).

## Tests

```bash
npm test
```

The end-to-end tests run the real API against a real PostgreSQL database. Set `TEST_DATABASE_URL` to a separate database whose name ends in `_test`, because the tests write to it.

On every push, GitHub runs all tests, checks the code style, builds both parts, and starts the Docker version and logs in to it.

## Put it online

The app and the API run as one Vercel project (`vercel.json`), with a PostgreSQL database at Neon. Set these in the Vercel project:

| Setting | Value |
|---|---|
| `DATABASE_URL` | Neon's direct (not pooled) address, because the build also updates the tables |
| `JWT_SECRET` | A new random text of at least 32 characters |

`vercel.json` runs the API in Singapore. Create the database there too, because distance makes every request slower.

## Known limits

- A login lasts 60 minutes and can't be cancelled earlier.
- Any member of a group can add other people to it, not only the admin.
