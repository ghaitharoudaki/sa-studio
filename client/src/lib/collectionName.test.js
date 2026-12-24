import test from 'node:test'
import assert from 'node:assert/strict'
import { prettyCollection } from './collectionName.js'

test('lower-case names get capitals', () => {
  assert.equal(prettyCollection('alaya'), 'Alaya')
  assert.equal(prettyCollection('les  forets'), 'Les Forets')
  assert.equal(prettyCollection("giochi d'acqua"), "Giochi D'acqua")
})

test('names with capitals stay as written', () => {
  assert.equal(prettyCollection('LE COUTURIER'), 'LE COUTURIER')
  assert.equal(prettyCollection('Moooi Wallcovering Green House'), 'Moooi Wallcovering Green House')
  assert.equal(prettyCollection('CO.DE.05'), 'CO.DE.05')
  assert.equal(prettyCollection(''), '')
})
