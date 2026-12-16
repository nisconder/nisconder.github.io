import assert from 'node:assert/strict'
import test from 'node:test'
import { clockLabel, lakeDefaults, lakeLight, dayStart, nightStart } from '../../src/lib/lakeside.ts'

test('the clock completes one day with a seamless midnight and theme-aware defaults', () => {
  assert.equal(clockLabel(7), '00:07')
  assert.equal(clockLabel(1065), '17:45')
  assert.equal(clockLabel(1440), '24:00')
  assert.deepEqual(lakeLight(0), lakeLight(1440))
  const initial = lakeDefaults()
  assert.ok(initial.includes('--mist:' + lakeLight(dayStart)['--mist']))
  assert.ok(initial.includes('--mist:' + lakeLight(nightStart)['--mist']))
  assert.equal(lakeLight(dayStart)['--stars'], '0.00')
  assert.equal(lakeLight(nightStart)['--lamps'], '1.00')
  assert.notEqual(lakeLight(390)['--sun-x'], lakeLight(1065)['--sun-x'])
})

test('the illustration clock keeps the introductory text legible throughout the day', () => {
  const luminance = hex => hex.slice(1).match(/../g)
    .map(channel => parseInt(channel, 16) / 255)
    .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
    .reduce((total, c, i) => total + c * [.2126, .7152, .0722][i], 0)
  for (let minute = 0; minute <= 1440; minute++) {
    const colors = lakeLight(minute)
    const text = luminance(colors['--shore-type'])
    const background = luminance(colors['--mist'])
    const contrast = (Math.max(text, background) + .05) / (Math.min(text, background) + .05)
    assert.ok(contrast >= 4.5, 'fog contrast at ' + clockLabel(minute))
    assert.ok(Object.values(colors).every(value => !/NaN|undefined/.test(value)))
  }
})
