// Compare two counterbalanced development pairs in chronological order.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {tasks,grade} from './tasks.mjs'

const dev=tasks.filter(t=>t.split==='development')
const ids=dev.map(t=>t.id)
const order=['recovery','verify','verify','recovery']
const dirs=process.argv.slice(2)
assert.equal(dirs.length,4,'Pass Recovery, Verify, Verify, Recovery batches in order')
assert.equal(new Set(dirs).size,4,'Four distinct directories required')
let reference,last=-Infinity
const batches=dirs.map((dir,i)=>{
  const read=id=>JSON.parse(readFileSync(join(dir,id+'.json'),'utf8'))
  const {started,variant,...settings}=read('manifest')
  assert.equal(variant,order[i])
  assert.deepEqual(settings.tasks,ids)
  assert.match(settings.bankHash,/^[a-f0-9]{64}$/)
  assert.equal(settings.protocol,'workflow-v2')
  reference??=settings
  assert.deepEqual(settings,reference,'Incompatible protocol, model, bank or environment')
  assert.ok(Date.parse(started)>last,'Supply distinct runs in chronological order')
  last=Date.parse(started)
  return dev.map(task=>{
    const r=read(task.id)
    assert.equal(r.id,task.id)
    assert.equal(r.goal,task.goal)
    assert.equal(r.outcome,grade(task,r.finished,r.receipts))
    assert.ok(r.steps.length<=settings.config.maxCalls)
    assert.equal(r.input,r.steps.reduce((n,s)=>n+s.inputTokens,0))
    assert.equal(r.output,r.steps.reduce((n,s)=>n+s.outputTokens,0))
    return {outcome:r.outcome,calls:r.steps.length,tokens:r.input+r.output,
      actions:r.steps.filter(s=>s.action).map(s=>[s.action,s.rejected??null]),
      firstRequest:r.steps[1].request,firstReply:r.steps[1].raw,
      clicks:r.steps.filter(s=>s.action && !s.rejected && s.action!=='Finish').map(s=>s.action),
      replies:r.steps.map(s=>s.raw)}
  })
})
const [r1,v1,v2,r2]=batches
const success=row=>Number(row.outcome==='success')
const count=(rows,fn)=>rows.reduce((n,row,i)=>n+Number(fn(row,i)),0)
const same=(a,b,key)=>JSON.stringify(a[key])===JSON.stringify(b[key])
const match=(a,b,key)=>count(a,(row,i)=>same(row,b[i],key))
for(const [variant,a,b] of [['recovery',r1,r2],['verify',v1,v2]]){
  console.log(variant,{successes:[a,b].map(rows=>count(rows,success)),
    sameOutcome:match(a,b,'outcome'),sameClicks:match(a,b,'clicks'),sameInitialRequest:match(a,b,'firstRequest'),sameActions:match(a,b,'actions'),sameReplies:match(a,b,'replies'),
    calls:[a,b].map(rows=>count(rows,r=>r.calls)),tokens:[a,b].map(rows=>count(rows,r=>r.tokens))})
}
console.log('Within each batch position, matching first action replies',match(r1,v2,'firstReply'),match(v1,r2,'firstReply'))
for(const [i,first] of r1.entries()){
  for(const pair of [[first,r2[i]],[v1[i],v2[i]]]){
    const [a,b]=pair
    if(a.outcome!==b.outcome || !same(a,b,'actions'))
      console.log('Variation',ids[i],a.actions[0],b.actions[0])
  }
}
const labels=['recovery_first','verify_second','verify_first','recovery_second']
const csv=[['task',...labels,'delta_pair_1','delta_pair_2','mean_delta',
  'recovery_same_actions','verify_same_actions','recovery_same_replies','verify_same_replies',
  ...labels.map(l=>l+'_tokens'),...labels.map(l=>l+'_calls')].join(',')]
for(const [i,id] of ids.entries()){
  const rows=batches.map(batch=>batch[i])
  const first=success(v1[i])-success(r1[i]),second=success(v2[i])-success(r2[i])
  csv.push([id,...rows.map(r=>r.outcome),first,second,(first+second)/2,
    ...['actions','replies'].flatMap(key=>[Number(same(r1[i],r2[i],key)),Number(same(v1[i],v2[i],key))]),
    ...rows.map(r=>r.tokens),...rows.map(r=>r.calls)].join(','))
  if(first||second||rows[0].outcome!==rows[3].outcome||rows[1].outcome!==rows[2].outcome)
    console.log(csv.at(-1))
}
mkdirSync('runs',{recursive:true})
writeFileSync('runs/repeat.csv',csv.join('\n')+'\n')
