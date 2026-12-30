import {test} from 'node:test'
import assert from 'node:assert/strict'
import {tasks, answer, grade} from './tasks.mjs'

test('split by template, unique records, no grading fields inside pages',()=>{
  assert.equal(tasks.length,60)
  assert.equal(new Set(tasks.map(t=>t.id)).size,60)
  assert.equal(new Set(tasks.flatMap(t=>t.rows.map(r=>r.id))).size,900)
  for(const d of ['shop','booking','dashboard']){
    const domain=tasks.filter(t=>t.domain===d)
    const dev=domain.filter(t=>t.split==='development')
    const held=domain.filter(t=>t.split==='held-out')
    assert.equal(dev.length,8)
    assert.equal(held.length,12)
    for(const t of held) assert.ok(!dev.some(x=>x.template===t.template))
  }
  for(const t of tasks){
    for(const k of ['goal','template','answer','split','id','goals']) assert.ok(!(k in t.screen))
  }
})

test('answers satisfy the literal domain limits and beat every alternative',()=>{
  for(const task of tasks) {
    const [xl,yl]={shop:[730,16],booking:[13,45],dashboard:[9,60]}[task.domain]
    const eligible=task.rows.filter(row=>row.group===task.group &&
      [true,true,row.y>=yl,row.x<=xl,row.y<=yl][task.template])
    assert.equal(eligible.length,task.template<2?5:3)
    const best=eligible.find(r=>r.id===answer(task))
    assert.ok(best)
    for(const other of eligible.filter(r=>r!==best)){
      assert.ok([1,3].includes(task.template)?best.y>other.y:best.x<other.x)
    }
  }
})

test('reject empty, unfinished, wrong and duplicate transactions',()=>{
  for(const task of tasks) {
    const id=answer(task)
    assert.equal(grade(task,true,[id]),'success')
    assert.equal(grade(task,true,[]),'premature-finish')
    assert.equal(grade(task,false,[id]),'missing-finish')
    assert.equal(grade(task,true,[id,id]),'multiple-commits')
    for(const row of task.rows.filter(r=>r.id!==id))
      assert.equal(grade(task,true,[row.id]),'wrong-record')
  }
})
