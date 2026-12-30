import {requestFor} from './agent.mjs'

// Read displayed labels and focus state. Never access the task generator or expected record.
export async function readPanel(page){
  return page.locator('main').evaluate(root=>{
    const text=selector=>root.querySelector(selector)?.innerText.trim()
    const columns=[...root.querySelectorAll('.labels span')].map(el=>el.innerText)
    const options=[...root.querySelectorAll('article')].map(row=>
      [...row.children].map((el,i)=>(columns[i]??'BUTTON')+'='+el.innerText).join(' | '))
    return {
      active:text('nav [aria-pressed=true]')??'none',
      options,
      selection:text('#selection'),
      controls:[...root.querySelectorAll('#controls button')].map(el=>el.innerText),
      receipts:[...root.querySelectorAll('#receipts li')].map(el=>el.innerText)
    }
  })
}

export function structuredRequest(goal, observation, remaining){
  const request=requestFor(goal,observation,remaining)
  const {panel,actions}=observation
  const {active,options,controls,selection,receipts}=panel
  const instruction=receipts.length
    ? 'Activity shows a completed transaction. Choose Finish now.'
    : controls.length
      ? 'A row is selected. Use the selection controls to review or submit it. Clear only if incorrect.'
      : options.length
        ? 'Compare the displayed rows for the requested property. Choose the matching row BUTTON.'
        : 'Open the group named in the goal by clicking its button.'
  request.messages=[
    {role:'system',content:'Operate a simulated website. Choose a single action. Finish ends the task and performs no transaction.'},
    {role:'user',content:[
      'Goal: '+goal,
      'Active group: '+active,
      ...options,
      ...(controls.length?['Selected: '+selection,'Selection controls: '+JSON.stringify(controls)]:[]),
      'Activity: '+JSON.stringify(receipts),
      'Available actions: '+JSON.stringify(actions),
      'Next step: '+instruction
    ].join('\n')}
  ]
  request.format.properties={stage:{type:'string',enum:['browse','compare','review','complete']},
    action:request.format.properties.action}
  request.format.required=['stage','action']
  return request
}
