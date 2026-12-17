import { policies } from "./policies"
import type { GripProfile } from "./types"

export const LATENCY_DEGRADED_MS = policies.grocery_produce.staleFrameMs
export const LATENCY_SAFE_STOP_MS = 320
export const NOMINAL_SPEED_MS = 0.45
export const DEGRADED_SPEED_MS = 0.15

export function evaluateNetworkSafety(latencyMs: number, packetLossPct: number) {
  const safeStopRequired = latencyMs >= LATENCY_SAFE_STOP_MS || packetLossPct >= policies.grocery_produce.maxPacketLossPct
  const degraded = safeStopRequired || latencyMs >= LATENCY_DEGRADED_MS
  return {
    degraded,
    safeStopRequired,
    staleFrame: degraded,
    speedCapMs: safeStopRequired ? 0 : degraded ? DEGRADED_SPEED_MS : NOMINAL_SPEED_MS,
  }
}

export function clampGripForce(requestedForceN: number, profile: GripProfile) {
  const appliedForceN = Math.min(requestedForceN, profile.maxForceN)
  return { appliedForceN, clamped: appliedForceN !== requestedForceN }
}
