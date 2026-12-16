import { useEffect, useEffectEvent, useState } from "react"
import {
  createInitialFleet,
  injectEdgeCase,
  resolveBotToAutonomous,
} from "./core/fleetSimulator"
import { clampGripForce } from "./core/safetyRules"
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

export default function App() {
  const [fleet, setFleet] = useState(createInitialFleet)
  const [selected, select] = useState("REV-03")
  const [stopped, setStopped] = useState(false)
  const [scenario, setScenario] = useState(0)
  const [logs, setLogs] = useState<TrainingEpisodeLog[]>([])
  const [now, setNow] = useState(() => new Date())
  const [events, setEvents] = useState(() => initialEvents(now))
  function record(level: Level, node: string, message: string) {
    const robot = selected.toLowerCase().replace("-", "")
    const path = node.startsWith("fleet/") ? node : robot + "/" + node
    const line = eventLine(new Date(), level, path, message)
    setEvents((previous) => [...previous.slice(-2), line])
  }
  const [controls, setControls] = useState<Record<string, typeof origin>>({})
  const control = controls[selected] ?? origin
  function setControl(next: typeof origin, id = selected) {
    setControls((prev) => ({ ...prev, [id]: next }))
  }
  const [resolutions, setResolutions] = useState({ count: 0, seconds: 0 })
  const [shift, setShift] = useState({ autonomous: 0, total: 0 })
  const activeCount = stopped
    ? 0
    : fleet.filter((b) => b.status === "AUTONOMOUS").length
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

  const visible = stopped ? fleet.map(emergencyStop) : fleet
  const bot = visible.find((b) => b.id === selected)!
  const manual = fleet.find((b) => b.status === "TELEOP_ACTIVE")
  const locked =
    stopped ||
    bot.telemetry.staleFrame ||
    bot.status === "SAFE_STOP" ||
    bot.status === "AUTO_PAUSED" ||
    Boolean(manual && manual.id !== selected)
  function updateControl(next: typeof origin) {
    if (locked || bot.status !== "TELEOP_ACTIVE") return
    setControl(next)
    const { appliedForceN, clamped } = clampGripForce(
      next.force,
      bot.gripProfile,
    )
    if (clamped && control.force !== next.force)
      record("WARN", "gripper", `clamped ${next.force}N to ${appliedForceN}N`)
    setFleet((prev) =>
      prev.map((b) =>
        b.id === selected
          ? { ...b, telemetry: { ...b.telemetry, gripForceN: appliedForceN } }
          : b,
      ),
    )
  }
  function resolve(
    log: Omit<TrainingEpisodeLog, "id" | "timestampIso" | "botId">,
    substitute: boolean,
  ) {
    if (locked) return
    const episode = createEpisodeLog({
      ...log,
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
  return (
    <div className="console">
      <TopTelemetryBar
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
        toggle={() => {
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
        }}
      />
      <main>
        <FleetQueueRail
          fleet={visible}
          selected={selected}
          select={select}
          logs={logs}
        />
        <DualCamHud
          now={now}
          events={events}
          bot={bot}
          offset={control}
          onTarget={
            locked
              ? undefined
              : (point) => {
                  setControl({
                    ...control,
                    x: (point.x - 0.5) * 200,
                    y: (point.y - 0.5) * 200,
                  })
                  record(
                    "INFO",
                    "grasp_planner",
                    "operator 2D point-prompt received",
                  )
                }
          }
          stopped={stopped}
        />
        <ContextControlPanel
          key={[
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
      </main>
      {notice && (
        <div role="status" className="notice">
          {notice}
        </div>
      )}
      <ScenarioBar
        disabled={stopped || bot.status === "SAFE_STOP"}
        inject={(kind) => {
          if (kind === "WIFI_DEAD_ZONE")
            record("ERROR", "network", "340ms · 11.5% loss · SAFE-STOP")
          else if (kind === "OUT_OF_STOCK")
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
