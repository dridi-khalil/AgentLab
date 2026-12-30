// Verify saved model decisions against a fresh offline browser, without inference.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {tasks,grade} from './tasks.mjs'
import {openWorkspace,observe,receipts} from './site.mjs'
import {readPanel} from './structured.mjs'
import {readAction,requestFor} from './agent.mjs'
import {planRequest,validPlan,actionRequest,rejected,stalled} from './planning.mjs'
import {verificationRequest,verifiedAction} from './verify.mjs'
import {historyForTrial} from './loop.mjs'
import {guardedClick} from './executor.mjs'

const dev=tasks.filter(t=>t.split==='development')
const dirs=process.argv.slice(2)
assert.ok(dirs.length,'Supply one or more workflow-v2 batches')

async function replay(page,task,run,manifest){
  const {variant,config}=manifest
  const planning=['planning','memory','recovery','loop','verify'].includes(variant)
  const recovery=['guarded','recovery','loop','verify'].includes(variant)
  const history=historyForTrial()
  let groups
  let plan,previous,retry,used,finished=false,remaining=config.maxGenerated
  for(const [i,step] of run.steps.entries()){
    assert.ok(!finished,'Actions after Finish')
    const obs=await observe(page)
    if(variant==='verify' && !groups)groups=obs.actions.filter(a=>a!=='Finish')
    if(planning && i===0){
      assert.equal(step.kind,'plan')
      const request=planRequest(task.goal,obs,remaining,run.memory)
      assert.deepEqual(step.request,request)
      plan=validPlan(JSON.parse(step.raw),request.format)
      assert.deepEqual(plan,run.plan)
      remaining-=step.outputTokens
      continue
    }
    if(variant!=='reactive')obs.panel=await readPanel(page)
    if(recovery && !used && stalled(obs,previous)){
      used=retry='The page did not change after '+run.steps[i-1].action+'.'
    }
    if(recovery && !used && variant==='loop'){
      retry=history.revisit(obs)
      if(retry)used=retry
    }
    const request=variant==='reactive'?requestFor(task.goal,obs,remaining):
      actionRequest(task.goal,obs,remaining,plan,run.memory,retry)
    if(variant==='verify' && !retry)verificationRequest(request,task.goal,obs.panel,groups)
    assert.deepEqual(step.request,request)
    assert.equal(step.kind,retry?'retry':request.format.properties.row?'verify':'action')
    retry=null
    remaining-=step.outputTokens
    const response=JSON.parse(step.raw)
    const action=step.kind==='verify'?verifiedAction(response,request,obs.panel):readAction(response,request)
    assert.equal(step.action,action)
    if(recovery && !used && i+1<config.maxCalls){
      const reason=rejected(action,obs.panel)
      if(reason){
        assert.equal(step.rejected,reason)
        used=retry=reason
        continue
      }
    }
    if(action==='Finish'){
      assert.ok(!step.rejected)
      finished=true
      continue
    }
    if(variant==='loop')history.remember(obs,action)
    previous=obs
    assert.equal(await guardedClick(page,action),step.rejected??null)
  }
  assert.equal(used,run.recovery)
  assert.equal(finished,run.finished)
  const records=await receipts(page)
  assert.deepEqual(records,run.receipts)
  assert.equal(grade(task,finished,records),run.outcome)
}

const browser=await chromium.launch({channel:'chrome'})
try{
  for(const dir of dirs){
    const read=id=>JSON.parse(readFileSync(join(dir,id+'.json'),'utf8'))
    const manifest=read('manifest')
    assert.ok(['workflow-v2','workflow-v3'].includes(manifest.protocol))
    if(manifest.protocol==='workflow-v3'){
      for(const file of ['actor.mjs','runtime.mjs'])assert.ok(manifest.hashes[file])
    }
    assert.deepEqual(manifest.tasks,dev.map(t=>t.id))
    for(const file of [...(manifest.protocol==='workflow-v3'?['actor.mjs','runtime.mjs']:[]),'site.mjs','workspace.html','tasks.mjs','structured.mjs',...(manifest.hashes['verify.mjs']?['verify.mjs']:[]),...(manifest.hashes['loop.mjs']?['loop.mjs']:[]),'executor.mjs','planning.mjs','agent.mjs']){
      const snapshot=readFileSync(join(dir,'source',file))
      assert.equal(createHash('sha256').update(snapshot).digest('hex'),manifest.hashes[file],file+' snapshot changed')
      // Git normalizes line endings on checkout. Check the saved bytes above before comparing source.
      const normalize=s=>s.toString().replaceAll('\r\n','\n')
      assert.equal(normalize(readFileSync(new URL(file,import.meta.url))),normalize(snapshot),file+' changed')
    }
    let count=0
    for(const task of dev){
      const run=read(task.id)
      assert.equal(run.id,task.id)
      assert.notEqual(run.outcome,'error','Technical failures require manual review')
      const page=await openWorkspace(browser,task.screen)
      try{
        await replay(page,task,run,manifest)
        count++
      }catch(error){throw Error(manifest.variant+' / '+task.id,{cause:error})}
      finally{await page.context().close()}
    }
    console.log(manifest.variant,count,'browser replays matched')
  }
}finally{await browser.close()}
