# Agrégation · Bibliothèque

Public catalogue with optional private libraries. The site source is maintained separately from
[arm-x64/agregation-bibliography on work](https://github.com/arm-x64/agregation-bibliography/tree/f56fb6fe8188a51cc9ff9bed09769e7503484c82).
The explorer reads that project without changing it.

## Provenance and reading order

- The latest full PostgreSQL archive at this revision is checkpoint **324**, verified by SHA-256
  `e198b803878417fe62ea8c7fc3b206d59ff8adb8ea4ff663ffb9a9ed88171453`.
  Its unchanged JSON projection is `client/catalogue.json`, SHA-256
  `b057e1d96c25c950f5db9b54a35a089ec1505fb26368301747eb31e9bc67e83b`.
- `scripts/export.sql` preserves every public.book row and all 3,211 references with import IDs,
  CSV filenames and source row numbers. Book IDs identify 2,310 individual records.
  Grouped filters match only text in the 228 recorded subject labels. The 1,655 notices
  without a subject remain unclassified.
- `client/graph.json` is the graph after applying verified step **325** to 324, SHA-256
  `d944be01797134d3eca52364f53542631d37377207f4a83dab5947e952266399`.
  Step 325 adds the Lang → Demailly and Demailly → Allaire recommendations. It covers the
  same 22 editions as the prior graph. The combined graph contains 8 essential and
  16 recommended direct links, 68 reachable pairs and a maximum depth of 6.
  The roadmap’s 316 vertices and 104 edge elements describe topics. Only the edition-level
  relationships from public.dependency enter this graph.
- Arrows point from prerequisite_id to book_id. A topological traversal includes each
  prerequisite once and keeps the selected goals in order whenever possible. A missing
  relation remains undocumented. The order can include optional recommendations.
- Both versioned data resources are retrieved on page load. The version dialog can check
  the public GitHub work branch and archive inventory on demand. A newer branch does
  not replace a verified release until its data has been explicitly tested and republished.
- The jacket artwork is illustrative. DM Sans and Lora are bundled with OFL licenses.

## Accounts

Guests browse publicly and retain their plan in browser storage. The hosting platform owns
ChatGPT sign-in and sign-out. Site-issued IDs still identify those libraries. A second,
independent option creates a library with a username and password. The two sign-in methods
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
```

The standalone Worker bundles only the public resources in `client/`, the server code in
`worker/` and its release configuration. D1 migrations are in `drizzle/`. Keep the existing
DB binding and append migrations. Local tests run the same Worker against an isolated SQLite
adapter. Only the development server has viewport and example-reader facilities.
No simulated identity or preview route is included in the deployed Worker.

To independently verify the data, supply a read-only Git checkout containing the pinned
upstream commit and PostgreSQL 17 binaries. Run as an unprivileged user. The runner uses
a password-protected disposable cluster on loopback and retains reports in ignored inputs/.

```sh
node scripts/prepare-inputs.mjs /path/to/agregation-bibliography
PG_BIN=/usr/lib/postgresql/17/bin bash scripts/check-v3.sh bash scripts/replay-325.sh
bash scripts/check-v3.sh node scripts/test-explorer.mjs
```

The replay checks the roadmap, the archive checksum, all 23 baseline fingerprints,
a byte-for-byte export, preview and application of 325, validation of exact edges and cycles,
all 22 protected fingerprints and the rollback to 324. The test suite compares the entire
reachability relation to the independently exported PostgreSQL closure when present.
See `logs/metadata/explorer-v3.md` and `logs/metadata/explorer-auth.md` for verification history.
The password regression registers users against isolated SQLite, revokes sessions, signs in
again and compares the library and computed plan. Koha and Sudoc tests use synthetic JSON and XML. The results are in `logs/metadata/explorer-api.md`.
