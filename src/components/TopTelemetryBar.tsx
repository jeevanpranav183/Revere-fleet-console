import { policies } from "../core/policies"
import type { DomainId } from "../core/policies"
import { SAMPLE_HZ, REPLAY_SECONDS } from "../core/ringBuffer"
import { summarizeTrainingLogs } from "../core/trainingLogger"
import {
  ChartNoAxesCombined,

  OctagonPause,


} from "lucide-react"
import type { BotUnit, TrainingEpisodeLog } from "../core/types"

export function TopTelemetryBar({
  fleet,
  logs,
  resolutions,
  autonomy,
  stopped,
  toggle, openGuide,
  now, domain = "grocery_produce", switchDomain, buffered = 0,
}: {
  fleet: BotUnit[]
  logs: TrainingEpisodeLog[]
  resolutions: { count: number; seconds: number }
  autonomy: number
  stopped: boolean
  openGuide?: () => void
  toggle: () => void
  domain?: DomainId
  switchDomain?: (id: DomainId) => void
  buffered?: number
  now: Date
}) {
  const { retainedClean, total } = summarizeTrainingLogs(logs)
  const percent = (value: number) => (value * 100).toFixed(1) + "%"
  const count = fleet.filter((b) => b.status === "INTERVENTION_NEEDED").length
  return (
    <header className="command">
      <a href="#overview">← Overview</a>
      <strong>FLEET SUPERVISION CONSOLE</strong>
      <select aria-label="Active domain policy" value={domain} onChange={e => switchDomain?.(e.target.value as DomainId)}>
        {Object.values(policies).map(p => <option key={p.id} value={p.id}>{p.shortLabel}</option>)}
      </select>
      <div className="command-pills mono">
        <span>{SAMPLE_HZ}Hz BUFFER: {buffered}/{SAMPLE_HZ * REPLAY_SECONDS}</span>
        <span>ARBITER: ACTIVE</span><span>Autonomy {percent(autonomy)}</span>
        <span>MTTR {resolutions.count ? (resolutions.seconds / resolutions.count).toFixed(1) + " s" : "—"}</span>
      </div>
      <button onClick={openGuide} aria-haspopup="dialog">? Guide</button>
      <button popoverTarget="shift" className="whitespace-nowrap">
        <ChartNoAxesCombined />
        Shift Metrics
      </button>
      <div popover="auto" id="shift" aria-label="Shift metrics">
        <h3>
          <ChartNoAxesCombined />
          Shift metrics
        </h3>
        <p className="mono">{fleet.length} ROBOTS ONLINE · {count} interventions · 1:{fleet.length} · {now.toLocaleTimeString("en-GB", { timeZone: "America/Los_Angeles" })} PT</p>
        <dl>
          <dt>Autonomy Rate</dt>
          <dd className="green">{percent(autonomy)}</dd>
          <dt>Avg MTTR (sec)</dt>
          <dd>
            {resolutions.count
              ? (resolutions.seconds / resolutions.count).toFixed(1)
              : "—"}
          </dd>
          <dt>Resolved Interventions</dt>
          <dd>{resolutions.count}</dd>
          <dt>Clean Training Yield</dt>
          <dd>{total ? percent(retainedClean / total) : "—"}</dd>
        </dl>
        <small className="mt-4">Autonomous robot time · Current session</small>
      </div>
      <button className="estop" aria-pressed={stopped} onClick={toggle}>
        <OctagonPause size={18} />
        {stopped ? "CLEAR ESTOP" : "ESTOP ALL"}
      </button>
    </header>
  )
}
