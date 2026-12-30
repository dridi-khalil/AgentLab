// Separate judge process. Accept only the minimum evidence for one decision.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {tasks,grade} from './tasks.mjs'

const {id,finished,receipts}=JSON.parse(readFileSync(0,'utf8'))
const task=tasks.find(t=>t.id===id)
assert.ok(task && typeof finished==='boolean' && Array.isArray(receipts))
assert.ok(receipts.every(r=>typeof r==='string'))
process.stdout.write(grade(task,finished,receipts))
