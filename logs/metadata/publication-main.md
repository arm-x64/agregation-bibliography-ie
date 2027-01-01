# Vérification du changement de branche de publication

## 2027-01-01 08:42:15 UTC+01 · SUCCESS

Test local de la branche main de l’explorateur sur la base
98cc24f2cbd89b0f90f26df22f7cee672dd58217, après intégration des guides.
Le [journal des données](https://github.com/arm-x64/agregation-bibliography/blob/03d75dfdb063fad44b5985170cf2ce7a09ff2ba8/logs/metadata/publication_main.md)
détaille la restauration PostgreSQL 17.12 et les premières vérifications.

`npm run build && npm run validate && npm test && node .github/promotion/test.mjs`

Code 0. scripts/build.sh et scripts/bundle.mjs ont assemblé 20 ressources,
scripts/validate-artifact.mjs a validé le module. scripts/test-checkpoint.mjs,
scripts/test.mjs, scripts/test-explorer.mjs, scripts/test-account.mjs,
scripts/test-access.mjs et scripts/test-koha.mjs ont réussi. Les 90 couples
correspondent à la fermeture SQL, les 38 liens publics et leurs substitutions
conservent leurs guides, 630 dispositions du graphe vérifiées. Six tests de
promotion réussis hors ligne. Avertissement de configuration npm http-proxy.
Les erreurs de services bibliographiques sont simulées, tout comme Cloudflare.

Les réponses publiques des deux domaines avant bascule ont donné les mêmes
SHA-256 pour /api/publication et /, respectivement
`e4a6cb9995c19c35a3cb7638ecd8b41825332344da7d934f7939e4dcb808a173` et
`4d769b44a71337f895eb5afc151e326525587c2b3ae6bb1a60a6dfc885cd43b2`.
Les deux autres empreintes de transition sont celles des projections restaurées
et vérifiées en production dans le journal des données.

## 2027-01-01 08:45:07 UTC+01 · SUCCESS

Le [déploiement staging nº 16](https://github.com/arm-x64/agregation-bibliography-ie/actions/runs/53108485272)
du commit 3bb8ee62 a signalé qu’aucune migration D1 ne restait à appliquer.
Après son exécution, les trois hôtes ont retourné publicationBranch=main,
le même 330 et la même nouvelle page. Aucune promotion manuelle observée
sur ce commit. Suppression du cas transitoire pour l’ancien Worker.
Depuis ie, `node scripts/test-checkpoint.mjs && node .github/promotion/test.mjs`.
Code 0, tests de reprise et 7 scénarios hors ligne réussis, dont le refus
des domaines publics sur staging et de D1 partagée avant écriture.
