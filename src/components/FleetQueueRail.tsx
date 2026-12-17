import { useRef } from "react"
import {
  ChevronRight,
  Download,
  X,
  Bot,
  Database,
  Layers,
  Timer,
} from "lucide-react"
import { sortFleetByPriority } from "../core/fleetSimulator"
import { summarizeTrainingLogs } from "../core/trainingLogger"
import type { BotUnit, TrainingEpisodeLog } from "../core/types"

export function FleetQueueRail({
  fleet,
  selected,
  select,
  logs,
}: {
  fleet: BotUnit[]
  selected: string
  select: (id: string) => void
  logs: TrainingEpisodeLog[]
}) {
  const ledger = useRef<HTMLDialogElement>(null)
  function exportManifest() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(logs, null, 2)], { type: "application/json" }),
    )
    const link = document.createElement("a")
    link.href = url
    link.download = "revere-training-manifest.json"
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const summary = summarizeTrainingLogs(logs)
  return (
    <aside className="rail flex flex-col">
      <h2>
        <Layers />
        Fleet queue <span className="ml-auto mono">04 UNITS</span>
      </h2>
      <div className="queue">
        {sortFleetByPriority(fleet).map((bot) => {
          const e = bot.exception
          const seconds = e?.elapsedSec ?? 0
          return (
            <button
              key={bot.id}
              className={"card " + bot.status}
              aria-pressed={selected === bot.id}
              onClick={() => select(bot.id)}
            >
              <div className="flex items-center gap-2">
                <Bot size={18} />
                <strong className="text-base">{bot.id}</strong>
                <span className="badge ml-auto">
                  {bot.status.replaceAll("_", " ")}
                </span>
              </div>
              <div className="flex justify-between muted">
                <span>{bot.aisle}</span> {bot.orderId}
              </div>
              {bot.status === "AUTO_PAUSED" ? (
                <small>SHOPPER IN AISLE · NO ACTION NEEDED</small>
              ) : e ? (
                <>
                  <div className="tone flex items-center gap-1">
                    <b className="mr-auto">{e.title}</b>
                    <Timer size={13} />
                    {String(Math.floor(seconds / 60)).padStart(2, "0")}:
                    {String(seconds % 60).padStart(2, "0")}
                  </div>
                  <div className="flex justify-between muted">
                    Confidence <b className="tone">{e.confidencePct}%</b>
                  </div>
                </>
              ) : (
                <div className="flex justify-between">
                  {bot.itemName}
                  <b>{bot.progressPct}%</b>
                </div>
              )}
              <div className="track">
                <div
                  style={{ width: (e?.confidencePct ?? bot.progressPct) + "%" }}
                />
              </div>
            </button>
          )
        })}
      </div>
      <button
        className="capture mt-auto"
        aria-haspopup="dialog"
        onClick={() => ledger.current?.showModal()}
      >
        <h3>
          <Database />
          Training dataset capture <ChevronRight className="ml-auto" />
        </h3>
        <div className="grid grid-cols-2 mt-3 muted">
          <div>
            <strong className="green text-xl block">
              {summary.retainedClean}
            </strong>
            Clean Demos
          </div>
          <div className="border-l border-slate-700 pl-4">
            <strong className="text-xl block">{summary.discardedFaults}</strong>
            Discarded Faults
          </div>
        </div>
      </button>
      <button className="export-action" onClick={exportManifest}><Download /> Export Eval Manifest (.json)</button>
      <dialog ref={ledger} aria-labelledby="ledger-title" className="ledger">
        <h2 id="ledger-title">
          <Database />
          Training dataset · {logs.length}
          <button
            className="ml-auto"
            aria-label="Close training dataset"
            onClick={() => ledger.current?.close()}
          >
            <X />
          </button>
        </h2>
        <div className="overflow-y-auto">
          {!logs.length && (
            <p className="p-5">
              No episodes yet. Complete a training handoff to inspect it here.
            </p>
          )}
          {logs
            .slice()
            .reverse()
            .map((log) => (
              <section key={log.id}>
                <div className="flex items-center gap-3">
                  <strong>{log.botId}</strong>
                  <time dateTime={log.timestampIso} className="mono">
                    {log.timestampIso.replace("T", " ").slice(0, 19)} UTC
                  </time>
                  <span
                    className={
                      "badge ml-auto " +
                      (log.retainForTraining ? "green" : "AUTO_PAUSED")
                    }
                  >
                    {log.retainForTraining ? "KEEP" : "DISCARD"}
                  </span>
                </div>
                <div className="mono mt-2">
                  {log.grade && <div>{log.domain} · {log.grade}</div>}
                  {log.rootCause} · {log.resolutionMethod}
                </div>
              </section>
            ))}
        </div>
        <div className="p-4 border-t border-slate-800">
          <button onClick={exportManifest}>
            <Download />
            Export Manifest (.json)
          </button>
        </div>
      </dialog>
    </aside>
  )
}
