import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:880}})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  await page.goto(new URL('../runs/comparison.html',import.meta.url).href)
  assert.deepEqual(errors,[])
  assert.equal(await page.locator('details').count(),24)
  await page.locator('summary').first().click()
  assert.ok(await page.locator('details code').first().isVisible())
  await page.screenshot({path:'runs/comparison.png'})
  await page.selectOption('#environment','booking')
  assert.equal(await page.locator('details').count(),8)
  await page.check('#diff')
  assert.deepEqual(errors,[])
  await page.setViewportSize({width:375,height:720})
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  console.log('Offline report rendered. Tested trace expansion, filtering and small viewport.')
}finally{await browser.close()}
