import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {tasks} from './tasks.mjs'

const dev=tasks.filter(t=>t.split==='development')
const runs=new Map()
let fingerprint=null
for(const dir of process.argv.slice(2)){
  const read=id=>JSON.parse(readFileSync(join(dir,id+'.json'),'utf8'))
  const manifest=read('manifest')
  const key=[manifest.data,manifest.config,manifest.chrome,manifest.digest]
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
    assert.ok(contents.includes(r.id+'.png'))
    assert.ok(r.steps.length<=manifest.config.maxCalls)
    assert.ok(r.steps.filter(s=>s.kind==='retry').length<=1)
    if(r.plan)assert.equal(r.steps[0].kind,'plan')
    if(r.memory) {
      for(const s of r.steps) {
        const prompt=JSON.stringify(s.request.messages)
        assert.ok(prompt.includes(r.memory.workflow))
        for(const src of r.memory.sources)assert.ok(!prompt.includes(src.id))
      }
    }
  }
  runs.set(manifest.variant,rows)
  const sum=fn=>rows.reduce((n,r)=>n+fn(r),0)
  console.log(manifest.variant,JSON.stringify({calls:sum(r=>r.steps.length),input:sum(r=>r.input),
    output:sum(r=>r.output),retries:sum(r=>r.steps.filter(s=>s.kind==='retry').length),
    correct:sum(r=>Number(r.outcome==='success')),screens:rows.length}))
}
for(const [a,b] of [['planning','memory'],['memory','recovery'],['structured','guarded']]){
  const prior=runs.get(a),next=runs.get(b)
  if(!prior||!next)continue
  const changes=next.map((r,i)=>Number(r.outcome==='success')-Number(prior[i].outcome==='success'))
  const wins=changes.filter(x=>x===1).length,losses=changes.filter(x=>x===-1).length
  console.log(a+' to '+b,{wins,losses,unchanged:changes.length-wins-losses})
}
