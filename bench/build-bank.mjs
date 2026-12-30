import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {tasks,grade} from './tasks.mjs'

const dev=tasks.filter(t=>t.split==='development')
const hash=s=>createHash('sha256').update(s).digest('hex')

export function extract(task,trace){
  assert.equal(task.split,'development')
  assert.equal(trace.id,task.id)
  assert.equal(trace.goal,task.goal)
  assert.equal(trace.outcome,'success')
  assert.equal(grade(task,trace.finished,trace.receipts),'success')
  const {pick,commit}=task.screen
  const actions=trace.steps.map(s=>s.action)
  const sequence=[task.group,pick+' '+trace.receipts[0]]
  if(task.domain==='booking')sequence.push('Review slot')
  sequence.push(commit,'Finish')
  // Reject any unexpected action text rather than copying it into the memory.
  assert.deepEqual(actions,sequence)
  const safe=actions.slice()
  safe[0]='[requested group]'
  safe[1]=pick+' [matching record]'
  return {family:task.domain+'-'+(task.template+1),topic:task.goal.replace(task.group,''),
    workflow:safe.join(' -> '),source:{id:trace.id,sha256:hash(JSON.stringify(trace))}}
}

export function build(dir){
  const read=name=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'))
  const m=read('manifest')
  assert.equal(m.variant,'structured')
  assert.equal(m.data,hash(JSON.stringify(dev)))
  assert.deepEqual(m.tasks,dev.map(t=>t.id))
  const grouped=new Map()
  for(const task of dev){
    const trace=read(task.id)
    assert.equal(trace.id,task.id)
    if(trace.outcome!=='success')continue
    const {family,topic,workflow,source}=extract(task,trace)
    if(!grouped.has(family))grouped.set(family,{family,topic,workflow,sources:[]})
    const entry=grouped.get(family)
    assert.equal(entry.workflow,workflow)
    assert.equal(entry.topic,topic)
    entry.sources.push(source)
  }
  assert.ok(grouped.size>0)
  return {version:1,variant:m.variant,digest:m.digest,data:m.data,manifest:hash(JSON.stringify(m)),
    entries:[...grouped.values()]}
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  if(!process.argv[2])throw Error('Supply a complete structured development directory')
  const bank=build(process.argv[2])
  const path=join(process.argv[2],'bank.json')
  const encoded=JSON.stringify(bank,null,2)
  writeFileSync(path,encoded,{flag:'wx'})
  console.log(path,bank.entries.length,'families',hash(encoded))
}
