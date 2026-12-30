import {readPanel,structuredRequest} from './structured.mjs'
import {chromium} from 'playwright-core'
import {mkdirSync, writeFileSync, readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {tasks,grade} from './tasks.mjs'
import {openWorkspace,observe,click,receipts} from './site.mjs'
import {config,requestFor,localModel,decide} from './agent.mjs'

const variant=process.argv[2] ?? 'reactive'
if(!['reactive','structured'].includes(variant)) throw Error('Unknown development variant')
const dev=tasks.filter(t=>t.split==='development')
const hash=s=>createHash('sha256').update(s).digest('hex')
const folder='runs/development-'+Date.now()
mkdirSync(folder,{recursive:true})
const save=(file,data)=>writeFileSync(folder+'/'+file+'.json',JSON.stringify(data,null,2))
console.log('Development only',folder)
const digest=await localModel()
const browser=await chromium.launch({channel:'chrome'})
const results=[]
try {
  const sources=['tasks.mjs','site.mjs','workspace.html','agent.mjs','develop.mjs','structured.mjs']
  const hashes=Object.fromEntries(sources.map(file=>[file,hash(readFileSync(new URL(file,import.meta.url)))]))
  save('manifest',{variant,config,digest,hashes,chrome:browser.version(),
    node:process.version,started:new Date().toISOString(),tasks:dev.map(t=>t.id),data:hash(JSON.stringify(dev))})
  for(const task of dev){
    const {id,goal}=task
    let page
    const run={id,goal,steps:[],input:0,output:0,finished:false,receipts:[],outcome:'interrupted'}
    const start=performance.now()
    const timeLeft=()=>config.maxSeconds*1000-(performance.now()-start)
    save(id,run)
    try{
      page=await openWorkspace(browser,task.screen)
      while(run.steps.length<config.maxCalls){
        if(timeLeft()<=0) throw Error('Timeout')
        const observation=await observe(page)
        if(variant==='structured') observation.panel=await readPanel(page)
        const makeRequest=variant==='structured'?structuredRequest:requestFor
        const step={request:makeRequest(goal,observation,config.maxGenerated-run.output)}
        run.steps.push(step)
        save(id,run)
        const action=await decide(step,timeLeft())
        run.input+=step.inputTokens
        run.output+=step.outputTokens
        if(timeLeft()<=0) throw Error('Timeout')
        if(run.input>config.maxInput||run.output>config.maxGenerated) throw Error('Token budget')
        if(action==='Finish'){run.finished=true;break}
        await click(page,action)
        run.receipts=await receipts(page)
        if(run.receipts.length>1 || run.output===config.maxGenerated || run.input===config.maxInput) break
      }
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
    const {steps,...stats}=run
    results.push({...stats,calls:steps.length})
    save('summary',results)
    console.log(id,run.outcome,steps.length,run.ms+'ms')
    if(results.length>=3 && results.slice(-3).every(r=>r.outcome==='error')) throw Error('Three consecutive technical failures. Inspect traces.')
  }
  console.log('Development successes', results.filter(r=>r.outcome==='success').length,'/',dev.length)
}finally{await browser.close()}
