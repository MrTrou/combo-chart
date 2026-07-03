import { describe, expect, it } from 'vitest'

import fileData from '../public/data.example.json'
import { referenceData } from '../src/reference-data'

describe('public/data.example.json (published external doc artifact)', () => {
  it('deep-equals referenceData (JSON-normalized to avoid undefined-vs-omitted false fails)', () => {
    expect(JSON.parse(JSON.stringify(referenceData))).toEqual(fileData)
  })
})
