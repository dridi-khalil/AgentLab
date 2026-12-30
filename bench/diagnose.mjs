// Repeated selection after clearing, with or without an intermediate review.
// Count the trace once even when the agent repeats the cycle several times.
export function diagnose(run){
  const actions=run.steps.filter(s=>s.action && !s.rejected).map(s=>s.action)
  let repeatedSelection=false
  for(let i=1;i<actions.length-1;i++){
    if(actions[i]!=='Clear')continue
    const selection=actions[i-(actions[i-1]==='Review slot'?2:1)]
    if(selection===actions[i+1])repeatedSelection=true
  }
  const repeatedReview=actions.some((action,i)=>action==='Review slot' && i>=3 &&
    actions[i-2]==='Review slot' && actions[i-1]===actions[i-3])
  return {repeatedReview,repeatedSelection,blockedClicks:run.blockedClicks??0}
}
