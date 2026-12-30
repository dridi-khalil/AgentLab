// Each trial gets its own history. Compare only visible states and executed clicks.
export function historyForTrial(){
  const departures=new Map()
  const key=obs=>JSON.stringify([obs.text,obs.actions])
  return {
    remember(obs,action){departures.set(key(obs),action)},
    revisit(obs){
      const action=departures.get(key(obs))
      if(!action || obs.panel.receipts.length)return null
      return 'Returned to a previous page. '+action+' led back here. Try a different control to advance.'
    }
  }
}
