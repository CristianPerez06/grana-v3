import { describe, expect, it } from 'vitest'
import { MAX_LONG_EDGE, scanPhotoSize } from '../src/resize'

describe('scanPhotoSize', () => {
  it('caps the long edge of a tall receipt, not its width', () => {
    expect(scanPhotoSize(2252, 4000)).toEqual({ width: 883, height: MAX_LONG_EDGE })
  })

  it('caps a landscape photo by its width', () => {
    expect(scanPhotoSize(4000, 2252)).toEqual({ width: MAX_LONG_EDGE, height: 883 })
  })

  it('never enlarges a small photo', () => {
    expect(scanPhotoSize(800, 1200)).toEqual({ width: 800, height: 1200 })
  })

  it('leaves a photo exactly at the cap untouched', () => {
    expect(scanPhotoSize(1000, MAX_LONG_EDGE)).toEqual({ width: 1000, height: MAX_LONG_EDGE })
  })
})
