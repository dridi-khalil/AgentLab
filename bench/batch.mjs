import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync,existsSync,readdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createServer} from 'node:net'
import {once} from 'node:events'
import {journal} from './runtime.mjs'

export const sha=bytes=>createHash('sha256').update(bytes).digest('hex')

// An OS-owned pipe expires on process exit. A competing coordinator cannot
// recover a claim while the original coordinator is still running.
export async function exclusive(root,work){
  const tag=sha(resolve(root)).slice(0,28)
  const address=process.platform==='win32'?'\\\\.\\pipe\\agentlab-'+tag:'\0agentlab-'+tag
  const server=createServer(socket=>socket.destroy())
  server.listen(address)
  await once(server,'listening')
  try{return await work()}finally{server.close()}
}

export async function batch(root,plan,pin,mode,execute){
  assert.ok(['start','resume'].includes(mode))
  const encoded=JSON.stringify(plan,null,2)+'\n'
  assert.equal(sha(encoded),pin,'Settings differ from approved digest')
  const keys=plan.trials.map(t=>t.key)
  assert.ok(keys.length && new Set(keys).size===keys.length,'Invalid trial list')
  const file=join(root,'manifest.json')
  const claims=join(root,'trials')
  if(mode==='start'){
    mkdirSync(root)
    writeFileSync(file,encoded,{flag:'wx',flush:true})
  }
  assert.equal(sha(readFileSync(file)),pin,'Stored manifest changed')
  const claimed=existsSync(claims)?readdirSync(claims):[]
  const known=new Set(keys)
  assert.ok(claimed.every(key=>known.has(key)),'Unexpected trial directory')
  assert.deepEqual(new Set(claimed),new Set(keys.slice(0,claimed.length)),'Claims must be a schedule prefix')
  const results=[]
  let consecutive=0,started=false
  for(const trial of plan.trials){
    const session=journal(claims,trial.key)
    let row=session.result()
    if(!row && existsSync(join(claims,trial.key)))row=session.recover()
    if(!row){
      if(!started && mode==='resume')consecutive=0
      started=true
      if(consecutive>=3)throw Error('Stopped after three technical failures. Review before continuing.')
      const checkpoint=session.claim()
      const trace=await execute(trial,checkpoint,join(claims,trial.key))
      assert.equal(trace.id,trial.id)
      row=session.finish({...trace,variant:trial.variant,pass:trial.pass})
    }
    assert.ok(row.outcome && row.outcome!=='interrupted')
    if(row.outcome!=='error'){
      assert.equal(row.id,trial.id)
      assert.equal(row.variant,trial.variant)
      assert.equal(row.pass,trial.pass)
    }
    consecutive=row.outcome==='error'?consecutive+1:0
    results.push({key:trial.key,outcome:row.outcome,calls:row.steps?.length??0})
    console.log(results.length,'/',keys.length,trial.key,row.outcome)
  }
  return results
}
