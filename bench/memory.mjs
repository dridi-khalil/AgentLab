// Retrieve by text similarity. Only the scrubbed workflow, never the source goal,
// source task ID or actual values, goes into the prompt.
const tokens=text=>text.toLowerCase().match(/[a-z]+/g)??[]

export function retrieve(bank,goal,excludedFamily){
  const entries=bank.entries.filter(e=>e.family!==excludedFamily)
  if(!entries.length) return null
  const docs=entries.map(e=>new Set(tokens(e.topic)))
  const query=new Set(tokens(goal))
  const weights=new Map()
  for(const word of new Set([...docs.flatMap(d=>[...d]),...query])){
    const count=docs.filter(d=>d.has(word)).length
    weights.set(word,(1+Math.log((docs.length+1)/(count+1)))**2)
  }
  const sum=terms=>[...terms].reduce((s,w)=>s+weights.get(w),0)
  const scores=docs.map((doc,i)=>{
    const shared=[...doc].filter(w=>query.has(w))
    const score=sum(shared)/Math.sqrt(sum(doc)*sum(query))
    return {entry:entries[i],score}
  })
  const first=scores.sort((a,b)=>b.score-a.score)[0]
  if(!(first.score>0))return null
  const {sources,workflow}=first.entry
  return {sources,workflow,score:first.score}
}
