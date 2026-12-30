import {chromium} from 'playwright-core'
import {mkdirSync, writeFileSync, readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {tasks,grade} from './tasks.mjs'
import {openWorkspace,observe,receipts} from './site.mjs'
import {config,requestFor,localModel,generate,readAction} from './agent.mjs'
import {verificationRequest,verifiedAction} from './verify.mjs'
import {historyForTrial} from './loop.mjs'
import {guardedClick} from './executor.mjs'
import {readPanel} from './structured.mjs'
import {planRequest,validPlan,actionRequest,rejected,stalled} from './planning.mjs'
import {build} from './build-bank.mjs'
import {retrieve} from './memory.mjs'

const variant=process.argv[2] ?? 'reactive'
const planning=['planning','memory','recovery','loop','verify'].includes(variant)
const withMemory=['memory','recovery','loop','verify'].includes(variant)
const recovery=['recovery','guarded','loop','verify'].includes(variant)
if(!planning && !['reactive','structured','guarded'].includes(variant))throw Error('Unknown development variant')
const dev=tasks.filter(t=>t.split==='development')
const hash=s=>createHash('sha256').update(s).digest('hex')
const digest=await localModel()
let bank=null, bankHash=null
if(withMemory){
  const dir=process.argv[3]
  if(!dir)throw Error('Supply a structured source directory with bank.json')
  const encoded=readFileSync(join(dir,'bank.json'),'utf8')
  bank=JSON.parse(encoded)
  assert.deepEqual(bank,build(dir),'Memory bank differs from development evidence')
  assert.equal(bank.digest,digest)
  bankHash=hash(encoded)
}
const folder='runs/development-'+Date.now()
mkdirSync(folder,{recursive:true})
const save=(file,data)=>writeFileSync(folder+'/'+file+'.json',JSON.stringify(data,null,2))
const sources=['tasks.mjs','site.mjs','workspace.html','agent.mjs','develop.mjs','structured.mjs',
  'executor.mjs','verify.mjs','loop.mjs','planning.mjs','memory.mjs','build-bank.mjs']
mkdirSync(folder+'/source')
const hashes={}
for(const file of sources){
  const body=readFileSync(new URL(file,import.meta.url))
  hashes[file]=hash(body)
  writeFileSync(folder+'/source/'+file,body)
}
if(bank)save('bank',bank)
console.log('Development only',variant,folder)

async function trial(browser,task){
  const {id,goal}=task
  const history=historyForTrial()
  let groups
  let page,previous,retry
  const run={id,goal,steps:[],input:0,output:0,finished:false,blockedClicks:0,receipts:[],outcome:'interrupted'}
  const start=performance.now()
  function timeLeft(){
    const ms=config.maxSeconds*1000-(performance.now()-start)
    if(ms<=0)throw Error('Timeout')
    return ms
  }
  async function call(step){
    run.steps.push(step)
    save(id,run)
    let parsed
    try {parsed=await generate(step,timeLeft())}
    finally {
      run.input+=step.inputTokens??0
      run.output+=step.outputTokens??0
    }
    timeLeft()
    if(run.input>config.maxInput||run.output>config.maxGenerated)throw Error('Token budget')
    return parsed
  }
  save(id,run)
  try{
    page=await openWorkspace(browser,task.screen)
    if(bank)run.memory=retrieve(bank,goal,task.domain+'-'+(task.template+1))
    while(run.steps.length<config.maxCalls && run.input<config.maxInput && run.output<config.maxGenerated){
      timeLeft()
      const obs=await observe(page)
      const remaining=config.maxGenerated-run.output
      if(variant==='verify' && !groups)groups=obs.actions.filter(a=>a!=='Finish')
      if(planning && !run.plan){
        const request=planRequest(goal,obs,remaining,run.memory)
        run.plan=validPlan(await call({kind:'plan',request}),request.format)
        continue
      }
      if(variant!=='reactive')obs.panel=await readPanel(page)
      const canRecover=recovery && !run.recovery
      if(canRecover && stalled(obs,previous)){
        retry='The page did not change after '+run.steps.at(-1).action+'.'
        run.recovery=retry
      }
      if(canRecover && variant==='loop' && !run.recovery){
        retry=history.revisit(obs)
        if(retry)run.recovery=retry
      }
      const request=variant==='reactive'?requestFor(goal,obs,remaining):
        actionRequest(goal,obs,remaining,run.plan,run.memory,retry)
      if(variant==='verify' && !retry)verificationRequest(request,goal,obs.panel,groups)
      const step={kind:retry?'retry':request.format.properties.row?'verify':'action',request}
      retry=null
      const response=await call(step)
      step.action=step.kind==='verify'?verifiedAction(response,request,obs.panel):readAction(response,request)
      if(recovery && !run.recovery && run.steps.length<config.maxCalls){
        const reason=rejected(step.action,obs.panel)
        if(reason){
          step.rejected=reason
          run.recovery=reason
          retry=reason
          continue
        }
      }
      if(step.action==='Finish'){run.finished=true;break}
      if(variant==='loop')history.remember(obs,step.action)
      previous=obs
      const reason=await guardedClick(page,step.action)
      if(reason){
        step.rejected=reason
        run.blockedClicks++
      }
      run.receipts=await receipts(page)
      if(run.receipts.length>1)break
    }
    timeLeft()
    run.outcome=grade(task,run.finished,run.receipts)
  }catch(error){
    run.outcome='error'
    run.error=String(error)
  }finally{
    run.ms=Math.round(performance.now()-start)
    save(id,run)
    if(page){
      await page.screenshot({path:folder+'/'+id+'.png',timeout:3000}).catch(e=>{run.captureError=String(e)})
      await page.context().close()
      save(id,run)
    }
  }
  return run
}

const browser=await chromium.launch({channel:'chrome'})
const results=[]
try {
  save('manifest',{protocol:'workflow-v2',variant,config,digest,hashes,bankHash,chrome:browser.version(),
    node:process.version,started:new Date().toISOString(),tasks:dev.map(t=>t.id),data:hash(JSON.stringify(dev))})
  for(const task of dev){
    const {steps,...stats}=await trial(browser,task)
    results.push({...stats,calls:steps.length})
    save('summary',results)
    console.log(task.id,stats.outcome,steps.length,stats.ms+'ms',stats.error??'')
    if(results.length>=3 && results.slice(-3).every(r=>r.outcome==='error'))throw Error('Three technical failures. Inspect traces.')
  }
  console.log('Development successes', results.filter(r=>r.outcome==='success').length,'/',dev.length)
}finally{await browser.close()}
