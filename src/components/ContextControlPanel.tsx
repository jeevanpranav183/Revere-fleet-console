import { useEffect, useEffectEvent, useState } from "react"
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  CircleDashed,
  Gamepad2,
  PackageX,
  Repeat2,
  RotateCw,
  ScanLine,
  ShieldCheck,
  WandSparkles,
} from "lucide-react"
import type {
  BotUnit,
  ExceptionKind,
  TrainingEpisodeLog,
  TrainingRootCause,
} from "../core/types"

type Control = { x: number; y: number; force: number }
type Action = "r" | "s" | "m" | " "
const causes: Record<ExceptionKind, TrainingRootCause> = {
  GRASP_OCCLUSION: "OCCLUSION",
  NETWORK_DEGRADED: "NETWORK_DROP",
  SHOPPER_PROXIMITY: "SHOPPER",
  GRIP_SLIP: "SLIP",
  OUT_OF_STOCK: "OUT_OF_STOCK",
}
const macros = [
  ["r", "Retry Grasp (Rotate 15°)", RotateCw],
  ["s", "Substitute Item", Repeat2],
  ["m", "Mark Empty / Ping Store Associate", PackageX],
] as const

export function ContextControlPanel({
  bot,
  locked,
  control,
  update,
  engage,
  resolve,
}: {
  bot: BotUnit
  locked: boolean
  control: Control
  update: (next: Control) => void
  engage: () => void
  resolve: (
    log: Omit<TrainingEpisodeLog, "id" | "timestampIso" | "botId">,
    substitute: boolean,
  ) => void
}) {
  const manual = bot.status === "TELEOP_ACTIVE"
  const e = bot.exception
  const profile = bot.gripProfile
  const [pending, setPending] = useState<Action | null>(null)
  const [cause, setCause] = useState<TrainingRootCause>(
    e ? causes[e.kind] : "OCCLUSION",
  )
  const [retain, setRetain] = useState(true)
  const [editing, setEditing] = useState(false)
  function submit() {
    if (!pending || locked) return
    resolve(
      {
        rootCause: cause,
        retainForTraining: retain,
        resolutionMethod: manual ? "MANUAL_TELEOP" : "MACRO",
      },
      pending === "s",
    )
  }
  const autoSubmit = useEffectEvent(submit)
  useEffect(() => {
    if (!pending || editing || locked) return
    const timer = window.setTimeout(autoSubmit, 2000)
    return () => window.clearTimeout(timer)
  }, [pending, editing, locked])
  const substitute = bot.substitutionsAllowed && bot.suggestedSubstitute
  function disabled(action: Action) {
    return (
      locked ||
      (action !== " " && (manual || !e)) ||
      (action === "s" && !substitute)
    )
  }
  function run(action: Action) {
    if (disabled(action) || pending) return
    if (action === " " && !manual) engage()
    else {
      setEditing(false)
      setPending(action)
    }
  }
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        document.querySelector("dialog[open]") ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        event.repeat ||
        (event.target instanceof HTMLElement &&
          event.target.matches("input:not([type=range]),select,textarea"))
      )
        return
      const key = event.key.toLowerCase()
      if (
        key === " " &&
        event.target instanceof HTMLButtonElement &&
        event.target.matches(":focus-visible")
      )
        return
      if (key === "r" || key === "s" || key === "m" || key === " ") {
        event.preventDefault()
        run(key)
      }
    }
    window.addEventListener("keydown", shortcut)
    return () => window.removeEventListener("keydown", shortcut)
  })
  const nudge = (x: number, y: number) =>
    update({
      ...control,
      x: Math.max(-100, Math.min(100, control.x + x)),
      y: Math.max(-100, Math.min(100, control.y + y)),
    })
  return (
    <aside
      className={
        "context overflow-y-auto overscroll-contain motion-safe:scroll-smooth " +
        bot.status
      }
    >
      <section>
        <h3>
          <Box />
          Active item context
        </h3>
        <h4 className="text-lg font-semibold mt-3">{bot.itemName}</h4>
        <dl>
          <dt>Order ID</dt>
          <dd>{bot.orderId}</dd>
          <dt>Substitutions</dt>
          <dd className={substitute ? "green" : ""}>
            {substitute ? "Allowed · " + substitute : "Not allowed"}
          </dd>
          <dt>Grip profile</dt>
          <dd>
            <ShieldCheck size={14} />
            {profile.fragile ? "Fragile" : profile.label} · {profile.maxForceN}N
            max
          </dd>
        </dl>
      </section>
      <section>
        <h3>
          <ScanLine />
          Exception diagnosis
        </h3>
        <div className="diagnosis mt-3">
          <b className="tone">
            {e?.title ?? (manual ? "Manual control" : "Nominal operation")}
          </b>
          <p>
            {e?.detail ??
              (manual
                ? "Operator has control."
                : "Autonomous picking in progress.")}
          </p>
        </div>
      </section>
      <section>
        {pending ? (
          <div className="handoff grid gap-2">
            <h3>Training handoff</h3>
            {!editing && <small>Resuming in 2s · Edit to pause</small>}
            <b>
              {macros.find(([key]) => key === pending)?.[1] ??
                "Hand Back to Autonomy"}
            </b>
            <label>
              Root cause
              <select
                onFocus={() => setEditing(true)}
                onPointerDown={() => setEditing(true)}
                value={cause}
                onChange={(event) =>
                  setCause(event.target.value as TrainingRootCause)
                }
              >
                {Object.values(causes).map((value) => (
                  <option key={value} value={value}>
                    {value.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={retain}
                onChange={(event) => {
                  setEditing(true)
                  setRetain(event.target.checked)
                }}
              />{" "}
              Retain for Imitation Learning (Clean Demo)
            </label>
            <button className="primary" disabled={locked} onClick={submit}>
              {retain ? "Save Demo" : "Discard (Lag/Fault)"} &amp; Resume
            </button>
            <button onClick={() => setPending(null)}>Cancel</button>
          </div>
        ) : (
          <>
            {manual && !locked ? (
              <>
                <h3>
                  <Gamepad2 />
                  Manual control · X/Y nudge
                </h3>
                <div className="pad">
                  <button aria-label="Up" onClick={() => nudge(0, -10)}>
                    <ArrowUp />
                  </button>
                  <button aria-label="Left" onClick={() => nudge(-10, 0)}>
                    <ArrowLeft />
                  </button>
                  <button
                    aria-label="Center"
                    onClick={() => nudge(-control.x, -control.y)}
                  >
                    <CircleDashed />
                  </button>
                  <button aria-label="Right" onClick={() => nudge(10, 0)}>
                    <ArrowRight />
                  </button>
                  <button aria-label="Down" onClick={() => nudge(0, 10)}>
                    <ArrowDown />
                  </button>
                </div>
                <label>
                  Gripper Force · {control.force}N
                  <input
                    className="block h-7 w-full cursor-pointer accent-cyan-400"
                    type="range"
                    min="0"
                    max="40"
                    value={control.force}
                    onChange={(event) =>
                      update({ ...control, force: +event.target.value })
                    }
                  />
                </label>
                {control.force > profile.maxForceN && (
                  <small className="amber">
                    CLAMPED AT {profile.maxForceN}N{" "}
                    {profile.fragile && "(FRAGILE)"}
                  </small>
                )}
              </>
            ) : (
              <>
                <h3>
                  <WandSparkles />
                  AI resolution macros
                </h3>
                <div className="grid gap-2 mt-4">
                  {macros.map(([key, label, Icon]) => (
                    <button
                      key={key}
                      disabled={disabled(key)}
                      onClick={() => run(key)}
                    >
                      <Icon />
                      {label}
                      <kbd>{key.toUpperCase()}</kbd>
                    </button>
                  ))}
                </div>
              </>
            )}
            <button
              className="primary mt-4"
              disabled={locked}
              onClick={() => run(" ")}
            >
              <Gamepad2 />
              {manual ? "Hand Back to Autonomy" : "Engage Manual Teleoperation"}
              <kbd>Space</kbd>
            </button>
          </>
        )}
      </section>
    </aside>
  )
}
