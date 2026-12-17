import { policies } from "../src/core/policies"
import { getStation } from "../src/core/stations"
import { FleetQueueRail } from "../src/components/FleetQueueRail"
import { TopTelemetryBar } from "../src/components/TopTelemetryBar"
import { createEpisodeLog } from "../src/core/trainingLogger"
import { expect, it } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import App from "../src/App"
import { DualCamHud } from "../src/components/DualCamHud"
import { ContextControlPanel } from "../src/components/ContextControlPanel"
import { applyPolicy, createInitialFleet, injectEdgeCase } from "../src/core/fleetSimulator"
import type { BotUnit } from "../src/core/types"

function renderControls(bot: BotUnit) {
  return renderToStaticMarkup(
    <ContextControlPanel
      bot={bot}
      locked={bot.telemetry.staleFrame}
      control={{ x: 0, y: 0, force: 35 }}
      update={() => {}}
      engage={() => {}}
      resolve={() => {}}
    />,
  )
}

it("renders the four-robot cockpit and produce replay", () => {
  const html = renderToStaticMarkup(<App />)
  expect(html).toContain("4 ROBOTS ONLINE")
  expect(html).toContain("Pre-grasp slip")
  expect(html).toContain("CAM 02 · WRIST GRIPPER")
  expect(html).toContain("Substitute Item")
})
it("shows stale video and disables motion during network failure", () => {
  const bot = injectEdgeCase(
    createInitialFleet(),
    "REV-03",
    "WIFI_DEAD_ZONE",
  )[2]
  expect(
    renderToStaticMarkup(
      <DualCamHud bot={bot} offset={{ x: 0, y: 0 }} stopped={false} />,
    ),
  ).toContain("STALE FRAME · LATENCY SPIKE · SAFE-STOP")
  expect(renderControls(bot).match(/<button[^>]*disabled/g)).toHaveLength(4)
})
it("shows the manual grip limit and nudge controls", () => {
  const html = renderControls({
    ...createInitialFleet()[2],
    status: "TELEOP_ACTIVE",
  })
  expect(html).toContain("CLAMPED AT 22N (FRAGILE)")
  expect(html).toContain('aria-label="Left"')
})

it.each([
  ["Produce", "apple"],
  ["Dairy", "yogurt"],
  ["Dry Goods", "oats"],
  ["Frozen", "peas"],
])(
  "uses the %s shelf in both cameras regardless of robot ID",
  (aisle, item) => {
    const bot = { ...createInitialFleet()[0], aisle: "Aisle 9 - " + aisle }
    const html = renderToStaticMarkup(
      <DualCamHud bot={bot} offset={{ x: 0, y: 0 }} stopped={false} />,
    )
    for (const camera of ["a", "w"]) {
      expect(html).toContain(`href="#${camera}${item}"`)
      expect(html).toContain(`id="${camera}${item}"`)
    }
  },
)

it("renders both camera sources, modes and the initial pose", () => {
  const html = renderToStaticMarkup(<App />)
  for (const view of ["overhead", "wrist"]) {
    expect(html).toContain(`src="/cam-${view}.jpg"`)
  }
  for (const mode of ["RGB", "DEPTH", "MASK"]) {
    expect(html).toContain(`>${mode}</button>`)
  }
  expect(html).toContain("EE POSE: X 0.42m · Y -0.18m · Z 0.61m")
  expect(html).toContain("/rev03/grasp_planner")
})

it("ties pose to the wrist offset and limits the event ticker to three lines", () => {
  const html = renderToStaticMarkup(
    <DualCamHud
      bot={createInitialFleet()[2]}
      stopped={false}
      offset={{ x: 10, y: -10 }}
      events={[
        "expired event",
        "teleop engaged",
        "force clamped",
        "episode saved",
      ]}
    />,
  )
  expect(html).toContain("EE POSE: X 0.43m · Y -0.17m · Z 0.61m")
  expect(html).toContain("left:55%;top:45%")
  expect(html).not.toContain("expired event")
  for (const event of ["teleop engaged", "force clamped", "episode saved"]) {
    expect(html).toContain(event)
  }
})

it("allows one wrist prompt during teleop while keeping the incident replay", () => {
  const fleet = createInitialFleet()
  const render = (bot: BotUnit) =>
    renderToStaticMarkup(
      <DualCamHud
        bot={bot}
        stopped={false}
        offset={{ x: 0, y: 0 }}
        onTarget={() => {}}
      />,
    )
  const manual = render({ ...fleet[2], status: "TELEOP_ACTIVE" })
  expect(manual.match(/Set grasp target/g)).toHaveLength(1)
  expect(manual).toContain("Occlusion trigger")
  for (const kind of ["WIFI_DEAD_ZONE", "SHOPPER_PAUSE"] as const)
    expect(render(injectEdgeCase(fleet, "REV-03", kind)[2])).not.toContain(
      "Set grasp target",
    )
})

it("renders session metrics and both outcomes in the training ledger", () => {
  const fleet = createInitialFleet()
  const logs = [true, false].map((keep, i) =>
    createEpisodeLog({
      botId: fleet[i].id,
      timestampIso: "2026-12-16T14:30:00Z",
      rootCause: keep ? "OCCLUSION" : "NETWORK_DROP",
      resolutionMethod: keep ? "MACRO" : "MANUAL_TELEOP",
      retainForTraining: keep,
    }),
  )
  const metrics = renderToStaticMarkup(
    <TopTelemetryBar
      fleet={fleet}
      logs={logs}
      stopped={false}
      toggle={() => {}}
      now={new Date(0)}
      autonomy={0.75}
      resolutions={{ count: 2, seconds: 25 }}
    />,
  )
  for (const value of ["75.0%", "12.5", "50.0%"])
    expect(metrics).toContain(value)
  const ledger = renderToStaticMarkup(
    <FleetQueueRail
      fleet={fleet}
      selected="REV-03"
      select={() => {}}
      logs={logs}
    />,
  )
  for (const value of [
    "KEEP",
    "DISCARD",
    "NETWORK_DROP",
    "MANUAL_TELEOP",
    "14:30:00 UTC",
    "Export Manifest (.json)",
  ])
    expect(ledger).toContain(value)
})

it("uses the selected station image for each wrist camera without a dedicated close-up", () => {
  for (const policy of Object.values(policies)) {
    for (const unit of createInitialFleet()) {
      const bot = applyPolicy(unit, policy)
      const station = getStation(policy.id, bot.id)!
      const html = renderToStaticMarkup(
        <DualCamHud bot={bot} domain={policy.id} offset={{ x: 0, y: 0 }} stopped={false} />,
      )
      const wrist = html.slice(html.indexOf("CAM 02 · WRIST GRIPPER"))
      expect(wrist).toContain(`src="${station.wristImage ?? station.image}"`)
      expect(wrist).toContain("TARGET · " + bot.itemName)
      expect(html).toContain("SUPERVISOR MODE")
    }
  }
})
