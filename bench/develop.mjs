import {chromium} from 'playwright-core'
import {mkdirSync, writeFileSync, readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {tasks,grade} from './tasks.mjs'
import {config,localModel} from './agent.mjs'
import {act} from './actor.mjs'
import {journal} from './runtime.mjs'
import {build} from './build-bank.mjs'
import {retrieve} from './memory.mjs'

const variant=process.argv[2] ?? 'reactive'
const planning=['planning','memory','recovery','loop','verify'].includes(variant)
const withMemory=['memory','recovery','loop','verify'].includes(variant)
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
function freezeTree(value){
  if(value && typeof value==='object'){
    for(const entry of Object.values(value))freezeTree(entry)
    Object.freeze(value)
  }
}
freezeTree(bank)
const folder='runs/development-'+Date.now()
mkdirSync(folder,{recursive:true})
const save=(file,data)=>writeFileSync(folder+'/'+file+'.json',JSON.stringify(data,null,2))
const sources=['tasks.mjs','site.mjs','workspace.html','agent.mjs','develop.mjs','structured.mjs',
  'actor.mjs','runtime.mjs','executor.mjs','verify.mjs','loop.mjs','planning.mjs','memory.mjs','build-bank.mjs']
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
  const {id,goal,screen}=task
  const session=journal(join(folder,'trials'),id)
  const checkpoint=session.claim()
  const example=bank?retrieve(bank,goal,task.domain+'-'+(task.template+1)):null
  const capture=page=>page.screenshot({path:folder+'/'+id+'.png',timeout:3000})
  const run=await act(browser,{id,goal,screen},variant,example,checkpoint,capture)
  if(run.outcome!=='error')run.outcome=grade(task,run.finished,run.receipts)
  session.finish(run)
  save(id,run)
  return run
}

const browser=await chromium.launch({channel:'chrome'})
const results=[]
try {
  save('manifest',{protocol:'workflow-v3',variant,config,digest,hashes,bankHash,chrome:browser.version(),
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
