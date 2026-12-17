import type { BotUnit } from "../core/types"
import type { DomainPolicy } from "../core/policies"

type Mode = "RGB" | "DEPTH" | "MASK"

export function FleetGrid({ fleet, policy, selected, select, modes, changeMode, onTarget }: {
  fleet: BotUnit[]
  policy: DomainPolicy
  selected: string
  select: (id: string) => void
  modes: Record<string, Mode>
  onTarget?: (point: { x: number; y: number }) => void
  changeMode: (id: string, mode: Mode) => void
}) {
  return <div className="fleet-grid" aria-label="Fleet supervision">
    {fleet.map(bot => <div className={'unit ' + bot.status} key={bot.id}>
      <button className="unit-select" aria-pressed={selected === bot.id} onClick={() => select(bot.id)}>
        <strong>{bot.id}</strong><small>{policy.shortLabel}</small><span className="mono">{bot.telemetry.latencyMs} ms</span>
        <b className="unit-state">{bot.status.replaceAll("_", " ")}</b>
        <span className="mono">{bot.telemetry.gripForceN} / {policy.maxGripForceN} N</span>
        <progress max={policy.maxGripForceN} value={bot.telemetry.gripForceN} aria-label="Applied grip force" />
      </button>
      {selected === bot.id && bot.status === "TELEOP_ACTIVE" && onTarget && (
        <button className="tile-target" aria-label="Set wrist target on fleet grid"
          onClick={event => {
            const rect = event.currentTarget.getBoundingClientRect()
            onTarget(event.detail === 0 ? { x: 0.5, y: 0.5 } : {
              x: (event.clientX - rect.left) / rect.width,
              y: (event.clientY - rect.top) / rect.height,
            })
          }}>⌖ Wrist target</button>
      )}
      <div className="unit-modes" role="group" aria-label={bot.id + " camera mode"}>
        {(["RGB","DEPTH","MASK"] as const).map(mode => <button key={mode}
          aria-pressed={(modes[bot.id] ?? "RGB") === mode}
          onClick={() => { changeMode(bot.id, mode); select(bot.id) }}>{mode}</button>)}
      </div>
    </div>)}
  </div>
}
