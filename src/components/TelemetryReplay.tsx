import { useEffect, useEffectEvent, useState, useRef } from "react"
import type { DomainPolicy } from "../core/policies"
import { RingBuffer, SAMPLE_HZ } from "../core/ringBuffer"
import type { BotUnit } from "../core/types"
import { evaluateCommand } from "../core/arbiter"

type Frame = {
  time: number
  x: number
  y: number
  status: BotUnit["status"]
  telemetry: BotUnit["telemetry"]
  grade: ReturnType<typeof evaluateCommand>["grade"]
}

export function TelemetryReplay({ bot, offset, policy, onSize }: {
  bot: BotUnit
  offset: { x: number; y: number }
  policy: DomainPolicy
  onSize: (size: number) => void
}) {
  const [buffer] = useState(() => new RingBuffer<Frame>())
  const [frames, setFrames] = useState<Frame[]>([])
  const [index, setIndex] = useState(0)
  const frame = frames[index]

  const lastReported = useRef(0)
  const capture = useEffectEvent(() => {
    const result = evaluateCommand({
      kind: bot.status === "AUTONOMOUS" ? "autonomous" : "manual",
      requestedForceN: bot.telemetry.gripForceN,
    }, bot.telemetry, policy)
    buffer.push({
      time: Date.now(),
      x: offset.x,
      y: offset.y,
      status: result.executed ? bot.status : "SAFE_STOP",
      telemetry: { ...bot.telemetry },
      grade: result.grade,
    })
    if (lastReported.current !== buffer.size) {
      lastReported.current = buffer.size
      onSize(buffer.size)
    }
  })

  useEffect(() => {
    buffer.clear()
    capture()
    const timer = window.setInterval(capture, 1000 / SAMPLE_HZ)
    return () => window.clearInterval(timer)
  }, [buffer])

  const current = frame ?? buffer.latest()
  const count = frames.length || buffer.size
  const samples = frame ? frames : buffer.toArray()
  // Keep the force ceiling inside the plot, even when every sample is zero.
  const forceY = (force: number) => 20 - 16 * force / policy.maxGripForceN
  const points = samples.map((sample, i) =>
    `${1 + 98 * (buffer.capacity - samples.length + i) / (buffer.capacity - 1)},${forceY(sample.telemetry.gripForceN)}`
  ).join(" ")
  return (
    <section className="replay dock">
      <strong>3 SEC REPLAY <small>{bot.id}</small></strong>
      <input type="range" aria-label="Inspect buffered telemetry"
        min={0} max={Math.max(0, count - 1)} value={frame ? index : Math.max(0, count - 1)}
        onChange={event => {
          if (!frames.length) setFrames(buffer.toArray())
          setIndex(event.target.valueAsNumber)
        }} />
      <button className="broadcast" aria-pressed={!frame} onClick={() => setFrames([])}>
        <span className="relative inline-flex size-2" aria-hidden="true">
          {!frame && <span className="absolute inset-0 rounded-full bg-red-500 opacity-70 motion-safe:animate-ping" />}
          <span className={`relative size-2 rounded-full ${frame ? "bg-current" : "bg-red-500"}`} />
        </span>
        {frame ? "RETURN TO LIVE" : "LIVE"}
      </button>
      <div className="replay-readout mono">
        <svg className="grip-history" viewBox="0 0 100 24" role="img"
          aria-label={`Grip force history in newtons. Dashed line marks the ${policy.maxGripForceN} N ceiling.`}>
          <title>Grip force (N) · dashed ceiling {policy.maxGripForceN} N</title>
          <line x1="0" x2="100" y1={forceY(policy.maxGripForceN)} y2={forceY(policy.maxGripForceN)}
            stroke="#888" strokeDasharray="3 3" />
          <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <span>{current && <>
        {new Date(current.time).toISOString().slice(11,23)} UTC · Frame {frame ? index + 1 : count}/{count}
        · {current.telemetry.latencyMs} ms · {current.telemetry.packetLossPct}% loss · {current.telemetry.gripForceN} N
        · X {current.x.toFixed(1)} / Y {current.y.toFixed(1)} · {current.grade}
      </>}</span></div>
    </section>
  )
}
