import {requestFor} from './agent.mjs'
import {structuredRequest} from './structured.mjs'

export function planRequest(goal,obs,remaining,example){
  const request=requestFor(goal,obs,remaining)
  request.messages=[
    {role:'system',content:'Write a short browser task plan. Use a group from the page. Describe which row to choose, then the submission steps. Use at most eight words per field. Do not invent record IDs.'},
    {role:'user',content:[
      'Task: '+goal,
      'Page: '+obs.text,
      ...(example?['Example workflow from a different task: '+example.workflow]:[])
    ].join('\n')}
  ]
  const groups=obs.actions.filter(a=>a!=='Finish')
  request.format={
    type:'object',additionalProperties:false,required:['open','target','submit'],
    properties:{open:{type:'string',enum:groups},target:{type:'string'},submit:{type:'string'}}
  }
  return request
}

export function validPlan(plan,format){
  if(!format.properties.open.enum.includes(plan?.open) ||
    !['target','submit'].every(k=>typeof plan[k]==='string' && plan[k].trim().length>0))
    throw Error('Invalid plan')
  return {open:plan.open,target:plan.target,submit:plan.submit}
}

export function actionRequest(goal,obs,remaining,plan,example,retry){
  const request=structuredRequest(goal,obs,remaining)
  if(!plan && !retry)return request
  const extra=plan?['Plan: '+JSON.stringify(plan)]:[]
  if(example)extra.push('Prior workflow: '+example.workflow)
  if(retry)extra.push('One retry. '+retry+' Recheck the visible state and choose a different action.')
  request.messages[1].content=extra.join('\n')+'\n'+request.messages[1].content
  return request
}

// Only inspect the public interface. This controller receives no scoring feedback.
export function rejected(action,panel){
  if(action==='Finish' && !panel.receipts.length)return 'Finish rejected because Activity is empty.'
  if(panel.receipts.length && panel.controls.includes(action) && action!=='Clear')
    return 'Submission rejected because Activity already has a receipt.'
  return null
}

export function stalled(current,previous){
  return previous && current.text===previous.text &&
    JSON.stringify(current.actions)===JSON.stringify(previous.actions)
}
