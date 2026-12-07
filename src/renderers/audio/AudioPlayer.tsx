import { useEffect, useRef, useState } from 'react'
import { useCaseContent } from '@/domain/content/useCaseContent'
import { useGameStore } from '@/domain/game/store'
import { activeVttCue, parseVttCues, type VttCue } from './vtt'
import styles from './AudioPlayer.module.css'

type AudioPlayerProps = {
  clipId: string
  caption?: string
}

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '00:00'
  }
  const whole = Math.floor(seconds)
  const mins = Math.floor(whole / 60)
  const secs = whole % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

/**
 * Minimal diegetic audio player with optional WebVTT captions (ARCHITECTURE §9.2, §18).
 * Never autoplays and never displays "listened" progress markers.
 *
 * The inner component is keyed by clip ID so switching clips always starts from
 * a clean playback state without a state-resetting effect.
 */
export function AudioPlayer({ clipId, caption }: AudioPlayerProps) {
  return <AudioPlayerSession key={clipId} clipId={clipId} caption={caption} />
}

function AudioPlayerSession({ clipId, caption }: AudioPlayerProps) {
  const { audioById, assetUrl } = useCaseContent()
  const dispatch = useGameStore((state) => state.dispatch)
  const clip = audioById.get(clipId)
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(clip?.durationSec ?? 0)
  const [captionsOn, setCaptionsOn] = useState(false)
  const [cues, setCues] = useState<VttCue[]>([])

  useEffect(() => {
    if (!clip || !captionsOn || cues.length > 0) {
      return
    }

    let cancelled = false
    fetch(assetUrl(clip.captionsSrc))
      .then((response) => (response.ok ? response.text() : ''))
      .then((text) => {
        if (!cancelled && text) {
          setCues(parseVttCues(text))
        }
      })
      .catch(() => undefined)

    return () => {
      cancelled = true
    }
  }, [assetUrl, captionsOn, clip, cues.length])

  if (!clip) {
    return <p className={styles.missing}>Аудио записът не е наличен.</p>
  }

  const togglePlay = async () => {
    const el = audioRef.current
    if (!el) {
      return
    }

    if (playing) {
      el.pause()
      setPlaying(false)
      return
    }

    dispatch({ type: 'PLAY_AUDIO', audioId: clip.id, source: 'player' })
    setPlaying(true)
    try {
      await el.play()
    } catch {
      setPlaying(false)
    }
  }

  const seek = (nextTime: number) => {
    const el = audioRef.current
    setCurrentTime(nextTime)
    if (el) {
      el.currentTime = nextTime
    }
  }

  const activeCue = captionsOn ? activeVttCue(cues, currentTime) : undefined

  return (
    <section className={styles.player} aria-label={caption ?? clip.title}>
      <audio
        ref={audioRef}
        src={assetUrl(clip.src)}
        preload="metadata"
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => {
          if (Number.isFinite(event.currentTarget.duration) && event.currentTarget.duration > 0) {
            setDuration(event.currentTarget.duration)
          }
        }}
        onEnded={() => setPlaying(false)}
      >
        <track kind="captions" src={assetUrl(clip.captionsSrc)} srcLang="bg" label="Български" />
      </audio>

      <div className={styles.header}>
        <span className={styles.title}>{caption ?? clip.title}</span>
        <button
          type="button"
          className={styles.captionsToggle}
          aria-pressed={captionsOn}
          onClick={() => setCaptionsOn((prev) => !prev)}
        >
          Субтитри
        </button>
      </div>

      <div className={styles.controls}>
        <button type="button" className={styles.playButton} onClick={() => void togglePlay()}>
          {playing ? 'Пауза' : 'Пусни'}
        </button>

        <input
          type="range"
          className={styles.scrubber}
          aria-label="Позиция на записа"
          min={0}
          max={duration > 0 ? duration : 1}
          step={0.1}
          value={Math.min(currentTime, duration > 0 ? duration : 1)}
          onChange={(event) => seek(Number(event.target.value))}
        />

        <span className={styles.time}>
          {formatClock(currentTime)} / {formatClock(duration)}
        </span>
      </div>

      {captionsOn && (
        <p className={styles.captions} aria-live="polite">
          {activeCue ? activeCue.text : cues.length > 0 ? '…' : 'Зареждане на субтитри…'}
        </p>
      )}
    </section>
  )
}
