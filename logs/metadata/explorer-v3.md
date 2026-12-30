
### 2026-12-29 19:09:44 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ bash scripts/replay-325.sh
ZpYR9GBJYjBJ57970Wno-59 Z49 -> Z54
xL-RMtT2ga-J8ltklIkg-5 Z54 -> L1
Z49 Introduction to Linear Algebra
   Z50 Elementary Linear Algebra Howard Anton, Chris Rorres
   Z51 Introduction to Linear Algebra Gilbert Strang
   Z52 Linear Algebra and Its Applications David C. Lay, Steven R. Lay, Judi J. McDonald
Z54 Introduction to Differential Equations
   Z55 Elementary Differential Equations and Boundary Value Problems William E. Boyce, Richard C. DiPrima
   Z57 Fundamentals of Differential Equations David Snider, Edward B. Saff, and R. Kent Nagle
   Z58 Differential Equations Dennis Zill, Warren Wright
L1 Introduction to Partial Differential Equations
   L2 Partial Differential Equations for Scientists and Engineers Stanley J. Farlow
   L3 Partial Differential Equations An Introduction Walter A. Strauss
   L4 Linear Partial Differential Equations Tyn Myint-U & Lokenath Debanath
   L6 Partial Differential Equations Mark A. Pinsky
inputs/catalogue.dump: OK
pg_restore (PostgreSQL) 17.12 (Debian 17.12-0+deb13u1)
waiting for server to start.... done
server started
53|5
Verified 324 JSON and 23 database fingerprints
68|6
2310|24|8|2288|3082|0
Mathematics|AVAILABLE|563
Mathematics|COUNT_UNKNOWN|1
Mathematics|MUST_BUY|1746
2310|24|8|2288|3082|0
dependency|24|92d447d70342d5400669474584950183
All 22 protected fingerprints match. Undo returns exactly to 324.
b057e1d96c25c950f5db9b54a35a089ec1505fb26368301747eb31e9bc67e83b  client/catalogue.json
d944be01797134d3eca52364f53542631d37377207f4a83dab5947e952266399  client/graph.json
waiting for server to shut down.... done
server stopped
SUCCESS
```

### 2026-12-29 19:12:21 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ bash scripts/build.sh
Worker assembled with 16 client assets and schema migrations.
SUCCESS
```

### 2026-12-29 19:12:22 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node scripts/validate-artifact.mjs
Artifact is valid ESM and exports default.fetch
SUCCESS
```

### 2026-12-29 19:12:55 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node scripts/test-account.mjs
PASS: public assets, signed-out access, registration, request origin, two-account isolation, stale revisions
PASS: book saves, create, update, revert, private relationships, duplicate and cycle rejection, synced reading plan
PASS: deletion affects only the matching private book and references
SUCCESS
```

### 2026-12-29 19:14:19 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node scripts/test-explorer.mjs
PASS: complete catalogue, field search, groups, record rendering and edition isolation
PASS: 3,211 citations and linked CSV paths in pinned work tree
PASS: all 68 reachability pairs identical to the PostgreSQL book_closure view
PASS: both directions and scopes, 968 pairs of goals, local progress and export
PASS: 406 directed layouts, no overlapping cards or links obscured by unrelated books
SUCCESS
```

### 2026-12-29 19:16:45 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node --check client/library.mjs
SUCCESS
```

### 2026-12-29 19:18:10 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node --check client/app.js
SUCCESS
```

### 2026-12-29 19:18:10 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node scripts/test-explorer.mjs
PASS: complete catalogue, field search, groups, record rendering and edition isolation
PASS: 3,211 citations and linked CSV paths in pinned work tree
PASS: all 68 reachability pairs identical to the PostgreSQL book_closure view
PASS: both directions and scopes, 968 pairs of goals, local progress and export
PASS: 406 directed layouts, no overlapping cards or links obscured by unrelated books
SUCCESS
```

### 2026-12-29 19:19:54 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ bash scripts/build.sh
Worker assembled with 18 client assets and schema migrations.
SUCCESS
```

### 2026-12-29 19:19:54 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node scripts/validate-artifact.mjs
Artifact is valid ESM and exports default.fetch
SUCCESS
```

### 2026-12-29 19:19:55 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node scripts/test-account.mjs
PASS: public assets, signed-out access, registration, request origin, two-account isolation, stale revisions
PASS: book saves, create, update, revert, private relationships, duplicate and cycle rejection, synced reading plan
PASS: deletion affects only the matching private book and references
SUCCESS
```

### 2026-12-29 19:24:43 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node --check client/app.js
SUCCESS
```

### 2026-12-29 19:24:43 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node scripts/test-explorer.mjs
PASS: complete catalogue, field search, groups, record rendering and edition isolation
PASS: 3,211 citations and linked CSV paths in pinned work tree
PASS: all 68 reachability pairs identical to the PostgreSQL book_closure view
PASS: both directions and scopes, 968 pairs of goals, local progress and export
PASS: personal books, changes, save filters, escaped notes, official and private provenance
PASS: 427 directed layouts, no overlapping cards or links obscured by unrelated books
SUCCESS
```

### 2026-12-29 · Development preview and upstream verification

The GitHub connector read the work tree at f56fb6fe8188a51cc9ff9bed09769e7503484c82 and verified each ingested blob against its Git object ID. The PostgreSQL runner above used PostgreSQL 17.12 binaries and a fresh loopback cluster. No upstream writes. Its SQL includes and tests were read from ignored inputs/ at that revision.

Ran sites-preview start against the v3 checkout with scripts/preview.mjs. Checked anonymous navigation, exact #3007, Demailly search (ten results), the differential equations graph (three books, two recommendations), the nine prerequisites of Allaire 2012, and the 390, 895 and desktop layouts.

With an in-memory fixture, created a reader profile without importing local goals. Saved a test notice with a domain, year and reference. Added Demailly 2016 as a recommendation, saved a reading goal, reloaded and verified six ordered books. Changed the link to essential and verified the two-book essential path. Edited the private subject of #3007 and compared the retained original and CSV row 17. Switched back to guest and confirmed zero matches for the private subject. The test did not use a production login. Ran sites-preview stop successfully.

### 2026-12-29 19:25:33 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node --check scripts/prepare-inputs.mjs
SUCCESS
```

### 2026-12-29 19:25:33 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ bash scripts/build.sh
Worker assembled with 18 client assets and schema migrations.
SUCCESS
```

### 2026-12-29 19:25:33 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node scripts/validate-artifact.mjs
Artifact is valid ESM and exports default.fetch
SUCCESS
```

### 2026-12-29 19:25:34 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ npm test
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> test
> node scripts/test.mjs && node scripts/test-explorer.mjs && node scripts/test-account.mjs

{"books":2310,"citations":3211,"links":22,"essential":8,"recommended":14,"reachablePairs":53,"depth":5,"linkedBooks":22,"missingSubject":1655,"tests":"PASS"}
PASS: complete catalogue, field search, groups, record rendering and edition isolation
PASS: 3,211 citations and linked CSV paths in pinned work tree
PASS: all 68 reachability pairs identical to the PostgreSQL book_closure view
PASS: both directions and scopes, 968 pairs of goals, local progress and export
PASS: personal books, changes, save filters, escaped notes, official and private provenance
PASS: 427 directed layouts, no overlapping cards or links obscured by unrelated books
PASS: public assets, signed-out access, registration, request origin, two-account isolation, stale revisions
PASS: book saves, create, update, revert, private relationships, duplicate and cycle rejection, synced reading plan
PASS: deletion affects only the matching private book and references
SUCCESS
```

### 2026-12-29 19:28:46 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ bash scripts/build.sh
Worker assembled with 18 client assets and schema migrations.
SUCCESS
```

### 2026-12-29 19:28:46 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node scripts/validate-artifact.mjs
Artifact is valid ESM and exports default.fetch
SUCCESS
```

### 2026-12-29 19:28:47 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node scripts/test-account.mjs
PASS: fresh HTML and consistent versioning of all stylesheet, module and data URLs
PASS: public assets, signed-out access, registration, request origin, two-account isolation, stale revisions
PASS: book saves, create, update, revert, private relationships, duplicate and cycle rejection, synced reading plan
PASS: deletion affects only the matching private book and references
SUCCESS
```

### 2026-12-29 19:29:32 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ npm test
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> test
> node scripts/test.mjs && node scripts/test-explorer.mjs && node scripts/test-account.mjs

{"books":2310,"citations":3211,"links":22,"essential":8,"recommended":14,"reachablePairs":53,"depth":5,"linkedBooks":22,"missingSubject":1655,"tests":"PASS"}
PASS: complete catalogue, field search, groups, record rendering and edition isolation
PASS: 3,211 citations and linked CSV paths in pinned work tree
PASS: all 68 reachability pairs identical to the PostgreSQL book_closure view
PASS: both directions and scopes, 968 pairs of goals, local progress and export
PASS: personal books, changes, save filters, escaped notes, official and private provenance
PASS: 427 directed layouts, no overlapping cards or links obscured by unrelated books
PASS: fresh HTML and consistent versioning of all stylesheet, module and data URLs
PASS: public assets, signed-out access, registration, request origin, two-account isolation, stale revisions
PASS: book saves, create, update, revert, private relationships, duplicate and cycle rejection, synced reading plan
PASS: deletion affects only the matching private book and references
SUCCESS
```

### 2026-12-29 · Release compatibility check

On the first visit to the custom domain after the Worker migration, a cached page lacked the new personal library section. The current module reported an error while setting its hidden property. A reload worked and the live GitHub check verified checkpoint 324 with step 325. Retested using the separate development fixture in scripts/preview.mjs, started by sites-preview. The client now restores missing library markup and styling on initial load. Verified navigation to Mes livres from the old HTML without reloading. The build pins all module, CSS and JSON requests to the same asset revision. Stopped the local preview.
