import {test} from 'node:test'
import assert from 'node:assert/strict'
import {diagnose} from './diagnose.mjs'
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

test('phase hints follow the public state and never remove action choices',()=>{
  const panel={active:'none',options:[],controls:[],receipts:[],selection:'No selection'}
  const actions=['Finish','East','West']
  function check(hint){
    const request=structuredRequest('Choose a route',{actions,panel},64)
    assert.ok(request.messages[1].content.includes('Next step: '+hint))
    assert.deepEqual(request.format.properties.action.enum,actions)
  }
  check('Open the group')
  panel.active='East'
  panel.options=['route=R1 | delay=2 min | BUTTON=Pin R1','route=R2 | delay=5 min | BUTTON=Pin R2']
  actions.push('Pin R1','Pin R2')
  check('Compare')
  panel.selection='East · R2'
  panel.controls=['Save report','Clear']
  actions.push(...panel.controls)
  check('A row is selected')
  panel.receipts.push('Saved R2')
  check('Activity shows')
})

test('cycle detection counts a repeated selection once and ignores rejected clicks',()=>{
  const cycle=(...actions)=>diagnose({steps:actions.map(action=>({action}))}).repeatedSelection
  assert.equal(cycle('Add A','Clear','Add A','Clear','Add A'),true)
  assert.equal(cycle('Select A','Review slot','Clear','Select A'),true)
  assert.equal(cycle('Pin A','Clear','Pin B'),false)
  assert.equal(diagnose({steps:[{action:'Pin A'},{action:'Clear'},{action:'Pin A',rejected:'locked'}]}).repeatedSelection,false)
})
