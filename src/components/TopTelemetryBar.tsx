import { summarizeTrainingLogs } from "../core/trainingLogger"
import {
  ChartNoAxesCombined,
  MapPin,
  OctagonPause,
  Radio,
  Signal,
} from "lucide-react"
import type { BotUnit, TrainingEpisodeLog } from "../core/types"

export function TopTelemetryBar({
  fleet,
  logs,
  resolutions,
  autonomy,
  stopped,
  toggle,
  now,
}: {
  fleet: BotUnit[]
  logs: TrainingEpisodeLog[]
  resolutions: { count: number; seconds: number }
  autonomy: number
  stopped: boolean
  toggle: () => void
  now: Date
}) {
  const { retainedClean, total } = summarizeTrainingLogs(logs)
  const percent = (value: number) => (value * 100).toFixed(1) + "%"
  const count = fleet.filter((b) => b.status === "INTERVENTION_NEEDED").length
  return (
    <header className="flex items-center justify-between gap-3 px-5 border-b border-slate-800/80">
      <div className="flex items-center gap-3">
        <svg
          width="36"
          height="36"
          viewBox="0 0 36 36"
          fill="currentColor"
          aria-hidden
        >
          <path d="M2 29 16 5h8L10 29zm12 0L26 9l4 7-8 13zm12 0 6-10 4 7-2 3z" />
        </svg>
        <div>
          <strong className="text-base">Revere Physical AI</strong>
          <small>AISLEGUARD // FLEET CONSOLE</small>
        </div>
      </div>
      <div className="store mono">
        <MapPin size={14} /> STORE #14 · SAN FRANCISCO (SOMA)
      </div>
      <div className="mono flex items-center gap-3">
        <span className="green flex items-center gap-2">
          <Radio size={15} />
          {fleet.length} ROBOTS ONLINE
        </span>
        <span className={count ? "amber" : ""}>
          · {count} INTERVENTION{count > 1 && "S"}
        </span>
        · RATIO 1:{fleet.length}
        <time className="border-l border-slate-700 pl-3 text-slate-200">
          {now.toLocaleTimeString("en-GB", { timeZone: "America/Los_Angeles" })}{" "}
          PT
        </time>
      </div>
      <div className="mono flex gap-2 items-center">
        <Signal size={16} className="green" /> OP-842 // LATENCY: 38ms
      </div>
      <button popoverTarget="shift" className="whitespace-nowrap">
        <ChartNoAxesCombined />
        Shift Metrics
      </button>
      <div popover="auto" id="shift" aria-label="Shift metrics">
        <h3>
          <ChartNoAxesCombined />
          Shift metrics
        </h3>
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
