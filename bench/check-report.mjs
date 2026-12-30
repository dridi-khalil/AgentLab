import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const name=process.env.AGENTLAB_REPORT??'comparison'
assert.ok(['comparison','planning','workflow','loop','verify'].includes(name))
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:880}})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  await page.goto(new URL('../runs/'+name+'.html',import.meta.url).href)
  assert.deepEqual(errors,[])
  assert.equal(await page.locator('details').count(),24)
  await page.locator('summary').first().click()
  assert.ok(await page.locator('details code').first().isVisible())
  assert.ok(await page.locator('article .line').evaluateAll(lines=>lines.every(line=>line.offsetHeight<45)))
  if(name==='verify'){
    assert.ok((await page.locator('details[open]').innerText()).includes('Check ·'))
    assert.ok((await page.locator('#paired').innerText()).includes('Verify vs. recovery'))
  }
  await page.screenshot({path:'runs/'+name+'.png'})
  await page.selectOption('#environment','booking')
  assert.equal(await page.locator('details').count(),8)
  await page.selectOption('#filter','changed')
  if(name==='workflow'||name==='loop'||name==='verify'){
    await page.selectOption('#environment','')
    for(const [filter,keyword] of [['review','Reviewed the same'],['cycle','Selected the same'],['locked','Clicks prevented'],['retry','Retry ·']]){
      await page.selectOption('#filter',filter)
      if(await page.locator('details').count()){
        await page.locator('summary').first().click()
        assert.ok((await page.locator('details[open]').innerText()).includes(keyword))
      }else assert.ok((await page.locator('#rows').innerText()).includes('No matching tasks'))
    }
    await page.selectOption('#filter','')
    await page.locator('summary').first().click()
  }
  if(name==='planning'){
    await page.selectOption('#environment','')
    await page.selectOption('#filter','memory')
    assert.ok(await page.locator('details').count()>0)
    await page.selectOption('#filter','retry')
    assert.ok(await page.locator('details').count()>0)
    await page.locator('summary').first().click()
    assert.ok((await page.locator('details[open]').innerText()).includes('Retry'))
  }
  assert.deepEqual(errors,[])
  await page.setViewportSize({width:375,height:720})
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  console.log('Offline report rendered. Tested trace expansion, filtering and small viewport.')
}finally{await browser.close()}
