// Read the pinned commit without switching branches or writing to the upstream checkout.
import {execFileSync} from 'node:child_process';
import {writeFileSync,mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
const repo=process.argv[2];
if(!repo)throw Error('Usage: node scripts/prepare-inputs.mjs /path/to/agregation-bibliography');
const ref='f56fb6fe8188a51cc9ff9bed09769e7503484c82';
const git=(...args)=>execFileSync('git',['-C',repo,...args],{maxBuffer:6e6});
const files=git('ls-tree','-r','--name-only','-z',ref).toString().split('\0').filter(Boolean);
const selected=files.filter(p=>/^(?:AGENTS\.md|README\.md|docs\/(?:database_design|325_differential_equations)\.md|logs\/metadata\/325_execution\.md|scripts\/bash\/(?:export_metadata_checkpoint_324|restore_32[45]_test)\.sh|scripts\/review\/roadmap(?:_differential_equations)?\.py|scripts\/tests\/32[45]_dependency_cycles\.sql|sql\/data\/(?:32[1-4]_dependencies\.inc|325_[\w.]+)|sql\/10_validate_database\.sql|sql\/diagnostics\/(?:verify_324_catalogue|reviewed_catalogue_fingerprints)\.sql|data\/drawio\/mathematics-roadmap\.drawio|dump\/agregation-enriched-2310-324\.(?:dump|dump\.sha256|fingerprints\.txt))$/.test(p));
for(const path of selected){
  const dest='inputs/'+(path.endsWith('.dump')?'catalogue.dump':path);
  mkdirSync(dirname(dest),{recursive:true});
  writeFileSync(dest,git('show',ref+':'+path));
}
writeFileSync('inputs/source-files.json',JSON.stringify(files.filter(f=>/^data\/csv(_repaired)?\//.test(f))));
console.log('Prepared '+selected.length+' pinned files under inputs/ for an isolated restore.');
