export type VttCue = {
  startSec: number
  endSec: number
  text: string
}

function parseTimestamp(raw: string): number | undefined {
  const match = raw.trim().match(/^(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,](\d{3})$/)
  if (!match) {
    return undefined
  }

  const hours = Number(match[1] ?? 0)
  const minutes = Number(match[2])
  const seconds = Number(match[3])
  const millis = Number(match[4])
  return hours * 3600 + minutes * 60 + seconds + millis / 1000
}

/** Parses standard WebVTT cue blocks into timed caption entries. */
export function parseVttCues(source: string): VttCue[] {
  const blocks = source
    .replace(/\r\n?/g, '\n')
    .trim()
    .split(/\n{2,}/)

  const cues: VttCue[] = []

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    if (lines.length === 0 || lines[0] === 'WEBVTT' || lines[0]?.startsWith('NOTE')) {
      continue
    }

    const timingIndex = lines.findIndex((line) => line.includes('-->'))
    if (timingIndex === -1) {
      continue
    }

    const timingLine = lines[timingIndex]
    if (!timingLine) {
      continue
    }

    const [rawStart, rawEndPart] = timingLine.split('-->')
    const rawEnd = rawEndPart?.trim().split(/\s+/)[0]
    if (!rawStart || !rawEnd) {
      continue
    }

    const startSec = parseTimestamp(rawStart)
    const endSec = parseTimestamp(rawEnd)
    const text = lines.slice(timingIndex + 1).join(' ')

    if (startSec !== undefined && endSec !== undefined && text) {
      cues.push({ startSec, endSec, text })
    }
  }

  return cues
}

export function activeVttCue(cues: readonly VttCue[], timeSec: number): VttCue | undefined {
  return cues.find((cue) => timeSec >= cue.startSec && timeSec <= cue.endSec)
}
