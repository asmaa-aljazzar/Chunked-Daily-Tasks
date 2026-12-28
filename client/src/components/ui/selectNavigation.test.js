import test from 'node:test'
import assert from 'node:assert/strict'
import { moveSelectOption, findSelectOption, selectPlacement } from './selectNavigation.js'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const options = [{text:'January'}, {text:'February',disabled:true}, {text:'March'}, {text:'May'}]
test('dropdown keyboard navigation skips disabled choices and wraps', () => {
  assert.equal(moveSelectOption(options, 0, 1), 2)
  assert.equal(moveSelectOption(options, 0, -1), 3)
  assert.equal(moveSelectOption([{disabled:true}], 0, 1), -1)
  assert.equal(moveSelectOption([], 0, 1), -1)
})
test('dropdown typeahead matches text and skips disabled choices', () => {
  assert.equal(findSelectOption(options, 'm', 2), 3)
  assert.equal(findSelectOption(options, 'mar', 0), 2)
  assert.equal(findSelectOption(options, 'feb', 0), -1)
})
test('dropdown placement flips above a low trigger, aligns RTL and stays inside viewport', () => {
  assert.deepEqual(selectPlacement({top:100,bottom:140,left:40,right:240,width:200}, 800, 600, 230), {width:200,maxHeight:230,left:40,top:146})
  assert.deepEqual(selectPlacement({top:530,bottom:570,left:730,right:790,width:60}, 800, 600, 230), {width:160,maxHeight:230,left:628,top:294})
  const rtl = selectPlacement({top:100,bottom:130,left:220,right:300,width:80}, 320, 250, 288, true)
  assert.equal(rtl.left, 140)
  assert.equal(rtl.maxHeight, 102)
})
test('all visible option pickers use the shared component', () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
  const offenders = []
  function walk(dir) {
    for (const entry of readdirSync(dir, {withFileTypes:true})) {
      const path = resolve(dir, entry.name)
      if (entry.isDirectory()) walk(path)
      else if (/\.jsx?$/.test(entry.name) && entry.name !== 'Select.jsx' && !entry.name.endsWith('.test.js') && /<select\b/i.test(readFileSync(path,'utf8').replace(/<Select\b/g,''))) offenders.push(path)
    }
  }
  walk(root)
  assert.deepEqual(offenders, [])
})
