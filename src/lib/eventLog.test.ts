import { describe, expect, it } from 'vitest'
import { createEventLog } from './eventLog'

describe('createEventLog', () => {
  it('пази само последните N събития', () => {
    const log = createEventLog<number>(3)

    log.push(1)
    log.push(2)
    log.push(3)
    log.push(4)

    expect(log.entries()).toEqual([2, 3, 4])
    expect(log.size()).toBe(3)
  })

  it('clear изчиства буфера', () => {
    const log = createEventLog<string>(2)
    log.push('a')
    log.push('b')

    log.clear()

    expect(log.entries()).toEqual([])
    expect(log.size()).toBe(0)
  })

  it('отхвърля невалиден капацитет', () => {
    expect(() => createEventLog(0)).toThrow(/positive integer/)
    expect(() => createEventLog(1.5)).toThrow(/positive integer/)
  })
})
