import {readFileSync} from 'node:fs'

const template = readFileSync(new URL('workspace.html',import.meta.url),'utf8')

export async function openWorkspace(browser, screen) {
  const context = await browser.newContext({
    viewport:{width:1280,height:840}, serviceWorkers:'block', offline:true, acceptDownloads:false
  })
  try {
    await context.route('**/*', route => route.abort())
    const page = await context.newPage()
    await page.setContent(template)
    await page.evaluate(data => window.mount(data), screen)
    return page
  } catch (error) {
    await context.close()
    throw error
  }
}

export async function observe(page) {
  const buttons = await page.getByRole('button',{disabled:false}).allTextContents()
  const actions = ['Finish', ...buttons]
  if (new Set(actions).size !== actions.length) throw Error('Ambiguous controls')
  return {text:await page.locator('main').innerText(), actions}
}

export async function click(page, label) {
  if (!(await observe(page)).actions.includes(label) || label === 'Finish') throw Error('Invalid control')
  await page.getByRole('button',{name:label,exact:true}).click({timeout:2500})
}

export async function receipts(page) {
  return page.locator('#receipts li code').allTextContents()
}
