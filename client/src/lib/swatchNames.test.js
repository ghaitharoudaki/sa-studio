import test from 'node:test'
import assert from 'node:assert/strict'
import { shortColourName } from './swatch.js'

test('colour names that are file names show their code', () => {
  assert.equal(shortColourName('MoooiWallcoveringMementoMoooi_QueenCobra_MO4010_Flatshot_Web_LR'), 'MO4010')
  assert.equal(shortColourName('Babylon_BetweenRivers_B4-97001_Packshot_Web_LR'), 'B4-97001')
  assert.equal(shortColourName('Embleme_Joie_30811_Packshot_Web_LR'), '30811')
})

test('ordinary colour names stay', () => {
  assert.equal(shortColourName('Blanc / Lin'), 'Blanc / Lin')
  assert.equal(shortColourName('Bruno 011'), 'Bruno 011')
  assert.equal(shortColourName('Night_Blue'), 'Night_Blue')
})
