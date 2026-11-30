# MyWMS Frontend — Project Context

A map of this repository: what it is, how it is wired, where things live, and the conventions and
traps to know before changing code. Written to be read top-to-bottom once, then used as a lookup.

- Companion docs: [CLAUDE.md](CLAUDE.md) (short working rules), [src/config/NAVIGATION.md](src/config/NAVIGATION.md) (the menu system in depth).
- Last verified against the tree on 2026-11-27.

---

## 1. What this app is

MyWMS is a **multi-tenant warehouse / supply-chain management SPA**. One deployment serves many
tenants (companies); the tenant is carried on every request as an `x-tenant-id` header.

Functional modules, as the routes and screens show them:

| Module | What it covers |
| --- | --- |
| **Masters** | Category, brand, product, HSN, unit, package type, cost head, BOM, supplier |
| **Requisition** | Internal + trading requisitions, received requisitions, RFQ flow |
| **Quotation** | Own quotations and received quotations, RFQ quotations |
| **Orders** | Purchase orders, sales orders, Blanket PO (BPO) with agreement PDF |
| **Inward (GRN)** | Goods receipt against POs |
| **Outward** | Dispatch |
| **Direct transfer** | Node-to-node stock movement outside the PO flow |
| **Inventory** | Stock and batch views (admin and non-admin variants) |
| **Production stores** | RM store, WIP / production, FG store; transfer orders, production orders, production receipts |
| **Expenses** | Cost heads / cost centers |
| **B2B connections** | Browse companies, connect, open forum |
| **Admin / access** | Locations, stores, users, roles, permissions, business flow (super admin) |

The UI was started from the **Vristo** admin template, so a sizeable amount of template code is
still present and unused — see §9.

---

## 2. Commands and environment

```
npm run dev       # Vite dev server on port 5180
npm run build     # vite build && tsc   (tsc is type-check only, noEmit)
npm run preview   # serve dist/
```

- **There is no linter and no test suite.** The only automated check available is `npx vite build`.
  Testing-library and jest types are in `package.json` but no tests exist.
- `bun.lock` is present but `bun.*` is gitignored; `package.json` is the source of truth.
- `.env` (see `.env.sample`):
  - `VITE_SERVER_URL` — API base, e.g. `http://localhost:4000/api`
  - `VITE_ASSETS` — static asset base, re-exported as `ASSETS_URL` from [src/utils/helper.js](src/utils/helper.js)
- Formatting (`.prettierrc`, `.editorconfig`): 4-space indent, semicolons, double quotes, print width 200.

---

## 3. Stack

| Concern | Choice |
| --- | --- |
| Framework | React 18 + Vite 5 |
| Routing | react-router-dom v6, `createBrowserRouter` + `createRoutesFromElements` |
| Server state | TanStack Query v5 |
| Client state | Redux Toolkit — **auth and location slices only** |
| Forms | react-hook-form |
| UI | Mantine v5 + `mantine-datatable`, Tailwind 3, react-icons |
| Alerts | SweetAlert2, wrapped in [src/utils/alerts.js](src/utils/alerts.js) |
| HTTP | axios, single instance in [src/Backend/index.js](src/Backend/index.js) |
| Token storage | `react-secure-storage` |
| Page titles | react-helmet-async |

Language: almost entirely `.jsx` / `.js`. TypeScript appears only in `src/main.tsx`,
`src/screens/master/Master.tsx`, `src/screens/Error404.tsx`, `src/components/Dropdown.tsx`,
`src/utils/generateCode.ts` and the template `src/components/Icon/*.tsx`. `checkJs` is `false`, so
the `tsc` pass in `npm run build` effectively checks only those files.

The `@/` alias maps to `src/` ([vite.config.ts](vite.config.ts)), but most imports are relative.

---

## 4. Bootstrapping, auth and tenancy

```
main.tsx
  Provider(store) -> HelmetProvider -> QueryClientProvider -> App
App.jsx
  /auth/*  -> AuthLayout -> Login | Register
  /*       -> AppLayout  -> AuthBootstrap -> Header + NavBar + <Outlet/>
```

- [src/main.tsx](src/main.tsx) creates the QueryClient with `refetchOnWindowFocus: false`, `retry: 1`.
  React Query Devtools is imported but commented out.
- [src/layouts/AuthBootstrap.jsx](src/layouts/AuthBootstrap.jsx) is the gate:
  1. reads `token` from secure storage;
  2. with a token, fetches `/user/current-user` and `/location/state`, then dispatches
     `storeLogin(data.data)` and `storeLocation(locationData)`;
  3. no token → redirect to `/auth/login`, **except on `/`** (the open forum stays reachable);
  4. error → `secureLocalStorage.clear()` and the same redirect.
- [src/Backend/index.js](src/Backend/index.js) attaches `Authorization: Bearer <token>` and
  `x-tenant-id` from secure storage in a **request** interceptor. There is **no response
  interceptor**, so a 401 mid-session is not handled globally — each screen surfaces it as its own
  query error.
- [src/store/AuthSlice.js](src/store/AuthSlice.js) pre-computes two derived fields at login:
  - `roles`: `string[]` from `data.roles[].role`
  - `permissions`: `"*"` (a **string**) when any role has `permissions === "all access"`, otherwise a
    deduped array of permission **prefixes** — `"category:read"` is stored as `"category"`.
- The active working context is `state.auth.userData.activeNode`. Screens branch on
  `activeNode.NodeUser.department` (non-null ⇒ manufacturing flow) and on the node's category.

Roles seen across the code: `system`, `owner`, `company`, `admin`, `purchase`, `sales`,
`warehouse`, `partner`, `production`, `vendor`, `store`, `store_rm`, `store_wip`, `store_fg`.

---

## 5. Routing and access control

**All routes live in one file**: [src/App.jsx](src/App.jsx) (~246 lines). Route groups mirror the
modules in §1. Notable entries:

- `/` → `HomeRoute` — store roles are redirected to their store dashboard, everyone else gets `OpenForum`.
- `/production/store` → `StoreRoute` — redirects `store_rm` / `store_wip` / `store_fg` to
  `/production/store/rm|wip|fg`. Both guards live in [src/guards/StoreRoute.jsx](src/guards/StoreRoute.jsx).
- `/test` → `src/screens/CreateInward.jsx`, a stale duplicate of the real
  [src/screens/inward/CreateInward.jsx](src/screens/inward/CreateInward.jsx).
- `*` → `Error404`.

**Access control is navigation-level, not route-level.** Apart from the two role redirects above,
no route is guarded. Hiding a nav item does not stop a direct URL from rendering the screen.

The menu is data-driven: `NAV_CONFIG` in [src/config/navConfig.js](src/config/navConfig.js) →
`filterNav` in [src/hooks/useNavAccess.js](src/hooks/useNavAccess.js) →
[src/components/layout/NavBar.jsx](src/components/layout/NavBar.jsx) →
[src/components/layout/menu/DynamicMenuItem.jsx](src/components/layout/menu/DynamicMenuItem.jsx).

Visibility rule: `allowedRoles` intersects the user's roles **OR** `permissions.includes(item.key)`,
and additionally the item must survive `requiredNodeCategory` gating against
`GET /business/registered-node-count` (categories: `manufacturing`, `warehouse`, `partner`).

Three traps, all documented at length in [src/config/NAVIGATION.md](src/config/NAVIGATION.md):

1. A top-level `key` doubles as the permission prefix, so renaming a key silently changes visibility.
2. Full-access users have `permissions === "*"`, a string — `"*".includes("order")` is `false`, so
   those users pass **only** via `allowedRoles`. Always set `allowedRoles`.
3. Children of a visible group render unfiltered **unless every child declares a non-empty
   `allowedRoles`** (then the filtered set is used). Annotate all children of a group or none.

`checkAccess` in [src/utils/roles.js](src/utils/roles.js) is a richer model (userTypes, nodeTypes,
nodeCategories, departments) that is imported by `useNavAccess` but **never called**.

---

## 6. Data layer ([src/Backend/](src/Backend/))

Each domain file exports a **singleton class instance whose methods are React hooks**. They must be
called at the top level of a component, like any hook:

```js
const { data, isLoading } = fetchData.TQStoreList({ page, limit });
const { mutateAsync } = masterData.TQCreateMaster(["storeList"]);
await mutateAsync({ path: "/store/create", formData });
```

### Conventions

- Query methods: `TQXxx(params = {}, isEnabled = true)`.
- Query key: `["<entity>List", params]` — a flat pair, entity name plus the params object or a single id.
- Many queries use `select: (d) => d.data` to unwrap the envelope; others return `res.data` whole,
  so **check the individual method** before destructuring.
- Writes go through the three generic mutations in
  [src/Backend/master.backend.js](src/Backend/master.backend.js): `TQCreateMaster(keys)` (POST),
  `TQUpdateMaster(keys)` (PUT), `TQDeleteMaster(keys)` (DELETE). All take `{ path, formData }`,
  show a success/error SweetAlert, and invalidate every key passed in.
  **When you add a list query, pass its key to every mutation that changes that list**, or the
  table goes stale.

### File map

| File | Contents |
| --- | --- |
| `index.js` | The axios instance (25 lines) |
| `Auth.backend.js` | `TQLogin`, `TQLogout`, `TQCompanyRegister`, `TQUserRegister`, `TQCurrentUser` |
| `master.backend.js` | The three generic write mutations |
| `fetchData.backend.js` | The grab-bag of shared list queries (~560 lines, 28 hooks): states, districts, categories, brands, HSN, products, units, packages, users, vendors, requisitions, RFQ, stores, outward, batches, direct transfers, connections |
| `business.fetch.js` | Tenant business/registered nodes, locations, `TQRegisteredNodeCount` (drives the nav), manufacturing nodes |
| `requisition.backend.js` | Requisition categories, trading requisition list / receive-list / details |
| `quotation.fetch.js`, `rfqQuotation.fetch.js` | Quotation and RFQ-quotation lists |
| `order.fetch.js`, `bpo.fetch.js` | PO / SO lists and item details; blanket orders |
| `inward.fetch.js` | `TQInwardList`, `TQInwardItemDetails` |
| `production.fetch.js` | Transfer orders, production orders, production receipts (list + item each) |
| `cost.fetch.js` | Cost heads, cost centers |
| `bom.fetch.js` | `TQBOMList` |
| `vendor.backend.js` | Vendor and vendor-category lists |
| `manageAccess.backend.js` | `TQAllRole`, `TQRolePermission` |
| `superAdmin.backend.js` | Business nodes, tenant business flow, company list |
| `downloads/excel/excel.download.js` | Excel export / opening-stock template; blob download via `content-disposition` |
| `downloads/pdf/pdf.download.js` | Requisition PDF, proforma invoice, BPO agreement |
| `business.fetch copy.js` | **Stale copy** — do not extend |

### API surface

Endpoints are REST-ish and grouped by resource: `/auth/*`, `/user/*`, `/location/*`, `/business/*`,
`/category`, `/brand`, `/product`, `/hsn`, `/unit`, `/package-type`, `/supplier`, `/vendor/*`,
`/bom`, `/cost-head`, `/cost-center`, `/requisition/*` (incl. `/requisition/trading/*`),
`/rfq/*` (incl. `/rfq/blanket-order/*`), `/quotation/*`, `/purchase-order/*`, `/sales-order/*`,
`/inward/*`, `/outward/*`, `/direct-transfer/*`, `/inventory/*`, `/batch/*`, `/store/*`,
`/transfer-order/*`, `/production-order/*`, `/production-receipt/*`, `/role/*`,
`/manage-permission/*`, `/permission/*`, `/super-admin/*`, `/download/*`.

Lists are `GET .../list` (or `/all`, `/all-list`) with query params; detail reads are
`GET .../:code` keyed on the business document number (`po_no`, `grn_no`, `out_no`, `to_no`,
`pro_no`, `pr_no`, `bpo_no`) rather than a database id.

---

## 7. Screens and shared components

- [src/screens/](src/screens/) holds route-level pages (~88 files), one folder per domain. Many
  domains keep a local `helper.js` with that domain's table columns and constants: `access`,
  `admin/locations`, `connectionScreen`, `directTransfer`, `expenses`, `facilities` (+ `fgStore`,
  `production`), `inward`, `order/browse`, `outward`, `requisition`, `user`.
- [src/utils/helper.js](src/utils/helper.js) holds the **shared** column definitions — about 30
  `*_COLUMN` arrays (`PRODUCT_COLUMN`, `INVENTORY_COLUMN`, `ORDER`, `BPO_COLUMN`, …) plus
  `ASSETS_URL` and the sample-image constants.
- [src/components/](src/components/) holds shared UI, both by kind and by domain:
  - `inputs/` — `Input`, `TextArea`, `CheckBox`, `Switch`, `BooleanSwitch`, `Button`,
    `SearchableSelect`, `BasicFilterSelect`, `DebounceSearch`, `MultiAttributeSearch`, `File`;
    react-hook-form wrappers in `inputs/RHF/` (`Select.RHF.jsx`, `RHRadioGroup.jsx`).
  - `table/` — `TableHeader`, `TableBody`, `TableRow`; plus `BrowseTable.jsx` and `ItemTable.jsx`.
  - Generic pieces: `Add.modal.jsx`, `BasicPagination.jsx`, `ComponentHeader.jsx`, `Breadcrumb.jsx`,
    `Card.jsx`, `Accordian.jsx`, `NoRecord.jsx`, `StatusToggle.jsx`, `CategoryTree.jsx`,
    `ImageComponent.jsx`, `ConnectRoleModal.jsx`, `loader/`.
  - Per-domain folders (`requisition/`, `quotation/`, `inventory/`, `store/production/`,
    `dashboard/`, …) hold the forms and tables for that module.
- Utilities: `alerts.js` (`successAlert`, `errorAlert`, `warningAlert`, `confirmation`,
  `inputAlert`, `radioAlert`, `errorToastAlert`), `currencyFormatter.js`, `UTCtoLocal.js`
  (`utcToLocal`, `formatCreatedAt`), `packSize.js`, `generateCode.ts`, `RHFtoFD.js`
  (`RHFToFormData`), `remainingDays.js`, `productOption.jsx`, `TwoLevelArrayViewer.jsx`;
  `helper/calculateTotals.js` for line-item totals and `helper/calculateGridTemplate.js`
  (`getGridTemplate`).
- Pages set their own title with react-helmet-async.

---

## 8. TanStack Query v5 gotchas present in this codebase

These are live patterns, not hypotheticals:

1. **`useQuery` no longer supports `onSuccess` / `onError`.** Several `useQuery` calls in
   `src/Backend/*` still pass them; those callbacks never run. Side effects belong in a `useEffect`
   or inside the `queryFn`. The callbacks *do* still work on `useMutation`.
2. **A mutation's loading flag is `isPending`, not `isLoading`.** Files still destructuring
   `isLoading` from a mutation (e.g. `CreateStoreForm.jsx`, `Brand.jsx`, `Expense.jsx`) always read
   `undefined`.
3. **The shared `onError` handlers read `error.response.data`.** On a network error `response` is
   `undefined` and the handler itself throws. New code should use `error.response?.data`.

---

## 9. Dead code and leftovers

Do not extend these; verify before relying on them.

- `src/Backend/business.fetch copy.js`, `src/screens/requisition/CreateRequisition copy.jsx` — stale copies.
- `src/screens/CreateInward.jsx` — mounted at `/test`; the real page is `src/screens/inward/CreateInward.jsx`.
- `src/components/layout/menu/*.menu.jsx` — legacy hard-coded menus, no longer rendered.
- Most of `src/components/Icon/*` and the template notification UI in `Header.jsx`. Prefer react-icons.
- Screens with no importer at all: `src/screens/Dashboard.jsx`,
  `src/screens/warehouse/Warehouse.jsx`, `src/screens/facilities/transferOrderList.jsx`, and
  `src/screens/master/supplier/AddSupplier.jsx` (its route in `App.jsx:121` is commented out).
  Check `App.jsx` before assuming a screen is live — e.g. `src/screens/Browse.jsx` *is* live, mounted
  at `/supplier`, and `ReleaseOrderPreview.jsx` is used by `BPODetailsPage.jsx` rather than routed.
- Unused template dependencies still in `package.json`: formik, fullcalendar, apexcharts,
  quill / easymde, swiper, flatpickr, text-mask, nouislider, highlight.js, the lightbox and
  image-uploading packages, react-export-table-to-excel, sortablejs, and others.

---

## 10. Known rough edges

- **No route guards.** Nav filtering is cosmetic; the backend is the only real authorisation boundary.
- **No 401 handling.** An expired token produces per-screen query errors, not a redirect to login.
- **Single bundle.** No route is lazy-loaded, so the production build is one ~1.7 MB JS chunk.
  `App.layout.jsx` already wraps the `<Outlet/>` in `<Suspense>`, so converting routes to
  `React.lazy` is mostly mechanical.
- **No tests, no lint.** `npx vite build` is the whole safety net, and type checking covers only the
  few TS files.
- **`App.jsx` is a single 246-line route table** — the natural place for merge conflicts.
- **Column definitions are split** between `src/utils/helper.js` and per-domain `helper.js` files
  with no rule about which gets what; grep both before adding one.

---

## 11. Conventions to follow when adding code

1. **A new list screen** = a `TQXxxList` hook in the right `src/Backend/*` file (key
   `["xxxList", params]`), a column array in the domain's `helper.js`, a screen under
   `src/screens/<domain>/`, a route in `App.jsx`, and an entry in `NAV_CONFIG` with `allowedRoles`.
2. **Writes** go through `TQCreateMaster` / `TQUpdateMaster` / `TQDeleteMaster` with every affected
   query key listed — don't hand-roll a `useMutation` unless the generic one genuinely doesn't fit.
3. **Alerts** come from `src/utils/alerts.js`; money from `currencyFormatter`; totals from
   `helper/calculateTotals.js`. Don't call SweetAlert2 directly.
4. **Forms** use react-hook-form with the wrappers in `components/inputs/`; use `RHFToFormData` when
   the endpoint expects multipart.
5. Match the local file's style (4 spaces, double quotes, semicolons) rather than reformatting it.
6. Verify with `npx vite build` before calling a change done.
