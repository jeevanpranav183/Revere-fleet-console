import { describe, it, expect } from "vitest"
import {
  createInitialFleet,
  injectEdgeCase,
  resolveBotToAutonomous,
  sortFleetByPriority,
} from "../src/core/fleetSimulator"
import { clampGripForce, evaluateNetworkSafety } from "../src/core/safetyRules"
import { createEpisodeLog, summarizeTrainingLogs } from "../src/core/trainingLogger"

describe("Safety rules", () => {
  it.each([
    [249, 7.9, false, false, 0.45],
    [250, 0, true, false, 0.15],
    [319, 0, true, false, 0.15],
    [320, 0, true, true, 0],
    [340, 0, true, true, 0],
    [38, 8, true, true, 0],
  ] as const)("limits speed at %i ms and %f%% loss", (latency, loss, degraded, stop, cap) => {
    expect(evaluateNetworkSafety(latency, loss)).toEqual({
      degraded,
      safeStopRequired: stop,
      staleFrame: degraded,
      speedCapMs: cap,
    })
  })

  it("caps apple grip at 22 N", () => {
    const apple = createInitialFleet()[2].gripProfile
    expect(clampGripForce(35, apple)).toEqual({ appliedForceN: 22, clamped: true })
    expect(clampGripForce(22, apple)).toEqual({ appliedForceN: 22, clamped: false })
  })
})

describe("Fleet simulation", () => {
  it("prioritizes the occluded grasp without reordering the input", () => {
    const fleet = createInitialFleet()
    expect(sortFleetByPriority(fleet)[0]).toMatchObject({
      id: "REV-03", status: "INTERVENTION_NEEDED",
    })
    expect(fleet[0].id).toBe("REV-01")
  })

  it("stops on stale video in a Wi-Fi dead zone until explicitly resolved", () => {
    const fleet = createInitialFleet()
    const stopped = injectEdgeCase(fleet, "REV-01", "WIFI_DEAD_ZONE")
    expect(stopped[0]).toMatchObject({
      status: "SAFE_STOP",
      exception: { kind: "NETWORK_DEGRADED" },
      telemetry: { latencyMs: 340, packetLossPct: 11.5, staleFrame: true, speedCapMs: 0 },
    })
    expect(injectEdgeCase(stopped, "REV-01", "SHOPPER_PAUSE")).toEqual(stopped)
    expect(resolveBotToAutonomous(stopped, "REV-01")).toEqual(createInitialFleet())
    expect(fleet).toEqual(createInitialFleet())
  })

  it("pauses for shoppers without human intervention", () => {
    expect(injectEdgeCase(createInitialFleet(), "REV-02", "SHOPPER_PAUSE")[1]).toMatchObject({
      status: "AUTO_PAUSED",
      exception: { kind: "SHOPPER_PROXIMITY", requiresHuman: false },
    })
  })

  it("requests human review for missing stock", () => {
    expect(injectEdgeCase(createInitialFleet(), "REV-04", "OUT_OF_STOCK")[3]).toMatchObject({
      status: "INTERVENTION_NEEDED",
      exception: { kind: "OUT_OF_STOCK", requiresHuman: true },
    })
  })
})

describe("Training logs", () => {
  it("separates retained demonstrations from discarded faults", () => {
    const demo = createEpisodeLog({
      botId: "REV-03",
      timestampIso: "2026-12-16T12:00:00Z",
      rootCause: "OCCLUSION",
      retainForTraining: true,
      resolutionMethod: "MANUAL_TELEOP",
    })
    const fault = createEpisodeLog({
      botId: "REV-01",
      timestampIso: "2026-12-16T12:01:00Z",
      rootCause: "NETWORK_DROP",
      retainForTraining: false,
      resolutionMethod: "MACRO",
    })
    expect(summarizeTrainingLogs([demo, fault, { ...fault, id: "third", rootCause: "SLIP" }]))
      .toEqual({ total: 3, retainedClean: 1, discardedFaults: 2 })
  })
})
