import test from 'node:test'
import assert from 'node:assert/strict'
import {solved} from './judge.mjs'
test('only the cheapest qualifying laptop',()=>assert.equal(solved(true,['Birch']),true))
test('reject incorrect, duplicate or missing items',()=>{
  for(const cart of [[],['Aster'],['Cedar'],['Birch','Birch'],['Birch','Cedar']])
    assert.equal(solved(true,cart),false)
})
test('requires explicit completion',()=>assert.equal(solved(false,['Birch']),false))
