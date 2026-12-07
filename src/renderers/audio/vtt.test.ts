import { describe, expect, it } from 'vitest'
import { activeVttCue, parseVttCues } from './vtt'

const source = `WEBVTT

00:00.000 --> 00:02.800
Диспечер: Втори сигнал от 4Б.

00:02.800 --> 00:05.800
Зам.-шериф Харлоу: Разбрано.
`

describe('parseVttCues', () => {
  it('parses timed cue blocks and ignores the header', () => {
    const cues = parseVttCues(source)

    expect(cues).toEqual([
      { startSec: 0, endSec: 2.8, text: 'Диспечер: Втори сигнал от 4Б.' },
      { startSec: 2.8, endSec: 5.8, text: 'Зам.-шериф Харлоу: Разбрано.' },
    ])
  })

  it('supports hour timestamps and comma separators', () => {
    const cues = parseVttCues('WEBVTT\n\n01:02:03,250 --> 01:02:04,500\nТекст.\n')

    expect(cues).toEqual([{ startSec: 3723.25, endSec: 3724.5, text: 'Текст.' }])
  })

  it('skips malformed blocks', () => {
    expect(parseVttCues('WEBVTT\n\nбез тайминг\n')).toEqual([])
  })
})

describe('activeVttCue', () => {
  it('returns the cue containing the playback position', () => {
    const cues = parseVttCues(source)

    expect(activeVttCue(cues, 1)?.text).toContain('Втори сигнал')
    expect(activeVttCue(cues, 4)?.text).toContain('Разбрано')
    expect(activeVttCue(cues, 9)).toBeUndefined()
  })
})
