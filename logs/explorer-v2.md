
### 2026-12-29 14:45:49 UTC · development · catalogue 324 · f935da8

```
$ bash scripts/check-snapshot.sh
inputs/catalogue.dump: OK
pg_restore (PostgreSQL) 17.12 (Debian 17.12-0+deb13u1)
waiting for server to start.... done
server started
2310|22|8|2288|3082|0
Mathematics|AVAILABLE|563
Mathematics|COUNT_UNKNOWN|1
Mathematics|MUST_BUY|1746
Matched all 23 PostgreSQL fingerprints
Verified byte-for-byte match with dist/catalogue.json
b057e1d96c25c950f5db9b54a35a089ec1505fb26368301747eb31e9bc67e83b  dist/catalogue.json
waiting for server to shut down.... done
server stopped
SUCCESS
```

### 2026-12-29 14:51:59 UTC · development · catalogue 324 · f935da8

```
$ node scripts/test.mjs
{"books":2310,"citations":3211,"links":22,"essential":8,"recommended":14,"reachablePairs":53,"depth":5,"linkedBooks":22,"missingSubject":1655,"tests":"PASS"}
SUCCESS
```

### 2026-12-29 14:52:00 UTC · development · catalogue 324 · f935da8

```
$ node --check dist/app.js
SUCCESS
```

### 2026-12-29 14:52:00 UTC · development · catalogue 324 · f935da8

```
$ node --check dist/views.mjs
SUCCESS
```

### 2026-12-29 14:52:00 UTC · development · catalogue 324 · f935da8

```
$ node --check dist/graph.mjs
SUCCESS
```

### 2026-12-29 14:52:00 UTC · development · catalogue 324 · f935da8

```
$ node --check dist/ui.mjs
SUCCESS
```

Local browser preview (development) · first load failed to draw graph nodes because ui.mjs lacked the nameCase import. Corrected the import and added rendering checks.

### 2026-12-29 14:58:36 UTC · development · catalogue 324 · f935da8

```
$ node scripts/test-explorer.mjs
PASS: complete catalogue, field search, groups, record rendering and edition isolation
PASS: 3,211 citations and linked CSV paths in pinned work tree
PASS: all 53 reachability pairs identical to the PostgreSQL book_closure view
PASS: both directions and scopes, 968 pairs of goals, local progress and export
PASS: 385 directed layouts, no overlapping cards or links obscured by unrelated books
SUCCESS
```

### 2026-12-29 · Browser checks on the local preview

- Searched for Haim Brezis, checked the seven results and compared the 1987 Masson edition with no prerequisites against notice 3007. Verified that the latter cites the source CSV and row 17.
- Filtered to Analyse numérique (21 records), then to the author Allaire and books with links. The sole result was 2993.
- Traversed essential prerequisites, opened Tisseron and inspected its successors, then opened the explanations for a global link. Checked the seven prerequisites of 526.
- Combined Brézis and Rudin. With recommendations, the ordered IDs were 1693, 1349, 1487, 3007, 1629. Essential-only kept 1349, 1487, 3007, 1629. Verified download and persistence across a reload.
- Inspected desktop, tablet and phone layouts. The link from Briane and Pagès to Brézis passed behind Tisseron in the analysis group. Changed the diagram layout, added regression checks across seven viewport sizes, and visually confirmed the corrected connection.

### 2026-12-29 15:00:44 UTC · development · catalogue 324 · f935da8

```
$ node scripts/test.mjs
{"books":2310,"citations":3211,"links":22,"essential":8,"recommended":14,"reachablePairs":53,"depth":5,"linkedBooks":22,"missingSubject":1655,"tests":"PASS"}
SUCCESS
```

### 2026-12-29 15:00:45 UTC · development · catalogue 324 · f935da8

```
$ node scripts/test-explorer.mjs
PASS: complete catalogue, field search, groups, record rendering and edition isolation
PASS: 3,211 citations and linked CSV paths in pinned work tree
PASS: all 53 reachability pairs identical to the PostgreSQL book_closure view
PASS: both directions and scopes, 968 pairs of goals, local progress and export
PASS: 385 directed layouts, no overlapping cards or links obscured by unrelated books
SUCCESS
```

### 2026-12-29 15:00:49 UTC · development · catalogue 324 · f935da8

```
$ node --check dist/app.js
SUCCESS
```
