import type { DomainPolicy } from "./policies"
import type { Telemetry } from "./types"

export type Command = {
  kind: "manual" | "grasp" | "autonomous"
  requestedForceN: number
}

export type RolloutGrade = "CLEAN_AUTONOMOUS" | "HUMAN_RECOVERY" | "INVALID_TELEMETRY"

type Link = Pick<Telemetry, "latencyMs" | "packetLossPct"> & { staleFrame?: boolean }

export function evaluateCommand(command: Command, telemetry: Link, policy: DomainPolicy) {
  const { latencyMs, packetLossPct, staleFrame } = telemetry
  const { requestedForceN, kind } = command
  if (staleFrame || !Number.isFinite(latencyMs) || latencyMs < 0 ||
      !Number.isFinite(packetLossPct) || packetLossPct < 0 ||
      latencyMs >= policy.staleFrameMs || packetLossPct >= policy.maxPacketLossPct ||
      !Number.isFinite(requestedForceN)) {
    return {
      status: "SAFE_STOP", executed: false, appliedForceN: 0, grade: "INVALID_TELEMETRY",
    } as const
  }
  const grade: RolloutGrade = kind === "autonomous" ? "CLEAN_AUTONOMOUS" : "HUMAN_RECOVERY"
  return {
    status: "APPLIED", executed: true,
    appliedForceN: Math.max(0, Math.min(requestedForceN, policy.maxGripForceN)),
    grade,
  } as const
}
