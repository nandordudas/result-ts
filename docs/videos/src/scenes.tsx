// One scene per video. Each is a function of the frame and ends in a picture that can stand alone.
import type { FC } from 'react'
import { useCurrentFrame } from 'remotion'

import { Box, Caption, color, FPS, mix, progress, Stage, steady, Text } from './kit.tsx'

const failures = ['Network', 'Timeout', 'Aborted', 'HttpStatus', 'InvalidJson']

/** Five requests leave the line, each at its own place. The sixth arrives. */
const HttpClient: FC = () => {
  const frame = useCurrentFrame()
  const each = 1.2
  const attempts = failures.map((name, i) => {
    const x = 335 + i * 130
    const y = i % 2 ? 270 : 355
    const along = steady(frame, 0.5 + i * each, 0.6)
    const down = progress(frame, 1.1 + i * each, 0.35)
    return { name, x, y, along, down, landed: progress(frame, 1.4 + i * each, 0.25) }
  })
  const last = steady(frame, 0.5 + failures.length * each, 1)
  const arrived = progress(frame, 1.4 + failures.length * each, 0.3)
  return (
    <Stage>
      <path d="M220 150H970" stroke="#3f3f46" strokeWidth={6} />
      <path d={`M220 150H${mix(220, 970, last)}`} stroke={color('ok')} strokeWidth={8} />
      {attempts.map(({ name, x, y, along, down, landed }) => (
        <g key={name}>
          <path d={`M${x} 150V${mix(150, y, down)}`} stroke={color('err')} strokeWidth={5} opacity={down ? 0.8 : 0} />
          <circle cx={x} cy={150} r={8} fill="#1b1b1f" stroke={down ? color('err') : '#52525b'} strokeWidth={4} />
          {along > 0 && landed < 1 && (
            <circle cx={mix(220, x, along)} cy={mix(150, y, down)} r={12} fill={down ? color('err') : color('info')} />
          )}
          <Box x={x} y={y} tone="err" width={name.length * 13 + 40} height={46} size={20} opacity={landed}>{name}</Box>
        </g>
      ))}
      {last > 0 && last < 1 && <circle cx={mix(220, 970, last)} cy={150} r={12} fill={color('ok')} />}
      <Box x={145} y={150} tone="info" width={150} size={26}>fetch</Box>
      <Box x={1055} y={150} tone={arrived ? 'ok' : 'none'} width={170} size={26} scale={1 + 0.08 * arrived}>
        {arrived ? 'Ok(user)' : 'User?'}
      </Box>
      <Caption
        frame={frame}
        lines={[[0, 'One request can leave the line in five places.'], [6.5, 'Each exit has a name. So does the arrival.']]}
      />
    </Stage>
  )
}

/** The first transfer commits. The second fails after the debit, and the debit goes back. */
const Transactions: FC = () => {
  const frame = useCurrentFrame()
  const t = frame / FPS
  const rolledBack = t >= 8
  const steps = [
    { name: 'begin', from: t >= 5 ? 5.3 : 0.6 },
    { name: 'debit', from: t >= 5 ? 6 : 1.4 },
    { name: 'credit', from: t >= 5 ? 99 : 2.2 },
    { name: 'commit', from: t >= 5 ? 99 : 3 },
  ]
  const failed = t >= 6.9
  const alice = rolledBack || (t >= 3 && t < 6) ? 70 : t >= 6 ? 40 : t >= 1.4 ? 70 : 100
  const bob = t >= 2.2 ? 50 : 20
  const pendingAlice = (t >= 1.4 && t < 3) || (t >= 6 && !rolledBack)
  const pendingBob = t >= 2.2 && t < 3
  const flash = (since: number) => 1 + 0.08 * (1 - progress(frame, since, 0.5)) * (t >= since ? 1 : 0)
  return (
    <Stage>
      <path d="M165 110H1035" stroke="#3f3f46" strokeWidth={6} />
      {steps.map(({ name, from }, i) => {
        const isFailure = failed && name === 'credit'
        const done = t >= from
        return (
          <Box
            key={name} x={165 + i * 290} y={110} tone={isFailure ? 'err' : done ? 'ok' : 'none'}
            scale={isFailure ? flash(6.9) : flash(from)} opacity={done || isFailure ? 1 : 0.6}
          >
            {isFailure ? '✗ credit' : name}
          </Box>
        )
      })}
      <Text x={745} y={172} size={20} fill="#fecdd3" opacity={failed ? progress(frame, 6.9) : 0}>
        Err(AccountNotFound)
      </Text>
      <Box x={330} y={290} tone={pendingAlice ? 'wait' : 'info'} width={300} height={90} size={32}>{`alice  ${alice}`}</Box>
      <Box x={870} y={290} tone={pendingBob ? 'wait' : 'info'} width={300} height={90} size={32}>{`bob  ${bob}`}</Box>
      <Text x={330} y={370} size={20} fill="#fde68a" opacity={pendingAlice ? 1 : 0}>not committed</Text>
      <Text x={870} y={370} size={20} fill="#fde68a" opacity={pendingBob ? 1 : 0}>not committed</Text>
      <Box x={600} y={290} tone="err" width={170} opacity={rolledBack ? progress(frame, 8, 0.3) : 0}>rollback</Box>
      <Caption
        frame={frame}
        lines={[
          [0, 'alice → bob, 30: every step works, so it commits.'],
          [4.8, 'alice → carol, 30: carol does not exist.'],
          [8, 'Nobody called rollback. The scope ended without a commit.'],
        ]}
      />
    </Stage>
  )
}

/** A bar that stands for the content of a file. */
const File: FC<{ x: number; y: number; name: string; old: number; next: number; opacity?: number; broken?: boolean }> = ({
  x, y, name, old, next, opacity = 1, broken = false,
}) => (
  <g opacity={opacity} transform={`translate(${x} ${y})`}>
    <Text x={0} y={-14} anchor="start" size={20} fill={broken ? '#fecdd3' : '#d4d4d8'}>{name}</Text>
    <rect width={340} height={54} rx={10} fill="#27272a" />
    <rect width={340 * old} height={54} rx={10} fill={color('info')} opacity={0.75} />
    <rect width={340 * next} height={54} rx={10} fill={color(broken ? 'err' : 'ok')} opacity={0.85} />
    <rect width={340} height={54} rx={10} fill="none" stroke={broken ? color('err') : '#52525b'} strokeWidth={3} />
  </g>
)

/** The disk is full halfway: once with writeFile, once with a temporary file. Then it works. */
const AtomicWrites: FC = () => {
  const frame = useCurrentFrame()
  const t = frame / FPS
  const direct = steady(frame, 1.2, 1.2) * 0.45
  const first = steady(frame, 4, 1) * 0.45
  const second = steady(frame, 7, 1.2)
  const moved = progress(frame, 8.7, 0.6)
  const retry = t >= 6.8
  const tempShown = retry ? progress(frame, 6.8, 0.2) : t >= 3.8 ? 1 - progress(frame, 5.6, 0.4) : 0
  const full = (t >= 2.4 && t < 3.8) || (t >= 5 && t < 6.2)
  return (
    <Stage>
      <Text x={90} y={52} anchor="start" size={26} fill="#e4e4e7">writeFile</Text>
      <File x={90} y={120} name="settings.json" old={t >= 1 ? 0 : 1} next={direct} broken={t >= 2.4} />
      <path d="M600 50V400" stroke="#3f3f46" strokeWidth={3} strokeDasharray="4 14" />
      <Text x={700} y={52} anchor="start" size={26} fill="#e4e4e7">temporary file + rename</Text>
      <File x={700} y={120} name="settings.json" old={1 - moved} next={moved === 1 ? 1 : 0} />
      <File
        x={700} y={mix(270, 120, moved)} name={moved > 0.5 ? '' : '.4f1c.tmp'} old={0} next={retry ? second : first}
        broken={!retry && t >= 5} opacity={moved === 1 ? 0 : tempShown}
      />
      <Box x={t < 3.8 ? 260 : 870} y={t < 3.8 ? 250 : 370} tone="err" width={200} height={50} size={20} opacity={full ? 1 : 0}>
        ✗ disk full
      </Box>
      <Text x={260} y={250} size={20} fill="#fecdd3" opacity={progress(frame, 3.8, 0.3)}>half a file, for good</Text>
      <Caption
        frame={frame}
        lines={[
          [0, 'writeFile empties the file, then fills it.'],
          [2.4, 'The disk is full: the old content is gone.'],
          [3.8, 'The same failure, next to the file and not in it.'],
          [5.6, 'The temporary file goes. The old one was never touched.'],
          [7, 'And when it works, one rename puts it in place.'],
        ]}
      />
    </Stage>
  )
}

/** One round of the race: two clicks, two requests, one card. `guard` is what keeps the first answer off the card. */
const Round: FC<{ frame: number; guard?: 'abort' | 'ignore' | undefined }> = ({ frame, guard }) => {
  const aborts = guard === 'abort'
  const t = frame / FPS
  const grace = 1.2
  const slow = steady(frame, 0.5, 3)
  const cut = aborts ? Math.min(slow, (grace - 0.5) / 3) : slow
  const fast = steady(frame, grace, 1.1)
  const stale = !guard && slow === 1
  const ignored = guard === 'ignore' && slow === 1
  const card = stale ? 'Ada' : fast === 1 ? 'Grace' : 'Loading…'
  const selected = t >= grace ? 'Grace' : t >= 0.5 ? 'Ada' : ''
  return (
    <>
      {['Ada', 'Grace'].map((name, i) => (
        <Box key={name} x={150} y={130 + i * 130} tone={selected === name ? 'info' : 'none'} width={170} height={66} size={26}>
          {name}
        </Box>
      ))}
      {[{ y: 130, done: cut }, { y: 260, done: fast }].map(({ y, done }, i) => (
        <g key={y}>
          <path d={`M270 ${y}H750`} stroke="#2e2e33" strokeWidth={16} strokeLinecap="round" />
          {done > 0 && (
            <path
              d={`M270 ${y}H${270 + 480 * done}`} strokeWidth={16} strokeLinecap="round"
              stroke={i ? color('ok') : (aborts && t >= grace) || ignored ? color('none') : stale ? color('err') : color('wait')}
            />
          )}
        </g>
      ))}
      {aborts && t >= grace && (
        <Box x={450} y={130} tone="err" width={120} height={46} size={20} opacity={progress(frame, grace, 0.2)}>abort</Box>
      )}
      {ignored && (
        <Box x={690} y={130} tone="none" width={150} height={46} size={20} opacity={progress(frame, 3.5, 0.2)}>ignored</Box>
      )}
      <Box
        x={970} y={195} tone={stale ? 'err' : fast === 1 ? 'ok' : 'none'} width={300} height={130} size={36}
        scale={1 + 0.06 * (stale ? 1 - progress(frame, 3.5, 0.5) : 0)}
      >
        {card}
      </Box>
      <Text x={970} y={300} size={20}>the card</Text>
    </>
  )
}

const Race: FC<{ guard: 'abort' | 'ignore'; lines: [from: number, text: string][] }> = ({ guard, lines }) => {
  const frame = useCurrentFrame()
  const second = 5.4 * FPS
  return (
    <Stage>
      <Round frame={frame < second ? frame : frame - second} guard={frame < second ? undefined : guard} />
      <Caption
        frame={frame}
        lines={[
          [0, 'Click on Ada, then on Grace.'],
          [2.3, 'Grace is here first …'],
          [3.5, '… and then Ada takes the card.'],
          ...lines,
        ]}
      />
    </Stage>
  )
}

const ReactRace: FC = () => (
  <Race
    guard="abort"
    lines={[
      [5.4, 'The same clicks, one AbortController per run.'],
      [6.6, 'The second click ends the first request.'],
      [8.9, 'Nothing is left that could come too late.'],
    ]}
  />
)

/** The Vue composable cancels nothing: it ignores what an outdated run brings. */
const VueRace: FC = () => (
  <Race
    guard="ignore"
    lines={[
      [5.4, 'The same clicks, and each run has a number.'],
      [7.7, 'Grace is here first again …'],
      [8.9, '… and the answer of an older run is ignored.'],
    ]}
  />
)

/** One call gets its answer. During the next one, the worker crashes, and the caller hears about it. */
const WorkerResults: FC = () => {
  const frame = useCurrentFrame()
  const t = frame / FPS
  const second = t >= 5
  const start = second ? 5.2 : 0.6
  const there = progress(frame, start + 0.3, 0.8)
  const back = progress(frame, 2.6, 0.8)
  const crashed = t >= 6.8
  const settled = second ? t >= 7.6 : t >= 3.5
  const pending = t >= start && !settled
  return (
    <Stage>
      <path d="M600 40V400" stroke="#52525b" strokeWidth={4} strokeDasharray="4 16" />
      <Text x={80} y={64} anchor="start">main thread</Text>
      <Text x={1120} y={64} anchor="end">worker</Text>
      <Box x={220} y={150} tone={t >= start ? 'info' : 'none'} width={250} opacity={t >= start ? 1 : 0.5}>
        {second ? 'factorial(3)' : 'factorial(5)'}
      </Box>
      <Box x={980} y={215} tone={crashed ? 'err' : there === 1 ? 'info' : 'none'} width={250} height={90} size={26}>
        {crashed ? '✗ crash' : there === 1 && !second ? '5! = 120' : 'factorial'}
      </Box>
      {there > 0 && there < 1 && (
        <Box x={mix(430, 780, there)} y={150} tone="info" width={220} height={46} size={20}>
          {second ? '{ id: 1, n: 3 }' : '{ id: 0, n: 5 }'}
        </Box>
      )}
      {back > 0 && back < 1 && !second && (
        <Box x={mix(740, 480, back)} y={280} tone="ok" width={250} height={46} size={18}>{'{ ok, value: 120 }'}</Box>
      )}
      <Box x={220} y={235} tone="wait" width={250} height={46} size={20} opacity={pending ? 1 : 0}>
        {`waiting: #${second ? 1 : 0}`}
      </Box>
      <Box
        x={220} y={320} tone={second ? 'err' : 'ok'} width={300} size={second ? 22 : 26}
        opacity={settled ? progress(frame, second ? 7.6 : 3.5, 0.3) : 0}
      >
        {second ? 'Err(WorkerFailed)' : 'Ok(120)'}
      </Box>
      <Caption
        frame={frame}
        lines={[
          [0, 'A call gets a number and waits.'],
          [2.6, 'The answer is packed into a plain object …'],
          [3.5, '… and is a real Result again.'],
          [5, 'The next call. This time, the worker crashes.'],
          [7.6, 'The caller gets an answer all the same.'],
        ]}
      />
    </Stage>
  )
}

/** Two tracks. `21` stays on the upper one, `abc` leaves it and comes back. */
const Transforming: FC = () => {
  const frame = useCurrentFrame()
  const t = frame / FPS
  const second = t >= 5
  const [up, down] = [150, 320]
  const x = mix(120, 1080, steady(frame, second ? 5.6 : 0.6, second ? 4.4 : 3.6))
  const gates = [
    { name: 'andThen', at: 320, acts: 'ok' },
    { name: 'map', at: 520, acts: 'ok' },
    { name: 'mapErr', at: 720, acts: 'err' },
    { name: 'orElse', at: 920, acts: 'err' },
  ] as const
  const [andThen, map, mapErr, orElse] = [320, 520, 720, 920]
  const failed = second && x >= andThen && x < orElse
  /** The height of the track at `at`: the second value goes down after `andThen` and up after `orElse`. */
  const height = (at: number) => {
    if (!second) return up
    const ramp = (from: number) => Math.min(Math.max((at - from) / 90, 0), 1)
    return mix(up, down, ramp(andThen) - ramp(orElse))
  }
  const label = second
    ? x < andThen ? "Ok('abc')" : x < mapErr ? 'Err(Invalid)' : x < orElse ? "Err('no number')" : 'Ok(0)'
    : x < andThen ? "Ok('21')" : x < map ? 'Ok(21)' : 'Ok(42)'
  const trail = Array.from({ length: 97 }, (_, i) => 120 + i * 10).filter(at => at <= x)
  return (
    <Stage>
      <Text x={40} y={up + 8} anchor="start" size={24} fill="#a7f3d0">Ok</Text>
      <Text x={40} y={down + 8} anchor="start" size={24} fill="#fecdd3">Err</Text>
      <path d={`M120 ${up}H1080`} stroke="#14532d" strokeWidth={6} />
      <path d={`M120 ${down}H1080`} stroke="#5b1a2a" strokeWidth={6} />
      <path
        d={`M120 ${up}${trail.map(at => `L${at} ${height(at)}`).join('')}`} fill="none"
        stroke="#e4e4e7" strokeWidth={6} strokeLinejoin="round"
      />
      {gates.map(({ name, at, acts }) => {
        const works = acts === (second && at > andThen ? 'err' : 'ok')
        const reached = x >= at
        const y = acts === 'ok' ? up : down
        return (
          <g key={name}>
            <path d={`M${at} 78V${y}`} stroke="#52525b" strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round" />
            <circle cx={at} cy={y} r={11} fill="#1b1b1f" stroke={color(reached && works ? acts : 'none')} strokeWidth={5} />
            <Box x={at} y={52} width={150} height={50} size={22} tone={reached && works ? acts : 'none'}>
              {name}
            </Box>
            <Text x={at} y={down + 62} size={18} opacity={reached ? 1 : 0}>{works ? 'runs' : 'skipped'}</Text>
          </g>
        )
      })}
      <Box x={x} y={height(x)} tone={failed ? 'err' : 'ok'} width={label.length * 14 + 36} height={52} size={22}>{label}</Box>
      <Caption
        frame={frame}
        lines={[
          [0, 'A success stays on the upper track.'],
          [2.7, 'The two methods for errors let it pass.'],
          [5, 'This text is no number: andThen changes the track.'],
          [7.2, 'Down here map is skipped, and mapErr runs.'],
          [9.2, 'orElse has a plan B and leads back.'],
        ]}
      />
    </Stage>
  )
}

/** Three steps, the second one fails: once started together, once one by one. */
const Parallel: FC = () => {
  const frame = useCurrentFrame()
  const t = frame / FPS
  const second = t >= 5.2
  const begin = second ? 5.7 : 0.6
  const steps = [
    { name: 'getUser', from: 0, takes: 1.2, fails: false },
    { name: 'getTeam', from: second ? 1.2 : 0, takes: 0.8, fails: true },
    { name: 'getPlan', from: second ? Infinity : 0, takes: 3, fails: false },
  ]
  const end = second ? 2 : 3
  const elapsed = Math.min(Math.max(t - begin, 0), end)
  const ended = t >= begin + end
  return (
    <Stage>
      <Text x={60} y={52} anchor="start" size={26} fill="#e4e4e7">
        {second ? 'one by one: Result.genAsync' : 'all at once: Promise.all'}
      </Text>
      {steps.map(({ name, from, takes, fails }, i) => {
        const y = 125 + i * 95
        const done = Math.min(Math.max(elapsed - from, 0), takes)
        const finished = done === takes
        const left = 270 + (Number.isFinite(from) ? from : 0) * 190
        return (
          <g key={name}>
            <Box x={145} y={y} tone={done > 0 ? 'info' : 'none'} width={170} height={58} size={22}>{name}</Box>
            <path d={`M270 ${y}H840`} stroke="#2e2e33" strokeWidth={16} strokeLinecap="round" />
            {done > 0 && (
              <path
                d={`M${left} ${y}H${left + done * 190}`} strokeWidth={16} strokeLinecap="round"
                stroke={color(finished ? (fails ? 'err' : 'ok') : 'wait')}
              />
            )}
            {finished && fails && (
              <Box x={left + takes * 190 + 80} y={y} tone="err" width={90} height={44} size={20}>Err</Box>
            )}
            {second && ended && done === 0 && <Text x={555} y={y - 18} size={20}>never started</Text>}
          </g>
        )
      })}
      <Box x={1025} y={190} tone={ended ? 'err' : 'none'} width={270} height={90} size={24}>
        {ended ? 'Err(NotFound)' : 'waiting …'}
      </Box>
      <Text x={1025} y={275} size={26} fill="#e4e4e7">{`${elapsed.toFixed(1)} s`}</Text>
      <Caption
        frame={frame}
        lines={[
          [0, 'Three steps start together. The second one fails …'],
          [2.4, '… but Promise.all waits for every step.'],
          [5.2, 'One after the other, the first Err is the end.'],
          [8.6, 'Together is faster if all goes well. This way, no step is wasted.'],
        ]}
      />
    </Stage>
  )
}

/** The third connection fails and the others are closed. Then all three open and move to the caller. */
const Cleanup: FC = () => {
  const frame = useCurrentFrame()
  const t = frame / FPS
  const second = t >= 5.6
  const connections = [
    { name: 'db', opens: second ? 5.9 : 0.6, closes: second ? Infinity : 4 },
    { name: 'cache', opens: second ? 6.6 : 1.4, closes: second ? Infinity : 3.2 },
    { name: 'queue', opens: second ? 7.3 : 2.2, closes: Infinity },
  ]
  const moved = second ? progress(frame, 8.4, 0.8) : 0
  return (
    <Stage>
      {[{ x: 600, name: 'stack' }, { x: 990, name: 'caller' }].map(({ x, name }) => (
        <g key={name}>
          <Text x={x} y={52} size={24}>{name}</Text>
          <path d={`M${x - 145} 90V385H${x + 145}V90`} fill="none" stroke="#52525b" strokeWidth={4} strokeLinejoin="round" />
        </g>
      ))}
      {connections.map(({ name, opens, closes }, i) => {
        const fails = !second && name === 'queue'
        const tried = t >= opens
        const y = 335 - i * 90
        const inside = progress(frame, opens + 0.1, 0.45)
        const gone = Number.isFinite(closes) ? progress(frame, closes, 0.5) : 0
        return (
          <g key={name}>
            <Box x={210} y={100 + i * 90} width={260} size={20} tone={!tried ? 'none' : fails ? 'err' : 'ok'}>
              {`${fails && tried ? '✗ ' : ''}connect('${name}')`}
            </Box>
            {!fails && tried && (
              <Box
                x={mix(mix(400, 600, inside), 990, moved)} y={y} width={240} height={64}
                tone={gone > 0 ? 'none' : 'info'} opacity={inside * (1 - gone)}
              >
                {gone > 0 ? `close ${name}` : name}
              </Box>
            )}
          </g>
        )
      })}
      {!second && t >= 4.6 && (
        <Box x={990} y={245} tone="err" width={264} size={20} opacity={progress(frame, 4.6, 0.3)}>Err(ConnectFailed)</Box>
      )}
      <Caption
        frame={frame}
        lines={[
          [0, 'Every connection that opens goes on the stack.'],
          [2.2, 'The third one fails.'],
          [3.2, 'The open ones are closed, the last one first.'],
          [5.6, 'This time, all three open.'],
          [8.4, 'stack.move() hands them to the caller.'],
        ]}
      />
    </Stage>
  )
}

/** Two signups with one email at the same moment. `unique` is the index in the database. */
const SignupRace: FC = () => {
  const frame = useCurrentFrame()
  const second = 5.2
  const unique = frame / FPS >= second
  const t = frame / FPS - (unique ? second : 0)
  const at = (from: number) => progress(frame, from + (unique ? second : 0), 0.3)
  const rejected = unique && t >= 3.2
  return (
    <Stage>
      <Text x={960} y={52} size={24}>{unique ? 'users, email unique' : 'users'}</Text>
      <path d="M810 80V370H1110V80" fill="none" stroke={unique ? color('info') : '#52525b'} strokeWidth={4} strokeLinejoin="round" />
      {[0, 1].map(i => {
        const y = 140 + i * 150
        const late = i * 0.4
        const failed = i === 1 && rejected
        return (
          <g key={i}>
            <path d={`M130 ${y}H${mix(130, failed ? 600 : 780, steady(frame, 0.5 + late + (unique ? second : 0), 2.4))}`} stroke="#3f3f46" strokeWidth={6} />
            <Box x={150} y={y} tone="info" width={200} size={22}>ada@x.org</Box>
            <Box x={410} y={y} tone={t >= 1.5 + late ? 'ok' : 'wait'} width={210} size={20} opacity={at(0.8 + late)}>
              {t >= 1.5 + late ? 'free? yes' : 'free? …'}
            </Box>
            <Box x={655} y={y} tone={failed ? 'err' : 'none'} width={210} size={20} opacity={at(2.4 + late)}>
              {failed ? 'EmailTaken' : 'insert'}
            </Box>
            {!(unique && i === 1) && (
              <Box x={960} y={330 - i * 80} tone={!unique && t >= 3.2 ? 'err' : 'ok'} width={240} height={60} size={22} opacity={at(2.8 + late)}>
                ada@x.org
              </Box>
            )}
          </g>
        )
      })}
      <Caption
        frame={frame}
        lines={[
          [0, 'Two signups with the same email, at the same moment.'],
          [1.9, 'Both ask first, and both hear: it is free.'],
          [3.4, 'Now the account exists twice.'],
          [5.2, 'The same again, with a unique index.'],
          [8.4, 'The insert decides, and the second one gets an answer.'],
        ]}
      />
    </Stage>
  )
}

/** File name → the scene and its length. */
export const scenes: Record<string, { scene: FC; seconds: number }> = {
  'http-client': { scene: HttpClient, seconds: 9.5 },
  'transactions': { scene: Transactions, seconds: 11 },
  'atomic-writes': { scene: AtomicWrites, seconds: 11 },
  'react-race': { scene: ReactRace, seconds: 11 },
  'worker-results': { scene: WorkerResults, seconds: 10 },
  'vue-race': { scene: VueRace, seconds: 11 },
  'transforming': { scene: Transforming, seconds: 11.5 },
  'parallel': { scene: Parallel, seconds: 11 },
  'signup-race': { scene: SignupRace, seconds: 10.5 },
  'cleanup': { scene: Cleanup, seconds: 11 },
}
