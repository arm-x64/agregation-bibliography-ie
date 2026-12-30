
### 2026-12-30 10:37:15 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node scripts/test-koha.mjs
PASS: 556 checked ISBNs, 1,754 title defaults, ISBN-10 X, checksum and URL encoding
IMT API koha ok records=1 locations=4
IMT API koha ok records=1 locations=1
IMT API koha ok records=1 locations=1
PASS: public Koha REST filters, ISBN-10/13, grouped editions, availability signals, no fabricated due date
IMT API koha non-api
IMT API sudoc ok records=1 locations=3
IMT API koha ok records=0 locations=0
IMT API sudoc ok records=0 locations=0
IMT API koha unconfirmed-match
IMT API sudoc ok records=0 locations=0
IMT API koha http-403
IMT API sudoc sru-envelope
IMT API koha http-403
IMT API sudoc sru-diagnostic
IMT API koha http-403
IMT API sudoc non-api
IMT API koha http-403
IMT API sudoc redirect
PASS: SRU fallback, RCR, edition checks, escaped data, no loan status inferred, service failures distinct from empty results
SUCCESS
```

### 2026-12-30 10:37:32 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ bash scripts/build.sh
Worker assembled with 20 client assets and schema migrations.
SUCCESS
```

### 2026-12-30 10:37:32 UTC · development · catalogue 324 et étape 325 · f56fb6f

```
$ node scripts/validate-artifact.mjs
Artifact is valid ESM and exports default.fetch
SUCCESS
```

### 2026-12-30 10:37:33 UTC · development · catalogue 324 et étape 325 · f56fb6f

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
IMT API koha ok records=1 locations=4
IMT API koha ok records=1 locations=1
IMT API koha ok records=1 locations=1
PASS: public Koha REST filters, ISBN-10/13, grouped editions, availability signals, no fabricated due date
IMT API koha non-api
IMT API sudoc ok records=1 locations=3
IMT API koha ok records=0 locations=0
IMT API sudoc ok records=0 locations=0
IMT API koha unconfirmed-match
IMT API sudoc ok records=0 locations=0
IMT API koha http-403
IMT API sudoc sru-envelope
IMT API koha http-403
IMT API sudoc sru-diagnostic
IMT API koha http-403
IMT API sudoc non-api
IMT API koha http-403
IMT API sudoc redirect
PASS: SRU fallback, RCR, edition checks, escaped data, no loan status inferred, service failures distinct from empty results
npm notice
npm notice New major version of npm available! 11.21.3 -> 12.2.3
npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.2.3
npm notice To update run: npm install -g npm@12.2.3
npm notice
SUCCESS
```
