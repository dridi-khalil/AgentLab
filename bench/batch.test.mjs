import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {batch,exclusive,sha} from './batch.mjs'

const plan={trials:Array.from({length:5},(_,i)=>({key:'case_'+i,id:'demo',variant:'planning',pass:1}))}
const pin=sha(JSON.stringify(plan,null,2)+'\n')
const complete=async t=>({id:t.id,outcome:'success'})
function scratch(t){
  const dir=mkdtempSync(join(tmpdir(),'agentlab-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  return join(dir,'test')
}

test('reject changed inputs, repeated starts and edited manifests before execution',async t=>{
  const dir=scratch(t)
  await assert.rejects(batch(dir,{...plan,seed:7},pin,'start',complete),/digest/)
  await batch(dir,plan,pin,'start',complete)
  await assert.rejects(batch(dir,plan,pin,'start',complete),{code:'EEXIST'})
  const rows=await batch(dir,plan,pin,'resume',()=>assert.fail('duplicate'))
  assert.equal(rows.length,5)
  writeFileSync(join(dir,'manifest.json'),'{}')
  await assert.rejects(batch(dir,plan,pin,'resume',complete),/manifest changed/)
})

test('resume after coordinator death preserves completed and interrupted attempts',async t=>{
  const dir=scratch(t)
  const worker=spawnSync(process.execPath,['--input-type=module','-e',[
    "import {batch,exclusive} from './bench/batch.mjs'",
    'const [root,plan,pin]=process.argv.slice(1)',
    "await exclusive(root,()=>batch(root,JSON.parse(plan),pin,'start',async (trial,save)=>{",
    "  if(trial.key==='case_1'){save({id:trial.id,steps:[{}]});process.exit(19)}",
    "  return {id:trial.id,outcome:'success'}",
    '}))'
  ].join('\n'),dir,JSON.stringify(plan),pin],{encoding:'utf8',timeout:5000})
  assert.equal(worker.status,19,worker.stderr)
  const attempts=[]
  const rows=await exclusive(dir,()=>batch(dir,plan,pin,'resume',trial=>{
    attempts.push(trial.key)
    return complete(trial)
  }))
  assert.deepEqual(attempts,['case_2','case_3','case_4'])
  assert.equal(rows[1].outcome,'error')
  assert.equal(rows[1].calls,1)
})

test('only one coordinator may own an experiment',async t=>{
  const dir=scratch(t)
  await exclusive(dir,async()=>{
    await assert.rejects(exclusive(dir,()=>assert.fail('concurrent runner')),{code:'EADDRINUSE'})
  })
})

test('missing claims in a completed prefix cannot cause a silent rerun',async t=>{
  const dir=scratch(t)
  await batch(dir,plan,pin,'start',complete)
  rmSync(join(dir,'trials','case_1'),{recursive:true})
  await assert.rejects(batch(dir,plan,pin,'resume',()=>assert.fail('duplicate')),/prefix/)
})

test('three consecutive technical failures stop a batch before another claim',async t=>{
  const dir=scratch(t)
  let calls=0
  await assert.rejects(batch(dir,plan,pin,'start',async trial=>{
    calls++
    return {id:trial.id,outcome:'error',error:'fixture'}
  }),/three technical failures/)
  assert.equal(calls,3)
  const rows=await batch(dir,plan,pin,'resume',complete)
  assert.deepEqual(rows.map(r=>r.outcome),['error','error','error','success','success'])
})
