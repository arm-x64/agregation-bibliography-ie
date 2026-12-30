// Test-only adapter for D1 prepared statements and atomic batches.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
export function database(){
  const db=new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys=ON');
  for(const name of readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort()){
    db.exec(readFileSync('drizzle/'+name,'utf8'));
  }
  return {prepare(sql){
    const statement=db.prepare(sql);
    return {bind(...args){return {first:async()=>statement.get(...args)??null,
      run:async()=>({meta:statement.run(...args)}),execute:()=>({meta:statement.run(...args)})}}};
  },async batch(statements){
    db.exec('BEGIN');
    try{const results=statements.map(s=>s.execute());db.exec('COMMIT');return results}
    catch(err){db.exec('ROLLBACK');throw err}
  },close:()=>db.close()};
}
