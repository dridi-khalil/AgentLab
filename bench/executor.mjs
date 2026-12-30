import {click,receipts} from './site.mjs'

// One serial actor per page. A receipt closes the task to all further UI changes.
// Finish is still a separate model decision and never synthesised by this guard.
export const locked='Activity has a receipt. No further clicks allowed.'
export async function guardedClick(page,label){
  if((await receipts(page)).length)return locked
  await click(page,label)
  return null
}
