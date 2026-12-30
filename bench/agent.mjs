// No task metadata, scoring rules or browser handles are available to the model.
export const config = {
  model:'qwen2.5:3b', seed:42, temperature:0, context:4096,
  maxCalls:8, maxSeconds:120, maxGenerated:512, maxInput:8192
}
const api='http://127.0.0.1:11687/api/'
export async function localModel() {
  const response=await fetch(api+'tags',{signal:AbortSignal.timeout(5000),redirect:'error'})
  const info=(await response.json()).models.find(m=>m.name===config.model)
  if(!info) throw Error('Missing installed model '+config.model)
  return info.digest
}

export function requestFor(goal, observation, remaining) {
  const {text,actions}=observation
  return {
    model:config.model, stream:false, keep_alive:120,
    options:{temperature:config.temperature,seed:config.seed,num_ctx:config.context,
      num_predict:Math.min(64,remaining)},
    messages:[
      {role:'system',content:'Operate a simulated website. Choose one available action per turn. Read the current page, including Activity. Finish ends the task without clicking. Do not repeat a completed transaction.'},
      {role:'user',content:['Goal: '+goal, 'Current page:',text,'Available actions: '+JSON.stringify(actions)].join('\n')}
    ],
    format:{type:'object',properties:{action:{type:'string',enum:actions}},required:['action'],additionalProperties:false}
  }
}

export async function generate(step, remainingMs) {
  const start=performance.now()
  const response=await fetch(api+'chat',{method:'POST',redirect:'error',
    headers:{'Content-Type':'application/json'},body:JSON.stringify(step.request),
    signal:AbortSignal.timeout(Math.max(1,Math.floor(remainingMs)))})
  if(!response.ok) throw Error('Local inference HTTP '+response.status)
  const data=await response.json()
  Object.assign(step,{ms:Math.round(performance.now()-start),raw:data.message?.content,
    inputTokens:data.prompt_eval_count,outputTokens:data.eval_count,stop:data.done_reason})
  if(!Number.isInteger(step.inputTokens)||!Number.isInteger(step.outputTokens)) throw Error('Missing token counts')
  return JSON.parse(step.raw)
}

export function readAction(parsed,request) {
  if(!request.format.properties.action.enum.includes(parsed.action)) throw Error('Unknown action')
  if(request.format.required.includes('stage') && !request.format.properties.stage.enum.includes(parsed.stage))
    throw Error('Invalid stage')
  return parsed.action
}
