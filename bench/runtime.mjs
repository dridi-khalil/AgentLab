import {mkdirSync,readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'

// Each attempt owns a context. Closing it interrupts pending Playwright calls,
// including setup before a page handle is available.
export async function timedWorkspace(browser,ms,act,capture){
  const end=performance.now()+ms
  const timeout=new Error('Trial deadline exceeded')
  let context,expired=false,closing
  const close=()=>closing??=Promise.resolve().then(()=>context.close())
  function left(){
    const remaining=end-performance.now()
    if(expired || remaining<=0)throw timeout
    return remaining
  }
  const scoped={
    async newContext(options){
      context=await browser.newContext(options)
      if(expired){await close();throw timeout}
      context.setDefaultTimeout(Math.max(1,Math.floor(left())))
      return context
    }
  }
  let timer
  const deadline=new Promise((_,reject)=>{
    timer=setTimeout(()=>{
      expired=true
      reject(timeout)
      if(context)close().catch(()=>{})
    },ms)
  })
  try{
    const result=await Promise.race([act(scoped,left),deadline])
    left()
    clearTimeout(timer)
    if(capture)await capture()
    return result
  }finally{
    clearTimeout(timer)
    expired=true
    if(context){
      const stop=new AbortController()
      try{
        await Promise.race([close(),delay(3000,null,{signal:stop.signal}).then(()=>{throw Error('Context cleanup stalled')})])
      }finally{stop.abort()}
    }
  }
}

// A claim survives process death. A second invocation may inspect it but cannot
// start another transaction. Only the coordinator may finalize a dead worker.
export function journal(root,key){
  if(!/^[a-z0-9_-]+$/.test(key))throw Error('Invalid trial key')
  mkdirSync(root,{recursive:true})
  const dir=join(root,key)
  const published=join(dir,'completed')
  const final=join(published,'result.json')
  const progress=join(dir,'progress.json')
  const read=path=>JSON.parse(readFileSync(path,'utf8'))
  function write(path,data){
    writeFileSync(path,JSON.stringify(data,null,2),{flag:'wx',flush:true})
  }
  function result(){
    if(!existsSync(final))return null
    const saved=read(final)
    if(saved.key!==key)throw Error('Trial identity mismatch')
    return saved
  }
  function finish(run){
    if(existsSync(published))throw Error('Already finalized')
    // A nonempty directory cannot be replaced by a competing rename.
    const staging=join(dir,randomUUID()+'.tmp')
    mkdirSync(staging)
    write(join(staging,'result.json'),{...run,key})
    renameSync(staging,published)
    return result()
  }
  return {
    result,
    claim(){
      mkdirSync(dir)
      return run=>{
        if(existsSync(final))throw Error('Already finalized')
        const temp=join(dir,randomUUID()+'.tmp')
        write(temp,run)
        renameSync(temp,progress)
      }
    },
    finish,
    recover(){
      if(!existsSync(dir))throw Error('Missing claim')
      return result()??finish({...(existsSync(progress)?read(progress):{}),
        outcome:'error',error:'Interrupted trial retained after worker exit'})
    }
  }
}
