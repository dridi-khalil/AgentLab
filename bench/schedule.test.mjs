import {test} from 'node:test'
import assert from 'node:assert/strict'
import {tasks} from './tasks.mjs'
import {schedule} from './schedule.mjs'

test('counterbalanced schedule covers only reserved tasks and never repeats a trial key',()=>{
  const rows=schedule(tasks,42)
  assert.equal(rows.length,432)
  assert.equal(new Set(rows.map(r=>r.key)).size,432)
  assert.deepEqual(rows,schedule(tasks.toReversed(),42))
  assert.notDeepEqual(rows,schedule(tasks,43))
  const held=tasks.filter(t=>t.split==='held-out')
  for(const task of held){
    const trials=rows.filter(r=>r.id===task.id)
    const variants=p=>trials.filter(r=>r.pass===p).map(r=>r.variant)
    assert.equal(new Set(variants(1)).size,6)
    assert.deepEqual(variants(1),variants(2).reverse())
    for(const variant of variants(1)){
      assert.equal(rows.filter(r=>r.id.startsWith(task.domain+'-') && r.variant===variant &&
        r.position===trials.find(t=>t.variant===variant).position && r.pass===1).length,2)
    }
  }
  assert.throws(()=>schedule(held.slice(1),42))
  assert.throws(()=>schedule([...held,held[0]],42))
})
