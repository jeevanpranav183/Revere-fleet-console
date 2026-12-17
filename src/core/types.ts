import type { RolloutGrade } from "./arbiter"
import type { DomainId } from "./policies"

export type BotStatus =
  | "AUTONOMOUS"
  | "INTERVENTION_NEEDED"
  | "AUTO_PAUSED"
  | "TELEOP_ACTIVE"
  | "SAFE_STOP"

export type ExceptionKind =
  | "GRASP_OCCLUSION"
  | "OUT_OF_STOCK"
  | "SHOPPER_PROXIMITY"
  | "NETWORK_DEGRADED"
  | "GRIP_SLIP"

export type GripProfile = {
  label: string
  fragile: boolean
  maxForceN: number
}

export type BotException = {
  kind: ExceptionKind
  title: string
  detail: string
  confidencePct: number
  elapsedSec: number
  requiresHuman: boolean
}

export type Telemetry = {
  latencyMs: number
  jitterMs: number
  packetLossPct: number
  fps: number
  gripForceN: number
  speedCapMs: number
  staleFrame: boolean
}

export type BotUnit = {
  id: string
  aisle: string
  orderId: string
  progressPct: number
  itemName: string
  substitutionsAllowed: boolean
  suggestedSubstitute?: string
  gripProfile: GripProfile
  status: BotStatus
  exception: BotException | null
  telemetry: Telemetry
  replaySteps: string[]
}

export type TrainingRootCause =
  | "OCCLUSION"
  | "SLIP"
  | "NETWORK_DROP"
  | "SHOPPER"
  | "OUT_OF_STOCK"

export type TrainingEpisodeLog = {
  id: string
  botId: string
  domain?: DomainId
  grade?: RolloutGrade
  timestampIso: string
  rootCause: TrainingRootCause
  retainForTraining: boolean
  resolutionMethod: "MACRO" | "MANUAL_TELEOP"
}
