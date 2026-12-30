// Reconsider the choice from the visible panel. The model sees no plan or
// previous answer in this independent comparison. It chooses both group and row.
export function verificationRequest(request,goal,panel,groups){
  if(!panel.controls.length || panel.receipts.length)return request
  const picks=panel.options.map(row=>row.split(' | BUTTON=').at(-1))
  const actions=request.format.properties.action.enum
  if(!picks.length || ![...groups,...picks,...panel.controls].every(a=>actions.includes(a)))
    throw Error('Incomplete comparison panel')
  request.messages=[
    {role:'system',content:'Check the goal independently. First copy the requested group name. Then compare the displayed rows numerically and return the button of the best row in the displayed group.'},
    {role:'user',content:['Goal: '+goal,'Displayed group: '+panel.active,...panel.options].join('\n')}
  ]
  request.format={type:'object',additionalProperties:false,required:['group','row'],
    properties:{group:{type:'string',enum:groups},row:{type:'string',enum:picks}}}
  return request
}

export function verifiedAction(response,request,panel){
  const {group,row}=response
  const {properties}=request.format
  if(!properties.group.enum.includes(group)||!properties.row.enum.includes(row))
    throw Error('Invalid verification')
  const [selectedGroup,selectedId]=panel.selection.split(' · ')
  const selected=panel.options.find(option=>option.split(' | ')[0].split('=')[1]===selectedId)
  const prior=selected?.split(' | BUTTON=').at(-1)
  if(group!==panel.active)return group
  if(group!==selectedGroup || prior!==row)return row
  const advance=panel.controls.filter(label=>label!=='Clear')
  if(advance.length!==1)throw Error('Ambiguous confirmation')
  return advance[0]
}
