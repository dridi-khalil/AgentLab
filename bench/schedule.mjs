import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const arms=['structured','planning','memory','recovery','guarded','verify']
const hash=value=>createHash('sha256').update(value).digest('hex')

function shuffled(values,seed){
  const key=value=>hash(JSON.stringify([seed,value]))
  return [...values].sort((a,b)=>key(a).localeCompare(key(b)))
}

// Give each arm two appearances at each position per domain and pass.
// Mirror the arm order on the second pass so each paired contrast runs both ways.
export function schedule(records,seed){
  const held=records.filter(t=>t.split==='held-out')
  const ids=held.map(t=>t.id)
  assert.equal(new Set(ids).size,36)
  assert.equal(ids.length,36)
  const blocks=[]
  for(const domain of ['shop','booking','dashboard']){
    const group=shuffled(held.filter(t=>t.domain===domain).map(t=>t.id),seed+domain)
    assert.equal(group.length,12)
    for(let i=0;i<group.length;i++){
      const base=shuffled(arms,seed+domain+Math.floor(i/arms.length))
      const order=arms.map((_,j)=>base[(i+j)%arms.length])
      blocks.push({id:group[i],order})
    }
  }
  const trials=[]
  for(const pass of [1,2]){
    for(const {id,order} of shuffled(blocks,seed+'pass'+pass)){
      const sequence=pass===1?order:order.toReversed()
      for(const [i,variant] of sequence.entries()){
        trials.push({key:[id,variant,pass].join('_'),id,variant,pass,position:i+1})
      }
    }
  }
  return trials
}
