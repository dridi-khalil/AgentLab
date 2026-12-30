import {openWorkspace,observe,receipts} from './site.mjs'
import {config,requestFor,generate,readAction} from './agent.mjs'
import {verificationRequest,verifiedAction} from './verify.mjs'
import {historyForTrial} from './loop.mjs'
import {guardedClick} from './executor.mjs'
import {readPanel} from './structured.mjs'
import {planRequest,validPlan,actionRequest,rejected,stalled} from './planning.mjs'

import {timedWorkspace} from './runtime.mjs'

export async function act(browser,{id,goal,screen},variant,memory,save,capture,infer=generate){
  const planning=['planning','memory','recovery','loop','verify'].includes(variant)
  const withMemory=['memory','recovery','loop','verify'].includes(variant)
  const recovery=['recovery','guarded','loop','verify'].includes(variant)
  const history=historyForTrial()
  let groups
  let page,previous,retry
  const run={id,goal,steps:[],input:0,output:0,finished:false,blockedClicks:0,receipts:[],outcome:'interrupted'}
  const start=performance.now()
  async function perform(session,timeLeft){
    async function call(step){
      run.steps.push(step)
      timeLeft()
      save(run)
      let parsed
      try {parsed=await infer(step,timeLeft())}
      finally {
        run.input+=step.inputTokens??0
        run.output+=step.outputTokens??0
      }
      timeLeft()
      if(run.input>config.maxInput||run.output>config.maxGenerated)throw Error('Token budget')
      return parsed
    }
    save(run)
    page=await openWorkspace(session,screen)
    if(withMemory)run.memory=memory
    while(run.steps.length<config.maxCalls && run.input<config.maxInput && run.output<config.maxGenerated){
      timeLeft()
      const obs=await observe(page)
      timeLeft()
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
      timeLeft()
      const reason=await guardedClick(page,step.action)
      if(reason){
        step.rejected=reason
        run.blockedClicks++
      }
      run.receipts=await receipts(page)
      save(run)
      if(run.receipts.length>1)break
    }
    timeLeft()
  }
  try{
    await timedWorkspace(browser,config.maxSeconds*1000,perform,async()=>{
      run.ms=Math.round(performance.now()-start)
      if(capture)await capture(page).catch(e=>{run.captureError=String(e)})
    })
    delete run.outcome
  }catch(error){
    run.ms??=Math.round(performance.now()-start)
    run.outcome='error'
    run.error=String(error)
  }
  return run
}
