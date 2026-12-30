import {test} from 'node:test'
import assert from 'node:assert/strict'
import {requestFor} from './agent.mjs'
import {structuredRequest} from './structured.mjs'

test('both agents receive the same actions and generation cap, without grader metadata',()=>{
  const obs={text:'available',actions:['Finish','Open'],secret:'NEVER-IN-PROMPT',
    panel:{active:'none',options:[],selection:'none',receipts:[],controls:[]}}
  for (const make of [requestFor,structuredRequest]){
    const req=make('Choose',obs,31)
    assert.deepEqual(req.format.properties.action.enum,obs.actions)
    assert.equal(req.options.num_predict,31)
    assert.ok(!JSON.stringify(req).includes(obs.secret))
  }
})

test('the structured agent sees selection, row and activity state',()=>{
  const obs={actions:['Finish','Clear'],panel:{active:'East',options:['R5000'],selection:'R0001',
    controls:['Clear'],receipts:['Saved R5521']}}
  const message=structuredRequest('Report',obs,512).messages[1].content
  for(const label of ['East','R5000','R0001','Clear','Saved R5521']) assert.ok(message.includes(label))
})
