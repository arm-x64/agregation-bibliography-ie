
### 2026-12-30 09:06:01 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ bash scripts/build.sh
Worker assembled with 18 client assets and schema migrations.
SUCCESS
```

### 2026-12-30 09:06:01 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node scripts/test-access.mjs
PASS: password registration, validation, duplicate handling, salted credentials and independent ChatGPT accounts
PASS: saved edition, private book, edited prerequisite, goal order, read progress, logout, reauthentication and expiry
PASS: account rate limits, two sign-in and sign-out options
SUCCESS
```

### 2026-12-30 09:07:57 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node scripts/test-koha.mjs
PASS: 556 checked ISBNs, 1,754 title defaults, ISBN-10 X, checksum and URL encoding
PASS: simulated Koha results, copy statuses, restricted access, detail redirect, no hits, unexpected HTML, HTTP errors and redirect restrictions
SUCCESS
```

### 2026-12-30 09:07:57 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node scripts/validate-artifact.mjs
Artifact is valid ESM and exports default.fetch
SUCCESS
```

### 2026-12-30 09:07:57 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ npm test
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> test
> node scripts/test.mjs && node scripts/test-explorer.mjs && node scripts/test-account.mjs && node scripts/test-access.mjs && node scripts/test-koha.mjs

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
PASS: password registration, validation, duplicate handling, salted credentials and independent ChatGPT accounts
PASS: saved edition, private book, edited prerequisite, goal order, read progress, logout, reauthentication and expiry
PASS: account rate limits, two sign-in and sign-out options
PASS: 556 checked ISBNs, 1,754 title defaults, ISBN-10 X, checksum and URL encoding
PASS: simulated Koha results, copy statuses, restricted access, detail redirect, no hits, unexpected HTML, HTTP errors and redirect restrictions
npm notice
npm notice New major version of npm available! 11.21.3 -> 12.2.3
npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.2.3
npm notice To update run: npm install -g npm@12.2.3
npm notice
SUCCESS
```

### 2026-12-30 09:09:35 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ bash scripts/build.sh
Worker assembled with 20 client assets and schema migrations.
SUCCESS
```

### 2026-12-30 09:09:35 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node scripts/validate-artifact.mjs
Artifact is valid ESM and exports default.fetch
SUCCESS
```

### 2026-12-30 09:09:36 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ npm test
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> test
> node scripts/test.mjs && node scripts/test-explorer.mjs && node scripts/test-account.mjs && node scripts/test-access.mjs && node scripts/test-koha.mjs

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
PASS: password registration, validation, duplicate handling, salted credentials and independent ChatGPT accounts
PASS: saved edition, private book, edited prerequisite, goal order, read progress, logout, reauthentication and expiry
PASS: account rate limits, two sign-in and sign-out options
PASS: 556 checked ISBNs, 1,754 title defaults, ISBN-10 X, checksum and URL encoding
Koha format de réponse inattendu Error
Koha HTTP 503
Koha accès indisponible Error
Koha accès indisponible Error
PASS: simulated Koha results, copy statuses, restricted access, detail redirect, no hits, unexpected HTML, HTTP errors and redirect restrictions
SUCCESS
```

### 2026-12-30 09:12:32 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ bash scripts/build.sh
Worker assembled with 20 client assets and schema migrations.
SUCCESS
```

### 2026-12-30 09:12:32 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node scripts/validate-artifact.mjs
Artifact is valid ESM and exports default.fetch
SUCCESS
```

### 2026-12-30 09:12:33 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ npm test
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> test
> node scripts/test.mjs && node scripts/test-explorer.mjs && node scripts/test-account.mjs && node scripts/test-access.mjs && node scripts/test-koha.mjs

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
PASS: password registration, validation, duplicate handling, salted credentials and independent ChatGPT accounts
PASS: saved edition, private book, edited prerequisite, goal order, read progress, logout, reauthentication and expiry
PASS: account rate limits, two sign-in and sign-out options
PASS: 556 checked ISBNs, 1,754 title defaults, ISBN-10 X, checksum and URL encoding
Koha unrecognized/search/1KB/<h1 Error
Koha HTTP 503
Koha upstream Error
Koha upstream Error
Koha verification/search/1KB/<title Error
PASS: simulated Koha results, copy statuses, restricted access, detail redirect, no hits, unexpected HTML, HTTP errors and redirect restrictions
SUCCESS
```
