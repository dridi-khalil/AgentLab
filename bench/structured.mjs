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
  request.messages=[
    {role:'system',content:[
      'Operate a website. Pick a single button based on the CURRENT state.',
      'If Activity contains a completed transaction, choose Finish.',
      'If a selection exists, use its controls to review or confirm it. Clear a wrong selection.',
      'If options are visible and there is no selection, compare the rows and choose the best matching row button.',
      'If no options are visible, open the requested group. Never reopen an active group.'
    ].join('\n')},
    {role:'user',content:[
      'Goal: '+goal,
      'Available actions: '+JSON.stringify(actions),
      'Active group: '+panel.active, ...panel.options,
      'Selection: '+panel.selection,
      'Selection controls: '+JSON.stringify(panel.controls),
      'Activity: '+JSON.stringify(panel.receipts),
      'Return the current page stage and the next action.'
    ].join('\n')}
  ]
  request.format.properties={stage:{type:'string',enum:['browse','compare','review','complete']},
    action:request.format.properties.action}
  request.format.required=['stage','action']
  return request
}
