# Migration Playbook — `.asp` → React + Express

This is the per-page recipe. Follow it for every legacy `.asp` page and
the resulting code will fit the rest of the codebase without further
discussion.

## Step 0 — Classify the page

Open the `.asp` file and decide which bucket it falls into:

| Bucket            | Examples                                      | Strategy                                |
| ----------------- | --------------------------------------------- | --------------------------------------- |
| **Form + save**   | `adminedit_registration.asp`, `bankdtl.asp`   | One GET (load) + one POST (save)        |
| **Listing/report**| `Adminmemberjoinrpt.asp`, `Fundrequestrpt.asp` | One GET with query params for filters   |
| **Action**        | `blockid.asp`, `photoaccept.asp`              | One POST that mutates one row           |
| **Aggregate**     | `adminmenu.asp`, `summary-userwise.asp`       | One GET returning a JSON object         |
| **Scheduled job** | `Shedular/getcallback-USDT-fund.asp`          | Move into `backend/src/jobs/<name>.js`  |
| **Helper / dead** | `donatehelpadmin1.asp` (duplicate)            | Skip — confirm in inventory then delete |

## Step 1 — Strip and translate the SQL

For each `Set Rs = Server.CreateObject("ADODB.Recordset")` block:

1. Copy the SQL string out.
2. Replace string concatenation with `?` placeholders. **Never** keep
   `&` concatenation in the migrated code.
3. Replace SQL Server functions with MySQL equivalents:
   - `ISNULL(x,0)` → `IFNULL(x,0)` or `COALESCE(x,0)`
   - `GETDATE()` → `NOW()`
   - `TOP n` → `LIMIT n`
   - `ISNUMERIC(x)` → no direct equivalent — validate at the API boundary
   - `[bracketed]` identifiers → `` `backticked` `` identifiers
   - `+` for string concat → `CONCAT(...)`
   - `CONVERT(varchar, d, 103)` → format in JS, not SQL
4. Confirm the column names — the schema dump lives at
   `migration/db/mysql_schema.sql`.

## Step 2 — Add a route + controller + service

Always three files, always in `migration/backend/src/modules/<area>/`:

```
modules/
└── <area>/
    ├── <area>.routes.js       Express Router, wiring middleware
    ├── <area>.controller.js   thin HTTP layer
    └── <area>.service.js      SQL + business logic
```

Use the existing `members/` module as the canonical example.

### Routes

```js
import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../utils/validate.js';
import { requireAdmin } from '../../middleware/auth.js';
import { auditLog } from '../../middleware/audit.js';
import { FooController } from './foo.controller.js';

const router = Router();
router.use(requireAdmin);

router.get('/',
  validate(zQuery, 'query'),
  asyncHandler(FooController.list),
);

router.post('/:id/approve',
  validate(zParams, 'params'),
  validate(zBody),
  auditLog({ action: 'foo.approve', target: 'fundrequest' }),
  asyncHandler(FooController.approve),
);

export default router;
```

Then mount it in `app.js`:

```js
import fooRoutes from './modules/foo/foo.routes.js';
app.use('/api/foo', fooRoutes);
```

### Controller (thin)

```js
export const FooController = {
  async list(req, res) {
    res.json(await FooService.list(req.query));
  },
  async approve(req, res) {
    res.json(await FooService.approve(req.params.id, req.user, req.body.remark));
  },
};
```

### Service (where the work happens)

```js
import { pool, query, queryOne, withTransaction } from '../../db/pool.js';
import { NotFoundError } from '../../utils/errors.js';

const COLS = ['srno', 'memb_code', 'amount', 'flagstatus', 'tdate'];
const COL_LIST = COLS.map(c => `\`${c}\``).join(', ');

export const FooService = {
  async list({ status, limit = 50, offset = 0 }) {
    const where = status ? 'WHERE `flagstatus` = ?' : '';
    const params = status ? [status] : [];
    return query(
      `SELECT ${COL_LIST} FROM \`fundrequest\` ${where}
       ORDER BY \`srno\` DESC LIMIT ? OFFSET ?`,
      [...params, +limit, +offset],
    );
  },

  async approve(id, actor, remark) {
    return withTransaction(async (conn) => {
      const [[row]] = await conn.execute(
        'SELECT `srno`, `memb_code`, `amount`, `flagstatus` FROM `fundrequest` WHERE `srno` = ? FOR UPDATE',
        [id],
      );
      if (!row) throw new NotFoundError('Fund request not found');
      if (row.flagstatus === 'A') return { ok: true, alreadyApproved: true };
      // ... business logic, multiple UPDATEs, all on `conn` not `pool` ...
      await conn.execute(
        'UPDATE `fundrequest` SET `flagstatus` = ?, `remark` = ? WHERE `srno` = ?',
        ['A', remark, id],
      );
      return { ok: true };
    });
  },
};
```

## Step 3 — Add the React page

Mirror the structure of `frontend/src/pages/MembersPage.jsx`:

- `useQuery` for reads (with `queryKey` covering all filter inputs).
- `useMutation` for writes, with `onSuccess` invalidating the relevant
  `queryKey`.
- Forms: controlled inputs, plain HTML — do **not** add a form library
  for fewer than ~5 inputs.
- Errors: render `e.response?.data?.error?.message`.

Then add a route in `frontend/src/App.jsx` and a nav entry in
`AdminLayout.jsx` (uncomment the relevant line in the `nav` array).

## Step 4 — Translate the legacy quirks

Things to look out for when reading `.asp`:

| Legacy pattern                                         | Replacement                                                  |
| ------------------------------------------------------ | ------------------------------------------------------------ |
| `SESSION("ADMIN") = "xxX"`                             | `requireAdmin` middleware (JWT)                              |
| `Response.Cookies("login").Path = "/kelaram/"`         | Cookie config in `config/index.js`. **Never hardcode a path.**|
| `REPLACE(uname, " UPDATE ", "XXXXXXX")`                | Delete entirely — parameterised queries make this useless    |
| `Server.CreateObject("ADODB.Recordset")`               | `query()` / `queryOne()` from `db/pool.js`                   |
| `Msxml2.XMLHTTP` calls to `mlmwebtech.in/...`          | Axios call from a service; URL in `.env`                     |
| `<!--#INCLUDE file="header.asp"-->`                    | `AdminLayout.jsx`                                            |
| `Server.URLEncode(x)`                                  | `encodeURIComponent(x)` in JS; never needed server-side      |
| `DateAdd("h", TimezoneOffset, Now)` arithmetic         | `Date` in JS, or do date math in SQL with `DATE_SUB(NOW(), …)`|
| `request.form("x")` / `request.querystring("x")`       | `req.body.x` / `req.query.x`, both passed through zod        |
| Rendering HTML inside the `.asp` itself                | React component                                              |

## Step 5 — Verify

- `npm run db:check` after schema/data load — confirms tables exist.
- Hit the new endpoint with `curl -H "Authorization: Bearer …" …` and
  diff results against the legacy `.asp` page on the live server.
- For pages that aggregate financial totals: spot-check a known member
  whose totals you can compute by hand.

## Step 6 — Mark progress

- Edit `MODULE_INVENTORY.md` and tick the row.
- Delete the original `.asp` file from `@ReallifeEnterprises2424/`
  **only after** the new endpoint is live in production. Until then,
  keep both for diffing.

## Anti-patterns to refuse

- **No `SELECT *`.** Always explicit column list (matches schema doc,
  avoids leaking new columns into API responses).
- **No string concatenation in SQL.** Ever. Use `?` placeholders.
- **No business logic in controllers.** Controllers translate HTTP ↔
  service args; nothing else.
- **No middleware that touches the DB except `auditLog` (which writes
  to logs, not DB).** Auth, validation, rate-limiting only.
- **No new tables / columns** to satisfy a feature unless absolutely
  necessary. Reuse what's there.
