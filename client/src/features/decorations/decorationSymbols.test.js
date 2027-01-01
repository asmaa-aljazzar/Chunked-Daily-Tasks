import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildDecorationSymbols, findDecorationSymbol, isDecorationSymbol } from './decorationSymbols.js'

test('decoration and bundled theme icons maintain separate identities and access', () => {
  const state = { presets: [{ id: 5, name: 'Firelight', motif: 'fire', access_tier: 'premium', unlocked: false }], special_icon_themes: [
    { id: 5, name: 'Gothic', special_key: 'gothic', tier: 'individual', unlocked: true, owned: true, dark_colors: {primary:'#000000',accent:'#ffffff'} },
  ] }
  const catalog = buildDecorationSymbols(state)
  assert.equal(catalog.length, 2)
  assert.equal(findDecorationSymbol(catalog,'decor:d:5:1').collection.unlocked, false)
  assert.equal(findDecorationSymbol(catalog,'decor:t:5:1').collection.owned, true)
  assert.equal(findDecorationSymbol(catalog,'decor:t:5:1').label,'Candle')
  assert.equal(findDecorationSymbol(buildDecorationSymbols({}), 'decor:t:5:1'),null)
  assert.equal(isDecorationSymbol('decor:d:5:9'), false)
  assert.equal(isDecorationSymbol('decor:d:<svg>:1'), false)
})
