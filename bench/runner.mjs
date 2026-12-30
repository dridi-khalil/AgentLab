import {chromium} from 'playwright-core'
import {execFileSync} from 'node:child_process'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync} from 'node:fs'
import {tasks} from './tasks.mjs'
import {localModel} from './agent.mjs'
import {act} from './actor.mjs'
import {retrieve} from './memory.mjs'
import {batch,exclusive,sha} from './batch.mjs'

const [mode,source,reference,pin]=process.argv.slice(2)
assert.ok(['--inspect','--preflight','--rehearse','--start','--resume'].includes(mode) && source && reference,
  'Supply mode, structured source and development reference')
const rehearsal=mode==='--rehearse'
const read=path=>readFileSync(path,'utf8')
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
const verifyPreview=()=>execFileSync(process.execPath,['bench/prepare.mjs',source,reference,'--check'],{stdio:'inherit'})
verifyPreview()
const preview=JSON.parse(read('runs/evaluation-preview-v3.json'))
const {environment,bankHash,trials}=preview
const bankBytes=readFileSync(join(source,'bank.json'))
assert.equal(sha(bankBytes),bankHash)
function freeze(obj){
  if(obj && typeof obj==='object'){
    for(const v of Object.values(obj))freeze(v)
    Object.freeze(obj)
  }
  return obj
}
const bank=freeze(JSON.parse(bankBytes))
assert.ok(bank.entries.every(e=>Object.isFrozen(e) && Object.isFrozen(e.sources)))
assert.ok(bank.entries.every(e=>e.sources.every(s=>tasks.some(t=>t.id===s.id && t.split==='development'))))
const split=rehearsal?'development':'held-out'
const records=tasks.filter(t=>t.split===split)
const byId=new Map(records.map(t=>[t.id,t]))
const revision=git('rev-parse','HEAD')
const code={}
for(const file of ['bench/runner.mjs','bench/batch.mjs','bench/score.mjs','docs/schedule.md','package.json']){
  code[file]=sha(read(file).replaceAll('\r\n','\n'))
}
const plan={...preview,revision,code,status:rehearsal?'development-rehearsal':'held-out-v1'}
if(rehearsal){
  plan.fixtures=records.slice(0,1).map(t=>({id:t.id,sha256:sha(JSON.stringify(t))}))
  plan.trials=trials.slice(0,6).map(t=>({...t,id:records[0].id,key:records[0].id+'_'+t.variant+'_1'}))
}
for(const trial of plan.trials)assert.ok(byId.has(trial.id))
const expected=sha(JSON.stringify(plan,null,2)+'\n')
if(!rehearsal){
  assert.equal(git('status','--porcelain'),'','Commit or set aside workspace changes first')
  if(mode==='--inspect'){
    const candidate='runs/candidate-'+expected+'.json'
    const encoded=JSON.stringify(plan,null,2)+'\n'
    try{writeFileSync(candidate,encoded,{flag:'wx',flush:true})}
    catch(e){if(e.code!=='EEXIST')throw e}
    assert.equal(sha(readFileSync(candidate)),expected)
    console.log(candidate)
    console.log('Candidate digest',expected,'revision',revision,'No trials started')
    process.exit(0)
  }
  if(mode!=='--preflight'){
    assert.equal(pin,expected,'Supply the exact reviewed digest')
    assert.equal(sha(readFileSync('runs/candidate-'+pin+'.json')),pin,'Archived candidate changed')
  }
}
mkdirSync('runs',{recursive:true})
const root=rehearsal?join(mkdtempSync('runs/rehearsal-'),'batch') : 'runs/held-out-v1'
const judge=({id,finished,receipts})=>execFileSync(process.execPath,['bench/score.mjs'],{
  input:JSON.stringify({id,finished,receipts}),encoding:'utf8',timeout:5000
})
async function scripted(step){
  const fields=step.request.format.properties
  const response=fields.open?{open:fields.open.enum[0],target:'Browse',submit:'Finish'}:
    {stage:'complete',action:'Finish'}
  Object.assign(step,{raw:JSON.stringify(response),inputTokens:1,outputTokens:1,ms:0,stop:'scripted'})
  return response
}
await exclusive(resolve(root),async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{
    if(!rehearsal){
      assert.equal(process.version,environment.node)
      assert.equal(browser.version(),environment.chrome)
      assert.equal(await localModel(),environment.digest)
    }
    if(mode==='--preflight'){
      console.log('Environment matched',expected,'No trials started')
      return
    }
    const rows=await batch(root,plan,rehearsal?expected:pin,mode==='--resume'?'resume':'start',
      async({id,variant},save,dir)=>{
        const task=byId.get(id)
        const example=['memory','recovery','verify'].includes(variant)
          ?retrieve(bank,task.goal,task.domain+'-'+(task.template+1)):null
        const capture=p=>p.screenshot({path:join(dir,'screen.png'),timeout:3000})
        const publicTask={id,goal:task.goal,screen:task.screen}
        const run=await act(browser,publicTask,variant,example,save,capture,rehearsal?scripted:undefined)
        if(run.outcome!=='error')run.outcome=judge(run)
        return run
      })
    if(rehearsal)assert.ok(rows.every(r=>r.outcome==='premature-finish'))
    assert.equal(sha(readFileSync(join(source,'bank.json'))),bankHash,'Source bank changed')
    const summary={digest:expected,total:rows.length,correct:rows.filter(r=>r.outcome==='success').length,
      errors:rows.filter(r=>r.outcome==='error').length}
    writeFileSync(join(root,'summary.json'),JSON.stringify(summary,null,2))
    console.log(root,summary)
  }finally{await browser.close()}
})
