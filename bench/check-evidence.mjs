// Quick integrity and aggregation checks. Run the archived judge for full grading.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {tasks} from './tasks.mjs'
import {schedule} from './schedule.mjs'

const bytes=file=>readFileSync(new URL('../results/held-out-v1/'+file,import.meta.url))
const sha=file=>createHash('sha256').update(bytes(file)).digest('hex')
const json=file=>JSON.parse(bytes(file+'.json'))
const archive='AgentLab-held-out-v1.zip'
const manifest=json('manifest')
const summary=json('summary')
const replay=json('replay')
assert.equal(sha(archive),bytes(archive+'.sha256').toString().trim().split(/\s+/)[0])
assert.equal(sha('manifest.json'),summary.digest)
assert.deepEqual(schedule(tasks,manifest.seed),manifest.trials)
assert.equal(manifest.trials.length,432)
assert.deepEqual(json('deviations'),[])
const lines=bytes('trials.csv').toString().trimEnd().split(/\r?\n/)
assert.equal(lines.shift().split(',').slice(0,9).join(','),'key,id,variant,pass,position,domain,template,outcome,success')
assert.equal(lines.length,432)
assert.equal(replay.length,432)
const counts=new Map(),tasksById=new Map(tasks.map(t=>[t.id,t]))
for(const [i,trial] of manifest.trials.entries()){
  // The first nine CSV fields are simple quoted identifiers or numeric values.
  const fields=lines[i].split(',',9).map(field=>JSON.parse(field))
  const {id,variant,key,pass,position}=trial
  const task=tasksById.get(id)
  assert.equal(task.split,'held-out')
  assert.deepEqual(fields.slice(0,7),[key,id,variant,String(pass),String(position),task.domain,String(task.template+1)])
  assert.deepEqual(replay[i],{key,match:true})
  const [outcome,flag]=fields.slice(7)
  assert.equal(flag,String(Number(outcome==='success')))
  const stats=counts.get(variant)??{trials:0,correct:0,errors:0}
  stats.trials++
  stats.correct+=Number(flag)
  stats.errors+=Number(outcome==='error')
  counts.set(variant,stats)
}
const {totals}=json('analysis')
assert.equal(counts.size,6)
assert.equal(totals.length,6)
for(const [variant,stats] of counts){
  const row=totals.find(r=>r.variant===variant)
  assert.equal(stats.trials,72)
  assert.equal(stats.trials,row.trials)
  assert.equal(stats.correct,row.correct)
  console.log(variant,stats.correct,'/',stats.trials)
}
for(const field of ['correct','errors']){
  assert.equal([...counts.values()].reduce((n,r)=>n+r[field],0),summary[field])
}
assert.equal(summary.total,lines.length)
console.log('Verified archive digest, schedule, 432 trial rows, replay flags and controller totals.')
