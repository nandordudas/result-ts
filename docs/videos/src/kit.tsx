// The drawing kit of all videos: SVG in the colors of the site, and time as a number from 0 to 1.
import type { ReactNode } from 'react'
import { Easing, interpolate } from 'remotion'

export const FPS = 30
export const WIDTH = 1200
export const HEIGHT = 480

type Tone = 'ok' | 'err' | 'info' | 'wait' | 'none'

const tones: Record<Tone, { line: string; fill: string; text: string }> = {
  ok: { line: '#10b981', fill: '#0f2a21', text: '#a7f3d0' },
  err: { line: '#f43f5e', fill: '#2a1a22', text: '#fecdd3' },
  info: { line: '#0ea5e9', fill: '#10242e', text: '#bae6fd' },
  wait: { line: '#f59e0b', fill: '#2c2415', text: '#fde68a' },
  none: { line: '#71717a', fill: '#27272a', text: '#d4d4d8' },
}

export const color = (tone: Tone) => tones[tone].line

/** How far something is that starts at second `start` and takes `seconds`: 0 before, 1 after. */
export const progress = (frame: number, start: number, seconds = 0.4, easing = Easing.inOut(Easing.cubic)) =>
  interpolate(frame / FPS, [start, start + seconds], [0, 1], {
    easing,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })

/** For things that run at an even speed, such as a download. */
export const steady = (frame: number, start: number, seconds: number) => progress(frame, start, seconds, Easing.linear)

export const mix = (from: number, to: number, t: number) => from + (to - from) * t

export function Stage({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      style={{ background: '#1b1b1f', fontFamily: "'Maple Mono'", fontWeight: 700 }}
    >
      {children}
    </svg>
  )
}

type TextProps = { x: number; y: number; children: ReactNode; size?: number; fill?: string; opacity?: number }

export function Text({
  anchor = 'middle',
  size = 22,
  fill = '#98989f',
  ...rest
}: TextProps & { anchor?: 'start' | 'middle' | 'end' }) {
  return <text textAnchor={anchor} fontSize={size} fill={fill} {...rest} />
}

type BoxProps = {
  x: number
  y: number
  children?: ReactNode
  tone?: Tone
  width?: number
  height?: number
  size?: number
  opacity?: number
  scale?: number
}

/** A labelled box; `x` and `y` are its center. */
export function Box({
  x, y, children, tone = 'none', width = 190, height = 60, size = 24, opacity = 1, scale = 1,
}: BoxProps) {
  const { line, fill, text } = tones[tone]
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} opacity={opacity}>
      <rect
        x={-width / 2} y={-height / 2} width={width} height={height} rx={14}
        fill={fill} stroke={line} strokeWidth={3}
      />
      <text y={size * 0.34} fontSize={size} fill={text} textAnchor="middle">{children}</text>
    </g>
  )
}

/** The sentence at the bottom that says what is happening. Later ones replace earlier ones. */
export function Caption({ frame, lines }: { frame: number; lines: [from: number, text: string][] }) {
  const index = lines.findLastIndex(([from]) => frame / FPS >= from)
  const line = lines[index]
  if (!line) return null
  return <Text x={WIDTH / 2} y={452} size={24} fill="#e4e4e7" opacity={progress(frame, line[0], 0.25)}>{line[1]}</Text>
}
