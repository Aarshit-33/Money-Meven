# API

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
