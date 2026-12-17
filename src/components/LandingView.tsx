import { DotMatrixArmCanvas } from "./DotMatrixArmCanvas"
import { useState } from "react"
import {
  CircleGauge, ClipboardCheck, ListChecks, Network, Orbit, Radio, ScanLine,
} from "lucide-react"
import { policies } from "../core/policies"
import type { DomainId, DomainPolicy } from "../core/policies"
import { REPLAY_SECONDS, SAMPLE_HZ } from "../core/ringBuffer"

const github = "https://github.com/jeevanpranav183/Revere-fleet-console"
const profiles = Object.values(policies)
const capacity = SAMPLE_HZ * REPLAY_SECONDS
const modules = [
  {
    title: "Multi-Domain Policy Engine",
    path: "src/core/policies.ts",
    detail: "Switch grip limits, link thresholds and recovery macros across three task domains.",
    status: `${profiles.length} DOMAIN SCHEMAS`,
    Icon: Network,
  },
  {
    title: "30Hz Telemetry Ring Buffer",
    path: "src/core/ringBuffer.ts",
    detail: "Inspect three seconds of wrist position, grip force and network conditions.",
    status: `${capacity} FRAMES · ${SAMPLE_HZ}Hz`,
    Icon: Orbit,
  },
  {
    title: "Safety-Invariant Test Suite (Vitest)",
    path: "tests/invariants.test.ts",
    detail: "Replay 1,500 seeded commands to verify grip limits and motion locks under packet loss and latency.",
    status: "✓ 40+ PASSING TESTS",
    Icon: ClipboardCheck,
  },
]

const toolPaths: Record<DomainId, string> = {
  grocery_produce: "M9 2h6v5H9z M12 7v3 M4 16v-6h16v6 M4 16l4 5 2-2 M20 16l-4 5-2-2",
  laundry_garment: "M9 6a3 3 0 1 1 3 3v3L2 19v1h20v-1l-10-7 M6 17h12",
  retail_shelf: "M2 21h12 M5 21l1-5h5l1 5 M8 16l-4-8 9-5 5 6 M15 13l3-4 4 3 M15 17v-4 M22 12v5 M16 21h7",
}

function inspect(id: string) {
  const target = document.getElementById(id)
  target?.focus({ preventScroll: true })
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  target?.scrollIntoView({ behavior: reduced ? "instant" : "smooth" })
}

type LaunchProps = { onLaunch: (id: DomainId) => void }

export function TaskDetails({ task, onLaunch }: LaunchProps & { task: DomainPolicy }) {
  const specs = [
    ["Max Grip Force", task.maxGripForceN + " N", CircleGauge],
    ["Grasp Primitive", task.graspPrimitive, ScanLine],
    ["Stale-Frame Lock", `≥${task.staleFrameMs} ms or ≥${task.maxPacketLossPct}% loss`, Radio],
    ["Eval Grading Rule", task.evalGradingRule, ListChecks],
  ] as const

  return (
    <div className="task-details">
      <div className="specs tabular-nums">
        {specs.map(([label, value, Icon]) => (
          <div key={label}>
            <span className="instrument"><Icon size={15} aria-hidden />{label}</span>
            {value}
          </div>
        ))}
      </div>
      <div className="failure flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="instrument">Failure mode</span>
          {task.failureMode}
        </div>
        <a className="outline-launch" href="#console" onClick={() => onLaunch(task.id)}>
          Launch {task.shortLabel} Console →
        </a>
      </div>
    </div>
  )
}

export function LandingView({ onLaunch }: LaunchProps) {
  const [task, setTask] = useState<DomainPolicy>(policies.grocery_produce)
  return (
    <div className="overview">
      <nav className="sticky top-0 z-50 w-full border-b border-white/8 bg-black/60 px-6 backdrop-blur-md md:px-12">
        <div className="brand instrument">
          <svg width="25" height="25" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
            <path d="M2 5h24L14 26z M14 1v7 M2 17l6-3 M26 17l-6-3" />
            <circle cx="14" cy="12" r="2" fill="currentColor" />
          </svg>
          PHYSICAL AI · EVAL &amp; SUPERVISION SANDBOX
        </div>
        <div className="menu">
          <button onClick={() => inspect("tasks")}>Tasks</button>
          <button onClick={() => inspect("architecture")}>Architecture</button>
          <a href={github}>GitHub</a>
          <a className="outline-launch" href="#console">
            <i aria-hidden /> Open Live Console →
          </a>
        </div>
      </nav>

      <div role="main">
        <div className="relative isolate overflow-hidden">
          <DotMatrixArmCanvas />
          <div className="intro relative z-10 mx-auto max-w-4xl px-6 pt-28 pb-16 text-center">
          <div className="eyebrow mb-6 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/4 px-3 py-1 text-[10px] tracking-[0.2em] text-white/60 uppercase">
            <i aria-hidden /> Deployment live · Multiple embodiments
          </div>
          <h1 className="text-4xl leading-[1.15] font-light tracking-tight text-balance text-white md:text-5xl lg:text-6xl">
            Real-world supervision &amp; evaluation infrastructure for physical AI.
          </h1>
          <p>Independent engineering sandbox exploring 1-to-N exception triage, deterministic safety interlocks, and rollout dataset hygiene across grocery, laundry, and retail pick-and-place.</p>
          <div className="flex flex-wrap items-center justify-center gap-6">
            <a className="launch" href="#console">Launch Live Console →</a>
            <button onClick={() => inspect("architecture")}>Inspect Architecture &amp; Tests</button>
          </div>
        </div>

        </div>

        <div className="px-4 pb-24 md:px-6">
          <div id="tasks" tabIndex={-1} className="mx-auto mb-16 max-w-5xl rounded-sm border border-white/8 bg-zinc-950/40 p-6">
            <h2>Embodiment × Task Matrix</h2>
            <div role="group" aria-label="Task profile" className="profiles">
              {profiles.map((profile) => (
                <button key={profile.id} aria-pressed={task === profile} onClick={() => setTask(profile)}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden>
                    <path d={toolPaths[profile.id]} />
                  </svg>
                  {profile.label}
                  <span className="running" aria-hidden={task !== profile}>
                    <i aria-hidden /> STATUS: RUNNING
                  </span>
                </button>
              ))}
            </div>
            <div className="grid" aria-live="polite" aria-atomic="true">
              {profiles.map(profile => (
                <div key={profile.id} inert={profile !== task} aria-hidden={profile !== task}
                  className={`col-start-1 row-start-1 transition-opacity duration-200 motion-reduce:transition-none ${profile === task ? "opacity-100" : "pointer-events-none h-0 opacity-0"}`}>
                  <TaskDetails task={profile} onLaunch={onLaunch} />
                </div>
              ))}
            </div>
          </div>

          <div id="architecture" tabIndex={-1} className="mx-auto max-w-5xl">
            <h2>Systems Architecture</h2>
            <div className="systems grid gap-3 md:grid-cols-3">
              {modules.map(({ title, path, detail, status, Icon }, index) => (
                <div key={path} className="flex flex-col rounded-sm border border-white/10 p-5 transition-all duration-300 hover:border-white/20 hover:bg-zinc-950/60">
                  <div className="instrument"><Icon size={20} strokeWidth={1.4} aria-hidden /> 0{index + 1} /</div>
                  <h3>{title}</h3>
                  <p>{detail}</p>
                  <code>{path}</code>
                  <span className="module-status">{status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <footer>
        Built by Jeevan Pranav · Independent Physical AI Engineering Sandbox · <a href={github}>GitHub</a>
      </footer>
    </div>
  )
}
