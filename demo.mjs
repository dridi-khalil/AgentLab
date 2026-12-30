import {solved} from './judge.mjs'
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'

const model = 'qwen2.5:3b'
const url = 'http://127.0.0.1:11687/api/'
const goal = 'The cart must contain exactly one laptop, the cheapest one with at least 16 GB RAM. If the cart already meets this goal, choose Finish immediately. Never add a duplicate.'
const folder = 'runs/' + Date.now()
mkdirSync(folder, { recursive: true })
const report = { goal, model, kind: 'development only', steps: [], success: false }
const save = () => writeFileSync(folder+'/trace.json', JSON.stringify(report,null,2))
let browser
try {
  const models = (await (await fetch(url+'tags')).json()).models
  const installed = models.find(m => m.name===model)
  if (!installed) throw Error('Required local model missing')
  report.digest = installed.digest
  browser = await chromium.launch({channel:'chrome', headless:true})
  const page = await browser.newPage({serviceWorkers:'block'})
  await page.route('**/*', route => route.abort())
  await page.setContent(await (await import('node:fs/promises')).readFile('shop.html','utf8'))
  for (let i=0;i<4;i++) {
    const state = await page.locator('body').innerText()
    const allowed = ['Finish',...await page.getByRole('button').allTextContents()]
    const cart = await page.locator('#cart li').allTextContents()
    const step = {state, allowed, cart}
    report.steps.push(step)
    save()
    const start = performance.now()
    const response = await fetch(url+'chat',{method:'POST',headers:{'Content-Type':'application/json'},
      signal:AbortSignal.timeout(90000),body:JSON.stringify({
        model, stream:false,keep_alive:60,options:{temperature:0,seed:42,num_ctx:2048},
        messages:[{role:'system',content:'Report cartCount from the current cart. For cartCount 0 pick an item. For cartCount 1 select Finish.'},{role:'user',content: cart.length ? 'Review the cart before deciding whether to stop. Goal: '+goal+' Page: '+state+' Cart contains: '+JSON.stringify(cart)+'. Is the task complete? Choose Finish if complete, otherwise choose another action.' : 'Select the next action for a single-item shopping task. '+goal+'\nPage:\n'+state+'\nSelect exactly one next button. Choose Finish once the cart meets the goal. Buttons: '+allowed.join(', ')+' Current cart: '+JSON.stringify(cart)+' Number of items: '+cart.length+' If there is one or more item, end the shopping session with Finish. Otherwise select the cheapest eligible product.'}],
        format:{type:'object',properties:{cartCount:{type:'integer'},action:{type:'string',enum:allowed}},required:['cartCount','action']}
      })})
    if(!response.ok) throw Error(await response.text())
    const data = await response.json()
    Object.assign(step,{ms:Math.round(performance.now()-start),tokens:data.eval_count,raw:data.message.content})
    const {action} = JSON.parse(step.raw)
    console.log(action,step.ms+' ms')
    if(!allowed.includes(action)) throw Error('Invalid action')
    if(action==='Finish') {report.finished=true; break}
    await page.getByRole('button',{name:action,exact:true}).click({timeout:2000})
  }
  report.cart = await page.locator('#cart li').allTextContents()
  report.success = solved(report.finished,report.cart)
  await page.screenshot({path:folder+'/end.png'})
  if (!report.success) process.exitCode=1
} catch(e) {
  report.error=String(e)
  console.error(e)
  process.exitCode=1
} finally {
  save()
  await browser?.close()
  console.log(folder, report.success?'PASS':'FAIL')
}
