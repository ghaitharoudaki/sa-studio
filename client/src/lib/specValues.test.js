import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanSpecValue } from './specValues.js'

test('zero-only values are hidden', () => {
  for (const value of ['0,00 cm - 0.00 in', '0', '0.0 m', '0,00 cm', ' 0 cm / 0 in ', '—', '']) {
    assert.equal(cleanSpecValue('Repeat', value), '', value)
  }
})

test('real values stay as they are', () => {
  assert.equal(cleanSpecValue('Repeat', '64,00 cm - 25.20 in'), '64,00 cm - 25.20 in')
  assert.equal(cleanSpecValue('Width', '0,01 m - 0.033 ft'), '0,01 m - 0.033 ft')
  assert.equal(cleanSpecValue('Width', '140,00 cm'), '140,00 cm')
})

test('a bare weight gets its unit', () => {
  assert.equal(cleanSpecValue('Weight', '113'), '113 g/m²')
  assert.equal(cleanSpecValue('Weight', '± 300'), '± 300 g/m²')
  assert.equal(cleanSpecValue('Weight', '450 g/m²'), '450 g/m²')
  assert.equal(cleanSpecValue('Material', '113'), '113')
})
