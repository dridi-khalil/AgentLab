// Offline design preview. No browser, model server or evaluation driver.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {tasks} from './tasks.mjs'
import {config} from './agent.mjs'
import {build} from './build-bank.mjs'
import {schedule} from './schedule.mjs'

const [source,reference,mode]=process.argv.slice(2)
assert.ok(source && reference && ['--write','--check'].includes(mode),
  'Pass structured source, development reference and --write or --check')
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const bank=readFileSync(join(source,'bank.json'))
const rebuilt=build(source)
assert.deepEqual(JSON.parse(bank),rebuilt)
const run=JSON.parse(readFileSync(join(reference,'manifest.json')))
assert.equal(run.protocol,'workflow-v3')
for(const name of ['actor.mjs','runtime.mjs','develop.mjs','tasks.mjs','agent.mjs']){
  assert.match(run.hashes[name],/^[0-9a-f]{64}$/)
}
assert.equal(run.bankHash,hash(bank))
assert.equal(run.digest,rebuilt.digest)
assert.deepEqual(run.config,config)
assert.deepEqual(run.tasks,tasks.filter(t=>t.split==='development').map(t=>t.id))
const sources={}
for(const [file,expected] of Object.entries(run.hashes)){
  assert.match(file,/^[a-z-]+[.](mjs|html)$/)
  const bytes=readFileSync(join(reference,'source',file))
  assert.equal(hash(bytes),expected)
  const normalized=s=>s.toString().replaceAll('\r\n','\n')
  assert.equal(normalized(readFileSync(join('bench',file))),normalized(bytes),file+' changed')
  sources[file]=hash(normalized(bytes))
}
for(const file of ['bench/prepare.mjs','bench/schedule.mjs','package-lock.json','docs/protocol.md']){
  sources[file]=hash(readFileSync(file,'utf8').replaceAll('\r\n','\n'))
}
const seed='agentlab-development-42'
const manifest={
  status:'preview-only',primary:['planning','memory'],exploratory:['recovery','verify'],
  environment:{config,digest:run.digest,chrome:run.chrome,node:run.node},
  bankHash:hash(bank),sources,seed,
  fixtures:tasks.filter(t=>t.split==='held-out').map(t=>({id:t.id,sha256:hash(JSON.stringify(t))})),
  trials:schedule(tasks,seed)
}
const encoded=JSON.stringify(manifest,null,2)+'\n'
const path='runs/evaluation-preview-v3.json'
if(mode==='--write'){
  mkdirSync('runs',{recursive:true})
  writeFileSync(path,encoded,{flag:'wx'})
}else{
  assert.equal(hash(readFileSync(path)),hash(encoded),'Preview differs from current inputs')
}
console.log(path,hash(encoded),manifest.trials.length,'planned trials. No model calls.')
