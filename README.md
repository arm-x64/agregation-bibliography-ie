# Agrégation · Bibliothèque

Public catalogue with optional private libraries. The site source is maintained separately from
[arm-x64/agregation-bibliography on main](https://github.com/arm-x64/agregation-bibliography/tree/main).
The explorer reads that project without changing it.

## Provenance and reading order

- Sync, the Worker and manual promotion discover releases only through
  [main](https://github.com/arm-x64/agregation-bibliography/blob/main/catalogue-latest.json).
  Archives, fingerprints, SQL and citations stay pinned to `source_commit`.
  The original 330 pin `fb4966cf` remains reachable on `work` after the grouped
  merge. Keep it unchanged. See the [upstream release checks](https://github.com/arm-x64/agregation-bibliography/blob/main/docs/catalogue_guide.md#publish-from-main).
- [The release manifest](inputs/catalogue-latest.json) pins the archive, SHA-256, book count and source revision.
  Checkpoint 458 contains 2,320 records, 2,256 classified subjects, 796 recorded ISBNs, 1,273 publication years, 837 edition labels and 3,221 source links. General mathematics is grouped separately from the 64 unresolved records. The six editions added in step 326 cite
  `data/review/ouvrages-candidats-325.csv`. The four added in step 329 cite `data/review/editions-329.csv`.
- `scripts/prepare-exports.py` specializes the two historical SQL templates for the pinned release.
  Each citation keeps its import ID, original filename and data row number. Grouped filters match recorded subjects.
- `client/graph.json` and `client/catalogue.json` come from the same verified restore.
  Step 338 extended the graph with differential forms, algebraic topology and Riemann surfaces. The graph is unchanged in the metadata-only steps 339–458 and covers 79 editions with
  107 direct links (50 essential and 57 recommended), 267 reachable pairs and a maximum depth of 6.
  The roadmap’s 316 vertices and 104 edge elements describe topics. Only the edition-level
  relationships from public.dependency enter this graph.
- The [graph explorer](https://invariant.fun/#graphe) opens with one diagram per study guide.
  A book can appear in several guides. Each link appears once. Use **Réseau complet**
  to trace paths across guides, **Liste** to read the links in order, or **Chercher un ouvrage**
  to isolate a book’s direct prerequisites and successors in the current selection.
- Arrows point from prerequisite_id to book_id. A topological traversal includes each
  prerequisite once and keeps the selected goals in order whenever possible. A missing
  relation remains undocumented. The order can include optional recommendations.
- Both versioned data resources are retrieved on page load. The version dialog can check
  the public GitHub manifest on demand. The sync job verifies the archive, restores it on
  PostgreSQL 17 and compares the fingerprints before publishing the tested projections.
- The jacket artwork is illustrative. DM Sans and Lora are bundled with OFL licenses.

## Promote a staged catalogue

Production uses the Worker `agregation-bibliography-ie` with its dedicated EU
D1 database `invariant-bibliography-production`. Cloudflare Workers Builds
validates `main` with `wrangler deploy --dry-run`. Keep that command in
dry-run mode to prevent a push from bypassing the manual workflow or dropping
the production binding. See the [isolation and recovery checks](docs/cloudflare-migration.md#verify-isolation-before-the-next-checkpoint).

Wait for successful sync and check that staging reports `publicationBranch: "main"`
and the expected deployed checkpoint, step and source commit at `/api/publication`.
Run [Promote catalogue to production](.github/workflows/promote-catalogue.yml) manually
on `main` with the exact checkpoint in the committed manifest.

```sh
gh workflow run promote-catalogue.yml --ref main -f checkpoint="$(node -p "require('./inputs/catalogue-latest.json').checkpoint")"
```

The scheduler targets staging. Promotion shares the staging queue and reuses the
[sync validation action](.github/actions/validate-catalogue/action.yml). It checks the
archive SHA-256, regenerates the catalogue, graph, fingerprints and SQL closure on
PostgreSQL 17, runs the tests and requires a clean diff. It never pushes projections.
Run `node .github/promotion/test.mjs` after the build for the offline promotion tests.

The workflow checks the upstream manifest, live staging and both **invariant.fun** and
**www.invariant.fun**. It compares deployed versions separately from the upstream version
reported by `/api/publication`. Matching production data and client revision skip all
Cloudflare writes. A read-only check still validates the production token, both
custom domains, active versions and distinct D1 bindings. If the public Worker
has no binding, the workflow stops and reports diagnostic flags from the Worker
settings, script and zone routes where readable. No script contents, binding IDs
or route patterns are printed. Only two identical, older production projections can advance.
A newer version, conflicting data at the same checkpoint, failed probe or stale dispatch
blocks promotion. Resolve the discrepancy and start a fresh run on current `main`.

Before each staging migration and deployment, both workflows check the
Cloudflare custom domains, active versions and D1 bindings in read-only mode.
If the domains point at staging, a database is shared, or the API cannot
confirm isolation, the workflow stops before writing. Keep the public Worker
and its DB intact. Use a separate staging service and DB before retrying.
The staging token needs read access to these Worker resources.

Configure the `cloudflare-production` GitHub environment for `main` with the
`CLOUDFLARE_ACCOUNT_ID` variable and `CLOUDFLARE_API_TOKEN` secret. The token must
read Worker domains and active versions for both services and publish production
Worker versions and deployments. The workflow never calls D1 or changes DNS.
It discovers the existing Worker behind both custom domains, requires one active
version per service and a single distinct `DB` D1 binding on each. It copies the
active production database ID into the candidate and checks it before and after the
traffic switch. It does not use the preview configuration in `wrangler.jsonc`.
Apply any required schema changes separately before promoting a new Worker.

After deployment both domains must serve the expected catalogue and graph byte for byte
and the built home page. Verification retries six times in total. If the check fails,
inspect the live versions and rerun after propagation. There is no automatic rollback.

## Accounts

Guests browse publicly and retain their plan in browser storage. The standalone Worker
on the public domains and workers.dev ignores user-supplied platform identity
headers. Sign in there using a username and password. ChatGPT sign-in and
sign-out require a hosting platform with a trusted identity proxy. The two sign-in methods
always have separate identities, including when a display name is identical. Either
registration form can optionally import the guest plan. D1 stores a revisioned library
document per owner, with optimistic concurrency checks and a 950,000 byte limit.

Password accounts use a case-insensitive ASCII handle and a distinct random owner ID.
Signup creates the account, library and session in one D1 batch. The Worker stores a
24-byte random per-account salt and a verifier. Version 1 uses six sequential 100,000
iteration PBKDF2-HMAC-SHA-256 stages with distinct salt prefixes for the Workers runtime,
then Web Crypto HMAC verification. The login cookie is host-only, HttpOnly, SameSite=Lax
and Secure. Sessions last seven days. Only the digest of each random token is stored.
Sign-out revokes the active token. Login and registration requests are rate limited.
Account writes use same-origin JSON requests with a custom header. There is no email
collection or recovery service for username accounts. Do not lose the password.

Edits to catalogue books and links are private overrides with a restore action. User-created
books and relationships are identified separately. Deleting a personal book removes its
plan entries and its personal links. The server rejects duplicate edges, unknown IDs,
self-references and cycles across the combined graph. Personal edits never reach GitHub.

## IMT availability API

Every lookup goes through the site's server. It requests structured data without
forwarding viewer credentials, account contents or cookies. The OPAC remains a link
for human verification. Its HTML is never fetched by the application.

- `GET /api/koha?isbn=9782100493364` accepts a single ISBN-10 or ISBN-13.
- `GET /api/koha?title=Analyse%20fonctionnelle` accepts a title up to 240 characters.
- The UI sends a same-origin `POST /api/koha` with `X-Bibliotheque: 1` and JSON
  `{"field":"title","value":"Analyse fonctionnelle"}` or `{"field":"isbn","value":"9782100493364"}`.
  This keeps the entered term out of the site's URL. Only use GET for public terms.
- The response includes `source`, `koha`, `checkedAt`, `catalogueUrl`, `more`, `empty` and `records`.
  Each record has a title, edition, public identifier and copies with location, call
  number and status. Koha record IDs and Sudoc PPNs have independent namespaces.
  No results from either service are written into the catalogue or private libraries.
- Invalid inputs return 400 or 422. Calls are limited to 25 per minute per network key
  (429). If neither service can supply a reliable result, the endpoint returns 502.
  A valid empty Sudoc result describes only the scoped Sudoc holdings.
- The primary source is the [Koha public items API](https://api.koha-community.org/)
  on the [IMT catalogue](https://catalogue-bibliotheques.imt.fr/). It searches embedded
  bibliographic data and checks the match before displaying a copy. Only a positive
  availability signal warrants “Disponible”. An item barcode is never an ISBN.
- If there is no usable match, the second source is [ABES Sudoc SRU](https://abes.fr/reseau-sudoc/reutiliser-les-donnees-sudoc/service-sru/).
  The UNIMARC search uses ISB or MTI with the RCR filters for
  [Brest](https://ccfr.bnf.fr/portailccfr/ark:/16871/0028699) (290192306),
  [Nantes](https://ccfr.bnf.fr/portailccfr/ark:/16871/0028810) (441092314) and
  [Rennes](https://ccfr.bnf.fr/portailccfr/ark:/16871/00212409) (350512301).
  Copy locations and call numbers come from 930$b and 930$a. A Sudoc holding
  says nothing about checkout status, so `status` remains `null`.
- See [IMT Atlantique's resource page](https://www.imt-atlantique.fr/fr/campus/bibliotheques/ressources-documentaires)
  and the [Koha search form](https://koha-community.org/manual/25.05/en/html/extending_koha.html#koha-search-on-your-site)
  for the direct catalogue links.

## Build and verification

Use Node.js 24 and Bash. No external runtime packages are required.

```sh
bash scripts/build.sh
node scripts/validate-artifact.mjs
npm test
node .github/promotion/test.mjs
```

The standalone Worker bundles only the public resources in `client/`, the server code in
`worker/` and its release configuration. D1 migrations are in `drizzle/`. Keep the existing
DB binding and append migrations. Local tests run the same Worker against an isolated SQLite
adapter. Only the development server has viewport and example-reader facilities.
No simulated identity or preview route is included in the deployed Worker.

To regenerate the projections locally on Linux, provide a verified checkout of the upstream
`main` branch, PostgreSQL 17 and a free loopback port 55438. Run as an unprivileged user.
The runner retains its private reports and stopped test cluster under ignored `inputs/`.

```sh
bash scripts/project-release.sh /path/to/agregation-bibliography /usr/lib/postgresql/17/bin
npm run build && npm run validate && npm test
```

The test suite compares the entire
reachability relation to the independently exported PostgreSQL closure when present.
See `logs/metadata/explorer-v3.md` and `logs/metadata/explorer-auth.md` for verification history.
The password regression registers users against isolated SQLite, revokes sessions, signs in
again and compares the library and computed plan. Koha and Sudoc tests use synthetic JSON and XML. The results are in `logs/metadata/explorer-api.md`.
