import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {journal,timedWorkspace} from './runtime.mjs'
import {act} from './actor.mjs'

function temp(t){
  const root=mkdtempSync(join(tmpdir(),'agentlab-test-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  return root
}

test('a pending browser operation is interrupted and cleanup closes its context once',async()=>{
  let closes=0,interrupted=false
  const browser={async newContext(){
    return {setDefaultTimeout(){},async close(){closes++;interrupted=true}}
  }}
  await assert.rejects(timedWorkspace(browser,40,async session=>{
    await session.newContext()
    await new Promise(()=>{})
  }),/deadline/)
  assert.equal(interrupted,true)
  assert.equal(closes,1)
})

test('late browser creation closes without exposing a page',async()=>{
  let deliver,closed=false,started=false
  const browser={newContext:()=>new Promise(resolve=>{deliver=resolve})}
  await assert.rejects(timedWorkspace(browser,25,async session=>{
    await session.newContext()
    started=true
  }),/deadline/)
  deliver({async close(){closed=true}})
  await new Promise(resolve=>setImmediate(resolve))
  assert.ok(closed && !started)
})

test('a killed worker retains progress and cannot repeat its trial',t=>{
  const root=temp(t)
  const script=[
    "import {journal} from './bench/runtime.mjs'",
    "journal(process.argv[1],'draft_1').claim()({steps:[{action:'Open'}]})",
    "process.exit(17)"
  ].join('\n')
  const worker=spawnSync(process.execPath,['--input-type=module','-e',script,root])
  assert.equal(worker.status,17,worker.stderr.toString())
  const trial=journal(root,'draft_1')
  assert.equal(trial.result(),null)
  assert.throws(()=>trial.claim(),{code:'EEXIST'})
  const saved=trial.recover()
  assert.equal(saved.outcome,'error')
  assert.equal(saved.steps[0].action,'Open')
  assert.deepEqual(trial.recover(),saved)
  assert.throws(()=>trial.finish({outcome:'success'}),/finalized/)
})

test('completed result survives restart and stale writes',t=>{
  const root=temp(t)
  const trial=journal(root,'case_1')
  const save=trial.claim()
  save({steps:[]})
  save({steps:[{}]})
  const saved=trial.finish({outcome:'wrong-record'})
  assert.throws(()=>save({}),/finalized/)
  assert.deepEqual(journal(root,'case_1').recover(),saved)
  assert.throws(()=>journal(root,'../escape'))
  assert.throws(()=>journal(root,'case_2').recover(),/Missing claim/)
})

test('the actor receives only public fields and never invokes the judge',async()=>{
  const fake={async newContext(){throw Error('setup failed')}}
  const task={id:'example',goal:'Example',screen:{}}
  Object.defineProperty(task,'rows',{get(){assert.fail('judge data read')}})
  const trace=await act(fake,task,'structured',null,()=>{})
  assert.match(trace.error,/setup failed/)
  assert.equal(trace.outcome,'error')
})
