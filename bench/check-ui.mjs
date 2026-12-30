import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {tasks,answer,grade} from './tasks.mjs'
import {openWorkspace,click,receipts,observe} from './site.mjs'
import {mkdirSync} from 'node:fs'

const browser=await chromium.launch({channel:'chrome'})
const folder='runs/ui-'+Date.now()
mkdirSync(folder,{recursive:true})
console.log('Deterministic UI checks only. No inference.',folder)
try {
  for(const [index,t] of tasks.entries()){
    const p=await openWorkspace(browser,t.screen)
    try{
      assert.deepEqual(await receipts(p),[])
      await click(p,t.group)
      const choice=t.screen.pick+' '+answer(t)
      assert.ok((await observe(p)).actions.includes(choice))
      if(t.id.endsWith('-1-1')){
        await click(p,choice)
        await click(p,'Clear')
        assert.ok(!(await observe(p)).actions.includes(t.screen.commit))
        await assert.rejects(click(p,'Unknown'))
      }
      await click(p,choice)
      if(t.domain==='booking') await click(p,'Review slot')
      const primary=p.locator('.primary')
      await primary.hover()
      assert.ok(await primary.evaluate(el=>getComputedStyle(el).color!==getComputedStyle(el).backgroundColor))
      if(t.id.endsWith('-1-1')) await p.screenshot({path:folder+'/'+t.domain+'.png'})
      await click(p,t.screen.commit)
      assert.equal(grade(t,true,await receipts(p)),'success',t.id)
      assert.ok(!(await observe(p)).actions.includes(t.screen.commit))
      if((index+1)%20===0) console.log(t.domain, '20 paths passed')
    }finally{await p.context().close()}
  }
}finally{await browser.close()}
