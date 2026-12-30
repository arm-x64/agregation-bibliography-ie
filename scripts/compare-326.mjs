// Run from the explorer root against a checkout with the previous release.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const previous=JSON.parse(readFileSync(process.argv[2]));
const current=JSON.parse(readFileSync('client/catalogue.json'));
assert.equal(previous.version,325);
assert.equal(current.version,326);
assert.deepEqual(current.dependencies,previous.dependencies);
for(const [field,count] of [['books',2310],['sources',3211]]){
  assert.equal(previous[field].length,count);
  assert.deepEqual(current[field].filter(row=>row.book_id<=3204),previous[field]);
  const additions=current[field].filter(row=>row.book_id>3204);
  assert.deepEqual(additions.map(row=>row.book_id),[3205,3206,3207,3208,3209,3210]);
  for(const row of additions)assert.deepEqual(Object.keys(row),Object.keys(previous[field][0]));
  console.log(field,count,'unchanged, six additions with unchanged fields');
}
console.log(current.dependencies.length,'unchanged edges');
