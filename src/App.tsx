import { ConsoleGuideOverlay, GUIDE_KEY } from "./components/ConsoleGuideOverlay"
import { TelemetryReplay } from "./components/TelemetryReplay"
import { FleetGrid } from "./components/FleetGrid"
import { LandingView } from "./components/LandingView"
import { Activity, useEffect, useEffectEvent, useMemo, useState } from "react"
import {
  applyPolicy,
  createInitialFleet,
  injectEdgeCase,
  resolveBotToAutonomous,
} from "./core/fleetSimulator"
import { evaluateCommand } from "./core/arbiter"
import { policies } from "./core/policies"
import type { DomainId } from "./core/policies"
import { createEpisodeLog } from "./core/trainingLogger"
import type { BotUnit, TrainingEpisodeLog } from "./core/types"
import { TopTelemetryBar } from "./components/TopTelemetryBar"
import { FleetQueueRail } from "./components/FleetQueueRail"
import { DualCamHud } from "./components/DualCamHud"
import { ContextControlPanel } from "./components/ContextControlPanel"
import { ScenarioBar } from "./components/ScenarioBar"

const replay = {
  WIFI_DEAD_ZONE: [
    "3s ago: Link stable",
    "2s ago: Latency spike",
    "1s ago: Safe stop",
  ],
  OUT_OF_STOCK: [
    "3s ago: Approach",
    "2s ago: Shelf scan",
    "1s ago: Item missing",
  ],
  SHOPPER_PAUSE: [
    "3s ago: Navigating",
    "2s ago: Shopper detected",
    "1s ago: Auto-pause",
  ],
}
const origin = { x: 0, y: 0, force: 0 }

type Level = "INFO" | "WARN" | "ERROR"

function eventLine(time: Date, level: Level, node: string, message: string) {
  const stamp = time.toLocaleTimeString("en-GB", {
    timeZone: "America/Los_Angeles",
  })
  return `[${stamp}] [${level}] /${node}: ${message}`
}

function initialEvents(time: Date) {
  return [
    eventLine(time, "INFO", "fleet/supervisor", "4 robots online"),
    eventLine(time, "INFO", "rev03/camera", "RGB-D streams ready"),
    eventLine(
      time,
      "WARN",
      "rev03/grasp_planner",
      "confidence 0.36 < 0.65 threshold",
    ),
  ]
}

function emergencyStop(bot: BotUnit): BotUnit {
  return {
    ...bot,
    status: "SAFE_STOP",
    telemetry: { ...bot.telemetry, speedCapMs: 0, staleFrame: true },
    exception: {
      kind: "NETWORK_DEGRADED",
      title: "Emergency stop",
      detail: "Operator engaged ESTOP ALL.",
      elapsedSec: 0,
      requiresHuman: true,
      confidencePct: 100,
    },
  }
}

function useWorkcell() {
  const [domain, setDomain] = useState<DomainId>("grocery_produce")
  const [fleet, setFleet] = useState(createInitialFleet)
  const [controls, setControls] = useState<Record<string, typeof origin>>({})

  function switchDomain(next: DomainId) {
    if (next === domain) return
    setDomain(next)
    setControls({})
    setFleet((prev) => prev.map((bot) => ({
      ...bot,
      status: bot.status === "TELEOP_ACTIVE"
        ? (bot.exception ? "INTERVENTION_NEEDED" : "AUTONOMOUS")
        : bot.status,
      telemetry: { ...bot.telemetry, gripForceN: 0 },
    })))
  }

  return { policy: policies[domain], switchDomain, fleet, setFleet, controls, setControls }
}

export default function App() {
  const workcell = useWorkcell()
  const [live, setLive] = useState(() => typeof window === "undefined" || window.location.hash === "#console")

  useEffect(() => {
    function syncView() {
      setLive(window.location.hash === "#console")
      window.scrollTo(0, 0)
    }
    window.addEventListener("hashchange", syncView)
    return () => window.removeEventListener("hashchange", syncView)
  }, [])

  return (
    <>
      <Activity mode={live ? "hidden" : "visible"}>
        <LandingView onLaunch={workcell.switchDomain} />
      </Activity>
      <Activity mode={live ? "visible" : "hidden"}>
        <LiveConsole {...workcell} />
      </Activity>
    </>
  )
}

function LiveConsole({
  policy, switchDomain, fleet, setFleet, controls, setControls,
}: ReturnType<typeof useWorkcell>) {
  const [selected, select] = useState("REV-03")
  const [stopped, setStopped] = useState(false)
  const [buffered, setBuffered] = useState(0)
  const [modes, setModes] = useState<Record<string, "RGB" | "DEPTH" | "MASK">>({})
  const [replayKey, setReplayKey] = useState(0)
  const [scenario, setScenario] = useState(0)
  const [logs, setLogs] = useState<TrainingEpisodeLog[]>([])
  const [clamps, setClamps] = useState(0)
  const [safeStops, setSafeStops] = useState(0)
  const gradeCounts = useMemo(() => {
    const counts = { CLEAN_AUTONOMOUS: 0, HUMAN_RECOVERY: 0, INVALID_TELEMETRY: 0 }
    for (const episode of logs) {
      if (episode.grade) counts[episode.grade]++
    }
    return counts
  }, [logs])
  const [now, setNow] = useState(() => new Date())
  const [events, setEvents] = useState(() => initialEvents(now))
  function record(level: Level, node: string, message: string) {
    const robot = selected.toLowerCase().replace("-", "")
    const path = node.startsWith("fleet/") ? node : robot + "/" + node
    const line = eventLine(new Date(), level, path, message)
    setEvents((previous) => [...previous.slice(-2), line])
  }
  const control = controls[selected] ?? origin
  function setControl(next: typeof origin, id = selected) {
    setControls((prev) => ({ ...prev, [id]: next }))
  }
  const [resolutions, setResolutions] = useState({ count: 0, seconds: 0 })
  const [shift, setShift] = useState({ autonomous: 0, total: 0 })

  const visible = fleet.map((unit) => {
    const current = applyPolicy(unit, policy)
    return stopped ? emergencyStop(current) : current
  })
  const activeCount = visible.filter((b) => b.status === "AUTONOMOUS").length
  const sampleShift = useEffectEvent(() => {
    setShift((prev) => ({
      autonomous: prev.autonomous + activeCount,
      total: prev.total + fleet.length,
    }))
  })
  const [notice, setNotice] = useState("")
  useEffect(() => {
    const timer = setInterval(() => {
      sampleShift()
      setNow(new Date())
      setFleet((prev) =>
        prev.map((b) =>
          b.exception
            ? {
                ...b,
                exception: {
                  ...b.exception,
                  elapsedSec: b.exception.elapsedSec + 1,
                },
              }
            : b,
        ),
      )
    }, 1000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(""), 2000)
    return () => clearTimeout(timer)
  }, [notice])

  const bot = visible.find((b) => b.id === selected)!
  const manual = fleet.find((b) => b.status === "TELEOP_ACTIVE")
  const decision = evaluateCommand({
    kind: bot.status === "AUTONOMOUS" ? "autonomous" : "manual",
    requestedForceN: control.force,
  }, bot.telemetry, policy)
  const locked =
    !decision.executed ||
    stopped ||
    bot.telemetry.staleFrame ||
    bot.status === "SAFE_STOP" ||
    bot.status === "AUTO_PAUSED" ||
    Boolean(manual && manual.id !== selected)
  function updateControl(next: typeof origin) {
    if (locked || bot.status !== "TELEOP_ACTIVE") return
    const result = evaluateCommand(
      { kind: "grasp", requestedForceN: next.force }, bot.telemetry, policy,
    )
    if (!result.executed) return
    setControl(next)
    const { appliedForceN } = result
    if (appliedForceN !== next.force && control.force !== next.force) {
      setClamps(count => count + 1)
      record("WARN", "gripper", `clamped ${next.force}N to ${appliedForceN}N`)
    }
    setFleet((prev) =>
      prev.map((b) =>
        b.id === selected
          ? { ...b, telemetry: { ...b.telemetry, gripForceN: appliedForceN } }
          : b,
      ),
    )
  }
  function targetPoint(point: { x: number; y: number }) {
    if (locked || bot.status !== "TELEOP_ACTIVE") return
    updateControl({ ...control, x: (point.x - 0.5) * 200, y: (point.y - 0.5) * 200 })
    record("INFO", "grasp_planner", "operator 2D point-prompt received")
  }
  function resolve(
    log: Omit<TrainingEpisodeLog, "id" | "timestampIso" | "botId">,
    substitute: boolean,
  ) {
    if (locked) return
    const episode = createEpisodeLog({
      ...log,
      domain: policy.id,
      grade: decision.grade,
      botId: selected,
      timestampIso: new Date().toISOString(),
    })
    record(
      "INFO",
      "training",
      `${episode.rootCause} · ${episode.retainForTraining ? "retained" : "discarded"} · ${episode.resolutionMethod}`,
    )
    const incident = bot.exception
    if (incident?.requiresHuman)
      setResolutions((prev) => ({
        count: prev.count + 1,
        seconds: prev.seconds + incident.elapsedSec,
      }))
    setLogs((prev) => [...prev, episode])
    setFleet((prev) =>
      resolveBotToAutonomous(prev, selected).map((b) =>
        b.id !== selected
          ? b
          : {
              ...b,
              telemetry: { ...b.telemetry, gripForceN: 0 },
              ...(substitute && b.suggestedSubstitute
                ? {
                    itemName: b.suggestedSubstitute,
                    substitutionsAllowed: false,
                  }
                : {}),
            },
      ),
    )
    setControl(origin)
    setNotice(
      selected +
        " · " +
        (log.retainForTraining ? "Clean demo retained" : "Fault discarded"),
    )
  }
  const [guideOpen, setGuideOpen] = useState(false)
  useEffect(() => {
    try {
      if (!localStorage.getItem(GUIDE_KEY)) setGuideOpen(true)
    } catch {
      setGuideOpen(true)
    }
  }, [])

  function dismissGuide() {
    setGuideOpen(false)
    try {
      localStorage.setItem(GUIDE_KEY, "1")
    } catch {
      // Storage can be disabled in private browsing.
    }
  }

  function toggleStop() {
          if (!stopped) setSafeStops(count => count + 1)
          if (manual) {
            setFleet((prev) =>
              prev.map((b) =>
                b.id === manual.id
                  ? {
                      ...b,
                      status: b.exception
                        ? "INTERVENTION_NEEDED"
                        : "AUTONOMOUS",
                      telemetry: { ...b.telemetry, gripForceN: 0 },
                    }
                  : b,
              ),
            )
            setControl(origin, manual.id)
          }
          record(
            stopped ? "INFO" : "ERROR",
            "fleet/safety",
            stopped ? "ESTOP cleared" : "ESTOP ALL engaged",
          )
          setStopped(!stopped)
  }
  const handleShortcut = useEffectEvent((event: KeyboardEvent) => {
    if (guideOpen || event.repeat || event.isComposing || event.defaultPrevented ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        document.querySelector("dialog[open]")) return
    const target = event.target
    if (target instanceof HTMLElement &&
        (target.isContentEditable || target.closest("input, textarea, select"))) return
    if (event.key === " ") {
      event.preventDefault()
      toggleStop()
    } else if (/^[1-4]$/.test(event.key)) {
      event.preventDefault()
      select("REV-0" + event.key)
    }
  })
  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleShortcut(event)
    window.addEventListener("keydown", listener)
    return () => window.removeEventListener("keydown", listener)
  }, [])
  return (
    <div className="console">
      {guideOpen && <ConsoleGuideOverlay dismiss={dismissGuide} />}
      <TopTelemetryBar domain={policy.id} switchDomain={switchDomain} buffered={buffered}
        logs={logs}
        resolutions={resolutions}
        autonomy={
          shift.total
            ? shift.autonomous / shift.total
            : activeCount / fleet.length
        }
        fleet={visible}
        now={now}
        stopped={stopped}
        toggle={toggleStop}
        openGuide={() => setGuideOpen(true)}
      />
      <main>
        <div className="workbench">
          <FleetGrid fleet={visible} policy={policy} selected={selected} select={select} modes={modes} onTarget={locked ? undefined : targetPoint}
            changeMode={(id, mode) => setModes(prev => ({ ...prev, [id]: mode }))} />
        <DualCamHud
          domain={policy.id}
          mode={modes[selected] ?? "RGB"}
          onMode={mode => setModes(prev => ({ ...prev, [selected]: mode }))}
          now={now}
          events={events}
          bot={bot}
          offset={control}
          onTarget={locked ? undefined : targetPoint}
          stopped={stopped}
        />
        </div>
        <div className="operator-rail">
        <FleetQueueRail
          fleet={visible}
          selected={selected}
          select={select}
          logs={logs}
        />
        <section className="grader">
          <h3>Active arbiter &amp; episode grader</h3>
          <strong className={decision.grade === "INVALID_TELEMETRY" ? "red" : decision.grade === "HUMAN_RECOVERY" ? "amber" : "green"}>{decision.grade}</strong>
          <div className="eval-counts mono" role="group" aria-label="Session episode grades and arbiter events">
            {Object.entries(gradeCounts).map(([grade, count]) => (
              <span key={grade}>{grade} <b>{count}</b></span>
            ))}
            <span>CLAMPS <b>{clamps}</b></span>
            <span>SAFE-STOP <b>{safeStops}</b></span>
          </div>
          <details className="policy-spec">
            <summary>Policy spec · {policy.shortLabel}</summary>
            <p className="mono">
              Max grip {policy.maxGripForceN} N · {policy.graspPrimitive} ·
              Latency lock ≥{policy.staleFrameMs} ms · Packet loss lock ≥{policy.maxPacketLossPct}% ·
              Recovery: {policy.recoveryMacro}
            </p>
          </details>
        </section>
        <ContextControlPanel
          recoveryMacro={policy.recoveryMacro}
          key={[
            policy.id,
            scenario,
            selected,
            bot.status,
            bot.exception?.kind,
            stopped,
          ].join("-")}
          bot={bot}
          locked={locked}
          control={control}
          update={updateControl}
          resolve={resolve}
          engage={() => {
            if (locked) return
            record("INFO", "teleop", "manual control engaged")
            setFleet((prev) =>
              prev.map((b) =>
                b.id === selected ? { ...b, status: "TELEOP_ACTIVE" } : b,
              ),
            )
          }}
        />
        </div>
      </main>
      <TelemetryReplay key={[selected, policy.id, replayKey].join("/")} bot={bot} offset={control} policy={policy} onSize={setBuffered} />
      {notice && (
        <div role="status" className="notice">
          {notice}
        </div>
      )}
      <ScenarioBar
        disabled={stopped || bot.status === "SAFE_STOP"}
        inject={(kind) => {
          if (kind === "WIFI_DEAD_ZONE") {
            setSafeStops(count => count + 1)
            record("ERROR", "network", "340ms · 11.5% loss · SAFE-STOP")
          } else if (kind === "OUT_OF_STOCK")
            record("WARN", "inventory", "out of stock · review needed")
          else record("INFO", "proximity", "shopper detected · auto-paused")
          setControl(origin)
          setScenario((n) => n + 1)
          setFleet((prev) =>
            injectEdgeCase(prev, selected, kind).map((b) =>
              b.id === selected
                ? {
                    ...b,
                    replaySteps: replay[kind],
                    telemetry: { ...b.telemetry, gripForceN: 0 },
                  }
                : b,
            ),
          )
        }}
        reset={() => {
          setReplayKey((n) => n + 1)
          setScenario((n) => n + 1)
          setEvents(initialEvents(new Date()))
          setFleet(createInitialFleet())
          select("REV-03")
          setControls({})
          setNotice("")
        }}
      />
    </div>
  )
}
