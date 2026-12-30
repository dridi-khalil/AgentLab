import {readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {tasks,grade} from './tasks.mjs'

const files=process.argv.slice(2)
if(files.length<1) throw Error('Pass one or more complete development run directories')
const dev=tasks.filter(t=>t.split==='development')
let reference
const results=files.map(dir=>{
  const read=name=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'))
  const m=read('manifest')
  const fingerprint=[m.config,m.digest,m.data,m.chrome,m.hashes['tasks.mjs'],m.hashes['workspace.html'],m.hashes['site.mjs']]
  reference??=fingerprint
  assert.deepEqual(fingerprint,reference,'Incompatible benchmark inputs')
  assert.deepEqual(m.tasks,dev.map(t=>t.id),'Incomplete or non-development manifest')
  const rows=dev.map(t=>{
    const r=read(t.id)
    assert.equal(r.id,t.id)
    assert.equal(r.goal,t.goal)
    if(r.outcome!=='error') assert.equal(grade(t,r.finished,r.receipts),r.outcome)
    return {id:t.id,domain:t.domain,goal:r.goal,outcome:r.outcome,ms:r.ms,tokens:r.input+r.output,
      steps:r.steps.map(s=>s.action??'Error'),receipts:r.receipts}
  })
  const successes=rows.filter(r=>r.outcome==='success')
  console.log(dir,m.variant,successes.length,rows.length,
    Object.fromEntries(['shop','booking','dashboard'].map(d=>[d,successes.filter(r=>r.domain===d).length])),
    Object.fromEntries([...new Set(rows.map(r=>r.outcome))].map(key=>[key,rows.filter(r=>r.outcome===key).length])))
  return {name:m.variant,model:m.config.model,rows}
})
const html=readFileSync(new URL('report.html',import.meta.url),'utf8')
writeFileSync('runs/comparison.html',html.replace('/*DATA*/',()=>JSON.stringify(results).replaceAll('<','\\u003c')))
