import { getStation } from "./stations"
import { evaluateCommand } from "./arbiter"
import { policies } from "./policies"
import type { DomainPolicy } from "./policies"
import { evaluateNetworkSafety } from "./safetyRules"
import type { BotStatus, BotUnit } from "./types"

function networkTelemetry(latencyMs = 38, packetLossPct = 0) {
  const { staleFrame, speedCapMs } = evaluateNetworkSafety(latencyMs, packetLossPct)
  return { latencyMs, packetLossPct, staleFrame, speedCapMs }
}

function autonomousDefaults() {
  return {
    status: "AUTONOMOUS" as const,
    exception: null,
    substitutionsAllowed: false,
    telemetry: { ...networkTelemetry(), jitterMs: 4, fps: 30, gripForceN: 0 },
    replaySteps: [],
  }
}

export function createInitialFleet(): BotUnit[] {
  return [
    {
      ...autonomousDefaults(),
      id: "REV-01",
      aisle: "Aisle 7 - Dairy",
      orderId: "#1042",
      itemName: "Greek Yogurt 32oz",
      progressPct: 88,
      gripProfile: { label: "Plastic tub", fragile: true, maxForceN: 28 },
    },
    {
      ...autonomousDefaults(),
      id: "REV-02",
      aisle: "Aisle 2 - Dry Goods",
      orderId: "#1044",
      itemName: "Organic Oats 18oz",
      progressPct: 21,
      gripProfile: { label: "Canister", fragile: false, maxForceN: 40 },
    },
    {
      ...autonomousDefaults(),
      id: "REV-03",
      aisle: "Aisle 4 - Produce",
      orderId: "#1043",
      itemName: "Organic Honeycrisp Apple x3",
      progressPct: 54,
      gripProfile: { label: "Fragile produce", fragile: true, maxForceN: policies.grocery_produce.maxGripForceN },
      substitutionsAllowed: true,
      suggestedSubstitute: "Gala Apple",
      status: "INTERVENTION_NEEDED",
      exception: {
        kind: "GRASP_OCCLUSION",
        title: "Grasp occluded",
        detail: policies.grocery_produce.failureMode,
        confidencePct: 36,
        elapsedSec: 1,
        requiresHuman: true,
      },
      replaySteps: ["3s ago: Approach", "2s ago: Pre-grasp slip", "1s ago: Occlusion trigger"],
    },
    {
      ...autonomousDefaults(),
      id: "REV-04",
      aisle: "Aisle 11 - Frozen",
      orderId: "#1045",
      itemName: "Frozen Peas 16oz",
      progressPct: 61,
      gripProfile: { label: "Frozen pouch", fragile: false, maxForceN: 35 },
    },
  ]
}

const priority: Record<BotStatus, number> = {
  SAFE_STOP: 0,
  INTERVENTION_NEEDED: 0,
  TELEOP_ACTIVE: 1,
  AUTO_PAUSED: 2,
  AUTONOMOUS: 3,
}

export function sortFleetByPriority(fleet: BotUnit[]): BotUnit[] {
  return fleet.toSorted((a, b) =>
    priority[a.status] - priority[b.status] || a.id.localeCompare(b.id),
  )
}

export function injectEdgeCase(
  fleet: BotUnit[],
  botId: string,
  kind: "WIFI_DEAD_ZONE" | "OUT_OF_STOCK" | "SHOPPER_PAUSE",
): BotUnit[] {
  return fleet.map((bot): BotUnit => {
    if (bot.id !== botId || bot.status === "SAFE_STOP") return bot

    switch (kind) {
      case "WIFI_DEAD_ZONE":
        return {
          ...bot,
          status: "SAFE_STOP",
          telemetry: { ...bot.telemetry, ...networkTelemetry(340, 11.5) },
          exception: {
            kind: "NETWORK_DEGRADED",
            title: "Network connection unstable",
            detail: "High latency and packet loss triggered a safe stop.",
            confidencePct: 100,
            elapsedSec: 0,
            requiresHuman: true,
          },
        }
      case "OUT_OF_STOCK":
        return {
          ...bot,
          status: "INTERVENTION_NEEDED",
          exception: {
            kind,
            title: "Out of stock",
            detail: `Shelf scan found no remaining ${bot.itemName}.`,
            confidencePct: 96,
            elapsedSec: 0,
            requiresHuman: true,
          },
        }
      case "SHOPPER_PAUSE":
        return {
          ...bot,
          status: "AUTO_PAUSED",
          exception: {
            kind: "SHOPPER_PROXIMITY",
            title: "Shopper nearby",
            detail: "Waiting for the shopper to clear the aisle.",
            confidencePct: 99,
            elapsedSec: 0,
            requiresHuman: false,
          },
        }
    }
  })
}

export function resolveBotToAutonomous(fleet: BotUnit[], botId: string): BotUnit[] {
  return fleet.map(bot => bot.id === botId ? {
    ...bot,
    status: "AUTONOMOUS",
    exception: null,
    telemetry: { ...bot.telemetry, ...networkTelemetry() },
  } : bot)
}

// Preserve incident locks and queue progress when changing the simulated workcell.
export function applyPolicy(bot: BotUnit, policy: DomainPolicy): BotUnit {
  const station = getStation(policy.id, bot.id)
  const grocery = policy.id === "grocery_produce"
  const laundry = policy.id === "laundry_garment"
  const incident = bot.exception?.kind === "GRASP_OCCLUSION"
  const decision = evaluateCommand({
    kind: bot.status === "AUTONOMOUS" ? "autonomous" : "manual",
    requestedForceN: bot.telemetry.gripForceN,
  }, bot.telemetry, policy)
  const stop = !decision.executed || bot.status === "SAFE_STOP"
  return {
    ...bot,
    aisle: station?.zone ?? bot.aisle,
    itemName: station?.item ?? bot.itemName,
    status: stop ? "SAFE_STOP" : bot.status,
    telemetry: stop
      ? { ...bot.telemetry, staleFrame: true, speedCapMs: 0, gripForceN: 0 }
      : { ...bot.telemetry, gripForceN: decision.appliedForceN },
    gripProfile: {
      label: policy.graspPrimitive,
      maxForceN: policy.maxGripForceN,
      fragile: grocery && bot.gripProfile.fragile,
    },
    ...(grocery ? {} : {
      substitutionsAllowed: false,
      suggestedSubstitute: undefined,
      ...(bot.exception?.kind === "OUT_OF_STOCK" ? {
        exception: { ...bot.exception, detail: "No items remain at the pickup location." },
      } : {}),
      ...(incident && bot.exception ? {
        exception: {
          ...bot.exception,
          title: laundry ? "Double layer detected" : "Approach obstructed",
          detail: policy.failureMode,
        },
        replaySteps: ["3s ago: Approach", "2s ago: " + policy.graspPrimitive, "1s ago: Recovery requested"],
      } : {}),
    }),
  }
}
