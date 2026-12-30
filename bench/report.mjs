import {readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {tasks,grade} from './tasks.mjs'
import {diagnose} from './diagnose.mjs'
import {retrieve} from './memory.mjs'

const files=process.argv.slice(2)
if(files.length<1) throw Error('Pass one or more complete development run directories')
const dev=tasks.filter(t=>t.split==='development')
const hash=s=>createHash('sha256').update(s).digest('hex')
let reference,bankReference
const seen=new Set()
const results=files.map(dir=>{
  const read=name=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'))
  const m=read('manifest')
  assert.ok(!seen.has(m.variant),'Duplicate variant')
  seen.add(m.variant)
  const fingerprint=[m.protocol,m.config,m.digest,m.data,m.chrome,m.hashes['tasks.mjs'],m.hashes['workspace.html'],m.hashes['site.mjs']]
  reference??=fingerprint
  assert.deepEqual(fingerprint,reference,'Incompatible benchmark inputs')
  assert.deepEqual(m.tasks,dev.map(t=>t.id),'Incomplete or non-development manifest')
  assert.equal(m.data,hash(JSON.stringify(dev)))
  const bank=m.bankHash?read('bank'):null
  if(bank){
    bankReference??=m.bankHash
    assert.equal(bankReference,m.bankHash,'Mismatched banks')
    assert.equal(hash(JSON.stringify(bank,null,2)),m.bankHash)
  }
  const rows=dev.map(t=>{
    const r=read(t.id)
    assert.equal(r.id,t.id)
    assert.equal(r.goal,t.goal)
    assert.ok(r.steps.length<=m.config.maxCalls)
    if(r.outcome!=='error'){
      assert.equal(grade(t,r.finished,r.receipts),r.outcome)
      assert.equal(r.input,r.steps.reduce((n,s)=>n+s.inputTokens,0))
      assert.equal(r.output,r.steps.reduce((n,s)=>n+s.outputTokens,0))
      assert.ok(r.input<=m.config.maxInput && r.output<=m.config.maxGenerated)
      if(bank){
        assert.deepEqual(r.memory,retrieve(bank,t.goal,t.domain+'-'+(t.template+1)))
        for(const source of r.memory?.sources??[]){
          assert.ok(dev.some(other=>other.id===source.id && (other.domain!==t.domain||other.template!==t.template)))
        }
      }
    }
    return {...diagnose(r),id:t.id,domain:t.domain,goal:r.goal,outcome:r.outcome,ms:r.ms,tokens:r.input+r.output,
      checks:r.steps.filter(s=>s.kind==='verify' && s.raw && !r.error).map(s=>({...JSON.parse(s.raw),action:s.action})),
      calls:r.steps.length,plan:r.plan,recovery:r.recovery,error:r.error,workflow:r.memory?.workflow,
      sources:r.memory?.sources.map(s=>s.id),receipts:r.receipts,
      actions:r.steps.filter(s=>s.kind!=='plan').map(s=>s.rejected?'Blocked ('+s.action+')':s.action??'Error')}
  })
  const successes=rows.filter(r=>r.outcome==='success')
  console.log(dir,m.variant,successes.length,rows.length,
    Object.fromEntries(['shop','booking','dashboard'].map(d=>[d,successes.filter(r=>r.domain===d).length])),
    Object.fromEntries([...new Set(rows.map(r=>r.outcome))].map(key=>[key,rows.filter(r=>r.outcome===key).length])))
  return {protocol:m.protocol,name:m.variant,model:m.config.model,rows}
})
const html=readFileSync(new URL('report.html',import.meta.url),'utf8')
const name=process.env.AGENTLAB_REPORT??'comparison'
assert.ok(['comparison','planning','workflow','loop','verify'].includes(name))
const output='runs/'+name+'.html'
writeFileSync(output,html.replace('/*DATA*/',()=>JSON.stringify(results).replaceAll('<','\\u003c')))
console.log(output)
if(name==='workflow'||name==='loop'||name==='verify'){
  const csv=['task,variant,outcome,calls,tokens,receipts,blocked_clicks,reselected_after_clear']
  for(const run of results){
    assert.ok(['structured','planning','memory','recovery','guarded','reactive','loop','verify'].includes(run.name))
    for(const row of run.rows){
      csv.push([row.id,run.name,row.outcome,row.calls,row.tokens,row.receipts.length,row.blockedClicks,
        Number(row.repeatedSelection)].join(','))
    }
  }
  writeFileSync('runs/'+name+'.csv',csv.join('\n')+'\n')
}
