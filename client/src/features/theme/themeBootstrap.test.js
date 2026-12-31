import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const script = fs.readFileSync(new URL('../../../public/theme-bootstrap.js', import.meta.url), 'utf8')
function boot(pathname, hint, brokenStorage = false) {
  const properties = {}
  const root = { dataset: {}, style: { setProperty: (name, value) => { properties[name] = value } } }
  const sessionStorage = { getItem: () => { if (brokenStorage) throw new Error('Storage blocked'); return typeof hint === 'string' ? hint : JSON.stringify(hint) } }
  vm.runInNewContext(script, { document: { documentElement: root }, location: { pathname }, sessionStorage })
  return { root, properties }
}
test('private refresh can paint the saved dark palette before authentication resolves', () => {
  const { properties, root } = boot('/focus-room/ABCDEF', { '--primary': '#d1b87c', '--theme-background': '#17241e', '--theme-scheme': 'dark' })
  assert.equal(properties['--theme-background'], '#17241e')
  assert.equal(properties['--theme-scheme'], 'dark')
  assert.equal(root.style.backgroundColor, '#17241e')
})
test('public and authentication pages keep their default appearance', () => {
  for (const path of ['/', '/login', '/register', '/privacy', '/terms', '/dashboard-impostor']) assert.deepEqual(boot(path, { '--primary': '#123456' }).properties, {})
})
test('theme hints cannot inject arbitrary properties, URLs or color schemes', () => {
  const { properties } = boot('/day', { '--primary': 'url(https://untrusted.invalid)', '--theme-surface': '#123456', '--unexpected': 'red', '--theme-scheme': 'evil' })
  assert.deepEqual(properties, { '--theme-surface': '#123456' })
})
test('malformed or unavailable storage does not prevent startup', () => {
  assert.deepEqual(boot('/settings', '{broken').properties, {})
  assert.deepEqual(boot('/settings', {}, true).properties, {})
})

test('Overview refresh preserves the selected theme', () => {
  assert.equal(boot('/overview', { '--primary': '#123456' }).properties['--primary'], '#123456')
})
test('Insights refresh preserves the selected theme', () => { assert.equal(boot('/insights', { '--primary': '#123456' }).properties['--primary'], '#123456') })

test('Profile refresh keeps the selected workspace theme',()=>{assert.equal(boot('/profile',{ '--primary':'#246d70' }).properties['--primary'],'#246d70')})
 
test('every authenticated workspace route including Pet Settings and rhythm library keeps the palette',()=>{
  const paths=['/overview','/dashboard','/insights','/day','/day/rhythms','/day/overdue','/goals','/goals/completed','/goals/archived','/habits','/reflections','/settings','/profile','/pet-settings','/focus-room','/focus-room/ABC123']
  for(const path of paths)assert.equal(boot(path,{'--theme-primary':'#addcee','--theme-surface':'#203945','--theme-scheme':'dark'}).properties['--theme-surface'],'#203945',path)
})