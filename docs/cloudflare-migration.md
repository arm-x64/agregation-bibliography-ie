# Cloudflare migration: staging first

## Verify isolation before the next checkpoint

### Active configuration after checkpoint 330

Both custom domains use `agregation-bibliography-ie` with `DB` bound to
`invariant-bibliography-production` in the EU. The staging Worker uses
`invariant-bibliography-staging` and a separate database of the same name.
The Workers Builds production command is `wrangler deploy --dry-run`.
Keep it in validation mode. The root preview configuration has no production
binding and must never be used for a live deploy.

On 1 January 2027 the [read-only inventory](https://github.com/arm-x64/agregation-bibliography-ie/actions/runs/53146665502)
found no production DB on any of 18 deployed versions and only the staging D1.
The active version matched the independent Cloudflare build of `main`.
[Changing the build command](https://github.com/arm-x64/agregation-bibliography-ie/actions/runs/53146797532)
preserved the active Worker version and preview configuration.
The [one-time initialization](https://github.com/arm-x64/agregation-bibliography-ie/actions/runs/53147078876)
created the dedicated production database, applied migrations 0000 and 0001,
verified four empty application tables and foreign keys, checked the candidate
binding and deployed 330. No staging data was copied. The initialization script
is deliberately excluded from the regular release process.

### Routine checks and recovery

1. Require the current manifest on `main`, an unchanged staging projection and
   the same custom-domain Worker for both hosts. Confirm the production build
   command still ends in `--dry-run` before changing the build configuration.
2. To inspect the active bindings after a local build, supply the Cloudflare
   account and token privately and run the following read-only check.

   ```sh
   node --input-type=module <<'JS'
   import {checkProduction} from './.github/promotion/deploy.mjs'
   await checkProduction()
   console.log('Verified distinct Workers and D1 databases')
   JS
   ```

3. Use [manual promotion](../README.md#promote-a-staged-catalogue) on the current
   `main` revision. Even when both hosts already match, the workflow checks
   Cloudflare access and isolation without writing. Verify the live resources
   with `EXPECTED_CHECKPOINT=330 node .github/promotion/check.mjs --verify`
   using the actual checkpoint number.
4. If the production binding disappears, stop deployment. Identify the last
   known good active version and confirm the dedicated database ID in Cloudflare.
   Restore the existing binding after verifying the schema and traffic target.
   Never substitute staging D1 or rerun the empty-database initialization.

The notes below record the initial migration plan and its assumptions.

## Scope and safety

This branch prepares an isolated Cloudflare Workers + D1 staging deployment.
It does **not** change Infomaniak DNS, ChatGPT Sites, the production domain,
or any production database. The production cutover remains blocked until the
data and identity gates below are completed and verified.

## GitHub Actions configuration

Create the GitHub Actions environment `cloudflare-staging` and configure:

- Secret `CLOUDFLARE_API_TOKEN`: scoped to Workers Scripts edit and D1 edit for
  the target Cloudflare account.
- Variable `CLOUDFLARE_ACCOUNT_ID`: target account ID.
- Variable `CF_STAGING_D1_DATABASE_ID`: ID of a newly created, empty staging D1 database.

The two staging workflows and manual production promotion use the same GitHub Actions concurrency group `invariant-staging-deploy` through live verification. Pending runs queue without interrupting an active migration.

- **Sync latest bibliography catalogue** runs every 15 minutes on the default branch and can be run manually. It reads `catalogue-latest.json`, checks the archive SHA-256, restores the PostgreSQL 17 dump in an isolated container, compares all table fingerprints, regenerates `client/catalogue.json`, `client/graph.json` and the SQL closure fixture, then runs the full regression suite. It commits only changed projections. Every successful sync checks staging, even when Git has no changes. A push with the workflow token does not trigger a second push workflow.
- **Deploy Cloudflare staging** runs for source-code changes on `main` or manually. It reruns CI, applies additive Drizzle migrations and deploys the isolated staging Worker.

Only `main` can deploy. Both workflows reject stale deployment inputs before D1 if `main` has moved to different inputs.

After a successful push and failed deployment, the next sync retries if the deployed revision or either JSON asset differs from the validated build. An exact match skips configuration, migrations and deployment, including after a lost deployment acknowledgement. The probe fails without deploying on HTTP errors, malformed replies, a newer deployed checkpoint or a changed upstream release. Review the failing step or rerun **Sync latest bibliography catalogue** on `main`. The post-deployment check still retries until the live publication and both assets match or the retry limit is reached.

Staging URL: `https://invariant-bibliography-staging.cloudflare-broadside020.workers.dev`. It does not attach a custom domain or change `invariant.fun`.

## Mandatory production cutover gates

### 1. Existing private data

The current ChatGPT Sites Worker receives its D1 binding from the hosting
platform. This repository does not contain an export of that managed database.
The new Cloudflare D1 database is independent and empty. Do not point production
traffic at it until a complete, encrypted export/import has been performed and
verified for:

- `reader_libraries` (including every revision and private book/edge/plan);
- `reader_login` (password verifiers, salts and KDF versions);
- `reader_session` (sessions should normally be invalidated at cutover);
- `request_budget` (short-lived throttling state need not be migrated).

Never commit database exports, password verifiers, salts, session tokens or
reader content to Git. Transfer them through an encrypted, access-controlled
migration channel. Compare row counts, owners, library IDs, revisions and
canonical data hashes before cutover.

### 2. ChatGPT identity

The existing Sites host injects `oai-authenticated-user-id` and
`oai-authenticated-user-email` headers and handles the ChatGPT sign-in,
callback and sign-out routes. Those headers and routes are platform-managed;
a standalone Cloudflare Worker will not receive them automatically.

The independent username/password flow is implemented in this repository,
but ChatGPT sign-in is **not yet portable**. Before production cutover, implement
and test a supported OAuth/OIDC identity flow or retain an identity bridge.
Do not silently remove ChatGPT sign-in or reassign existing ChatGPT-owned
libraries.

### 3. Application release data

The frontend serves generated `client/catalogue.json` and `client/graph.json` projections. The stable upstream manifest records the checkpoint, source commit, archive path, SHA-256, fingerprint file and expected book count. The sync job verifies the archive and all database fingerprints after PostgreSQL 17 restoration, regenerates both projections and the closure fixture, and smoke-tests the live staging Worker against the manifest checkpoint. No archive is restored directly by the browser.

### 4. Domain and DNS

The domain currently points to ChatGPT Sites. Keep the existing Infomaniak DNS
records unchanged during staging. For a Cloudflare Workers custom domain, the
zone must be onboarded and the required DNS/zone configuration completed.
Schedule that separately after staging, data migration, identity validation,
and rollback rehearsal. Do not delete the ChatGPT Sites verification records
until the cutover is complete and the old site is no longer needed.

## Rollback

Before cutover, retain the ChatGPT Sites deployment and its managed D1 data.
A rollback consists of restoring the existing DNS target and verifying the
original site. Never use a destructive D1 migration as a rollback strategy.
