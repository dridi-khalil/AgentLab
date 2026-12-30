import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {tasks,grade} from './tasks.mjs'
import {locked} from './executor.mjs'
import {diagnose} from './diagnose.mjs'
import {readAction} from './agent.mjs'

const dev=tasks.filter(t=>t.split==='development')
const runs=new Map()
let fingerprint=null
assert.ok(process.argv.length>2,'Pass development directories to audit')
for(const dir of process.argv.slice(2)){
  const read=id=>JSON.parse(readFileSync(join(dir,id+'.json'),'utf8'))
  const manifest=read('manifest')
  const key=[manifest.protocol,manifest.data,manifest.config,manifest.chrome,manifest.digest,
    manifest.protocol?manifest.hashes:null]
  fingerprint??=key
  assert.deepEqual(fingerprint,key)
  assert.deepEqual(manifest.tasks,dev.map(t=>t.id))
  assert.ok(!runs.has(manifest.variant))
  for(const [name,expected] of Object.entries(manifest.hashes)){
    assert.ok(/^[\w-]+\.(html|mjs)$/.test(name))
    const bytes=readFileSync(join(dir,'source',name))
    assert.equal(createHash('sha256').update(bytes).digest('hex'),expected)
  }
  const rows=dev.map(t=>read(t.id))
  const contents=readdirSync(dir)
  for(const [i,r] of rows.entries()){
    assert.equal(r.id,dev[i].id)
    if(manifest.protocol==='workflow-v3'){
      const {key,...final}=read('trials/'+r.id+'/completed/result')
      assert.equal(key,r.id)
      assert.deepEqual(final,r)
    }
    if(r.outcome!=='error' || manifest.protocol!=='workflow-v3')assert.ok(contents.includes(r.id+'.png'))
    assert.ok(r.steps.length<=manifest.config.maxCalls)
    assert.ok(r.steps.filter(s=>s.kind==='retry').length<=1)
    if(['workflow-v2','workflow-v3'].includes(manifest.protocol)){
      assert.ok(r.receipts.length<=1,'Multiple receipts for '+r.id)
      const blocked=r.steps.filter(s=>s.rejected===locked)
      assert.equal(r.blockedClicks,blocked.length)
      if(blocked.length)assert.equal(r.receipts.length,1)
      if(r.outcome!=='error'){
        assert.equal(grade(dev[i],r.finished,r.receipts),r.outcome)
        for(const s of r.steps){
          if(s.kind==='plan')continue
          if(s.kind==='verify'){
            assert.equal(manifest.variant,'verify')
            const check=JSON.parse(s.raw)
            for(const field of ['group','row'])assert.ok(s.request.format.properties[field].enum.includes(check[field]))
            // The fresh-browser replay checks the resulting click against the visible selection.
            continue
          }
          assert.equal(readAction(JSON.parse(s.raw),s.request),s.action)
        }
        const stops=r.steps.filter(s=>s.action==='Finish' && !s.rejected)
        assert.equal(stops.length,Number(r.finished))
        if(r.finished)assert.equal(stops[0],r.steps.at(-1))
      }
    }
    if(r.plan)assert.equal(r.steps[0].kind,'plan')
    if(r.memory) {
      for(const s of r.steps) {
        const prompt=JSON.stringify(s.request.messages)
        assert.equal(prompt.includes(r.memory.workflow),s.kind!=='verify')
        if(s.kind==='verify'){
          assert.ok(s.request.messages[1].content.startsWith('Goal: '+r.goal+'\n'))
          assert.ok(!prompt.includes('Selected: '))
          assert.ok(!prompt.includes('Plan: '))
        }
        for(const src of r.memory.sources)assert.ok(!prompt.includes(src.id))
      }
    }
  }
  runs.set(manifest.variant,rows)
  const sum=fn=>rows.reduce((n,r)=>n+fn(r),0)
  console.log(manifest.variant,JSON.stringify({calls:sum(r=>r.steps.length),input:sum(r=>r.input),
    output:sum(r=>r.output),retries:sum(r=>r.steps.filter(s=>s.kind==='retry').length),
    blockedClicks:sum(r=>r.blockedClicks??0),multiple:sum(r=>Number(r.receipts.length>1)),
    reselections:sum(r=>Number(diagnose(r).repeatedSelection)),
    sameSiteMemory:sum(r=>Number(!!r.memory && r.memory.sources.every(s=>s.id.split('-')[0]===r.id.split('-')[0]))),
    correct:sum(r=>Number(r.outcome==='success')),screens:rows.length}))
}
for(const [a,b] of [['planning','memory'],['memory','recovery'],['structured','guarded'],['recovery','loop'],['recovery','verify']]){
  const prior=runs.get(a),next=runs.get(b)
  if(!prior||!next)continue
  const changes=next.map((r,i)=>Number(r.outcome==='success')-Number(prior[i].outcome==='success'))
  const wins=changes.filter(x=>x===1).length,losses=changes.filter(x=>x===-1).length
  console.log(a+' to '+b,{wins,losses,unchanged:changes.length-wins-losses})
}
