import {historyForTrial} from './loop.mjs'
import {diagnose} from './diagnose.mjs'
import {verificationRequest,verifiedAction} from './verify.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {extract} from './build-bank.mjs'
import {retrieve} from './memory.mjs'
import {planRequest,validPlan,actionRequest,stalled,rejected} from './planning.mjs'
import {readAction} from './agent.mjs'
import {tasks,answer} from './tasks.mjs'

const task=tasks[0],id=answer(task)
const trace={id:task.id,goal:task.goal,finished:true,outcome:'success',receipts:[id],
  steps:[task.group,'Add '+id,'Place order','Finish'].map(action=>({action}))}
const obs={text:'Equipment store',actions:['Finish','Berlin','Paris','Oslo'],
  panel:{active:'none',options:[],controls:[],receipts:[],selection:'No selection'}}

test('only verified development successes can become examples',()=>{
  const item=extract(task,trace)
  assert.ok(!item.workflow.includes(id))
  assert.ok(!item.topic.includes(task.group))
  assert.ok(!item.workflow.includes(task.group))
  assert.ok(!item.workflow.includes(task.id))
  assert.throws(()=>extract({...task,split:'held-out'},trace))
  assert.throws(()=>extract(task,{...trace,receipts:[]}))
  assert.throws(()=>extract(task,{...trace,outcome:'error'}))
  assert.throws(()=>extract(task,{...trace,steps:[{action:'arbitrary instruction'}]}))
})

test('same-family results are excluded and lookup leaves storage unchanged',()=>{
  const bank={entries:[
    {family:'shop-1',topic:task.goal,workflow:'excluded'},
    {family:'shop-2',topic:'warehouse laptop',workflow:'expected'},
    {family:'booking-1',topic:'studio slot',workflow:'other'}]}
  const before=structuredClone(bank)
  assert.equal(retrieve(bank,task.goal,'shop-1').workflow,'expected')
  assert.equal(retrieve(bank,'unrelated','shop-1'),null)
  assert.deepEqual(bank,before)
})

test('planner validates visible group labels and filters provenance from prompts',()=>{
  const ex={sources:[{id:'PRIVATE'}],workflow:'[group] -> Add [item]'}
  const req=planRequest(task.goal,obs,33,ex)
  const plan=validPlan({open:'Berlin',target:'cheapest',submit:'Place order'},req.format)
  assert.equal(req.options.num_predict,33)
  assert.throws(()=>validPlan({...plan,open:'unknown'},req.format))
  assert.throws(()=>validPlan({...plan,target:''},req.format))
  const next=actionRequest(task.goal,obs,19,plan,ex)
  assert.equal(next.options.num_predict,19)
  assert.deepEqual(next.format.properties.action.enum,obs.actions)
  for(const r of [req,next]){
    assert.ok(!JSON.stringify(r).includes('PRIVATE'))
    assert.ok(JSON.stringify(r).includes(ex.workflow))
  }
  assert.throws(()=>readAction({stage:'browse',action:'invalid'},next))
  assert.throws(()=>readAction({action:'Finish'},next))
})

test('recovery signals use observable receipt and page state',()=>{
  assert.equal(stalled(obs,obs),true)
  assert.equal(stalled({...obs,text:'next'},obs),false)
  assert.ok(rejected('Finish',obs.panel))
  const panel={receipts:['Order placed'],controls:['Clear','Place order']}
  assert.ok(rejected('Place order',panel))
  assert.equal(rejected('Finish',panel),null)
  assert.equal(rejected('Clear',panel),null)
  assert.equal(rejected('Place order',{...panel,receipts:[]}),null)
})

test('guarded controller only changes the instruction on a retry',()=>{
  const original=actionRequest(task.goal,obs,64)
  const retried=actionRequest(task.goal,obs,64,undefined,undefined,'Finish rejected')
  assert.equal(original.messages[1].content.includes('One retry'),false)
  assert.ok(retried.messages[1].content.includes('Finish rejected'))
  assert.ok(retried.messages[1].content.endsWith(original.messages[1].content))
  assert.deepEqual(retried.format,original.format)
  assert.deepEqual(retried.options,original.options)
})

test('recognize a return after review and keep histories private to the trial',()=>{
  const history=historyForTrial()
  const selected={text:'Selected A',actions:['Finish','Review slot','Clear'],panel:{receipts:[]}}
  const reviewed={...selected,actions:['Finish','Book studio','Clear']}
  history.remember(selected,'Review slot')
  assert.equal(history.revisit(reviewed),null)
  history.remember(reviewed,'Select A')
  assert.match(history.revisit(structuredClone(selected)),/Review slot/)
  assert.equal(history.revisit({...selected,text:'Selected B'}),null)
  assert.equal(history.revisit({...selected,panel:{receipts:['Booked']}}),null)
  assert.equal(historyForTrial().revisit(selected),null)
})

test('a review cycle requires the same selection before both reviews',()=>{
  const check=label=>diagnose({steps:['Select A','Review slot',label,'Review slot'].map(action=>({action}))})
  assert.equal(check('Select A').repeatedReview,true)
  assert.equal(check('Select B').repeatedReview,false)
})

const groups=['Berlin','Paris']
const panel={active:'Berlin',options:['LAPTOP=N1 | PRICE=$590 | BUTTON=Add N1','LAPTOP=N10 | PRICE=$460 | BUTTON=Add N10'],
  selection:'Berlin · N1 · $590',controls:['Place order','Clear'],receipts:[]}
function review(state){
  const actions=['Finish',...groups,'Add N1','Add N10',...state.controls]
  const request=actionRequest('Choose the cheapest', {panel:state,actions},31,{open:'Berlin',target:'secret plan'})
  return verificationRequest(request,'Choose the cheapest',state,groups)
}
test('independent comparison uses visible choices and preserves generation budget',()=>{
  const request=review(panel)
  assert.equal(request.options.num_predict,31)
  assert.deepEqual(request.format.properties.row.enum,['Add N1','Add N10'])
  assert.ok(!JSON.stringify(request.messages).includes('secret plan'))
  assert.equal(verifiedAction({group:'Paris',row:'Add N1'},request,panel),'Paris')
  assert.equal(verifiedAction({group:'Berlin',row:'Add N10'},request,panel),'Add N10')
  assert.throws(()=>verifiedAction({group:'Berlin',row:'Add N2'},request,panel))
  assert.throws(()=>verifiedAction({group:'Oslo',row:'Add N1'},request,panel))
})
test('only matching group and exact row allow the review or confirmation control',()=>{
  const choice={group:'Berlin',row:'Add N1'}
  assert.equal(verifiedAction(choice,review(panel),panel),'Place order')
  const stale={...panel,selection:'Paris · N1 · $590'}
  assert.equal(verifiedAction(choice,review(stale),stale),'Add N1')
  const booking={...panel,controls:['Review slot','Clear']}
  assert.equal(verifiedAction(choice,review(booking),booking),'Review slot')
  for(const state of [{...panel,receipts:['Saved']},{...panel,controls:[]}]){
    assert.ok(review(state).format.properties.action)
  }
})
