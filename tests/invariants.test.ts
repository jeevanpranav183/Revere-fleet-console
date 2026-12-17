import { applyPolicy, createInitialFleet, injectEdgeCase } from "../src/core/fleetSimulator"
import { expect, it } from "vitest"
import { RingBuffer } from "../src/core/ringBuffer"
import { policies } from "../src/core/policies"
import { evaluateCommand } from "../src/core/arbiter"

it("keeps the latest 90 ticks in chronological order across wraps", () => {
  const buffer = new RingBuffer<number>()
  expect(buffer.latest()).toBeUndefined()
  for (let i = 0; i < 300; i++) {
    buffer.push(i)
    expect(buffer.size).toBe(Math.min(i + 1, 90))
    expect(buffer.latest()).toBe(i)
  }
  const snapshot = buffer.toArray()
  buffer.clear()
  expect(buffer.size).toBe(0)
  expect(buffer.latest()).toBeUndefined()
  buffer.push(9)
  expect(buffer.toArray()).toEqual([9])
  expect(snapshot).toEqual(Array.from({ length: 90 }, (_, i) => i + 210))
})

it("handles single-slot buffers and rejects invalid capacities", () => {
  for (const n of [0, -1, 1.5, Infinity, NaN])
    expect(() => new RingBuffer(n)).toThrow(RangeError)
  const buffer = new RingBuffer<string>(1)
  buffer.push("a")
  buffer.push("b")
  expect(buffer.toArray()).toEqual(["b"])
})

const link = { latencyMs: 38, packetLossPct: 0 }
const domains = Object.values(policies)
it.each(domains)("clamps and grades $id at both link boundaries", (policy) => {
  const command = { kind: "grasp", requestedForceN: 100 } as const
  expect(evaluateCommand(command, link, policy)).toMatchObject({
    executed: true, appliedForceN: policy.maxGripForceN, grade: "HUMAN_RECOVERY",
  })
  expect(evaluateCommand({ kind: "autonomous", requestedForceN: 3 }, link, policy))
    .toMatchObject({ appliedForceN: 3, grade: "CLEAN_AUTONOMOUS" })
  for (const fault of [{ latencyMs: policy.staleFrameMs },
    { packetLossPct: policy.maxPacketLossPct }, { staleFrame: true }, { latencyMs: NaN }]) {
    expect(evaluateCommand(command, { ...link, ...fault }, policy)).toEqual({
      executed: false, status: "SAFE_STOP", appliedForceN: 0, grade: "INVALID_TELEMETRY",
    })
  }
})

it("enforces grip and motion invariants over 1500 seeded commands", () => {
  let seed = 0x1a51e
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
  const kinds = ["manual", "grasp", "autonomous"] as const
  for (let i = 0; i < 1500; i++) {
    const policy = domains[i % domains.length]
    const kind = kinds[Math.floor(random() * kinds.length)]
    const requestedForceN = random() * 100 - 10
    const latencyMs = random() * 400
    const packetLossPct = random() * 12
    const result = evaluateCommand({ kind, requestedForceN }, { latencyMs, packetLossPct }, policy)
    const unsafe = latencyMs >= policy.staleFrameMs || packetLossPct >= policy.maxPacketLossPct
    expect(result.appliedForceN).toBeLessThanOrEqual(policy.maxGripForceN)
    expect(result.appliedForceN).toBeGreaterThanOrEqual(0)
    expect(result.status === "SAFE_STOP").toBe(unsafe)
    expect(result.executed).toBe(!unsafe)
    if (unsafe) expect(result.appliedForceN).toBe(0)
  }
})

it("preserves a network stop under every domain policy", () => {
  const stopped = injectEdgeCase(createInitialFleet(), "REV-03", "WIFI_DEAD_ZONE")[2]
  for (const policy of domains) {
    expect(applyPolicy(stopped, policy)).toMatchObject({
      status: "SAFE_STOP",
      telemetry: { speedCapMs: 0, gripForceN: 0, staleFrame: true },
      exception: { kind: "NETWORK_DEGRADED" },
    })
  }
})

it("applies the selected domain to HUD telemetry and diagnosis", () => {
  const bot = createInitialFleet()[2]
  bot.telemetry.latencyMs = 180
  bot.telemetry.gripForceN = 30
  expect(applyPolicy(bot, policies.grocery_produce).telemetry.gripForceN).toBe(22)
  expect(applyPolicy(bot, policies.laundry_garment)).toMatchObject({
    status: "SAFE_STOP",
    telemetry: { gripForceN: 0, staleFrame: true },
    exception: { detail: policies.laundry_garment.failureMode },
  })
  expect(applyPolicy(bot, policies.retail_shelf).telemetry.gripForceN).toBe(30)
})

it.each(domains)("allows manual control just inside both $id thresholds", (policy) => {
  const result = evaluateCommand(
    { kind: "manual", requestedForceN: policy.maxGripForceN },
    { latencyMs: policy.staleFrameMs - 1, packetLossPct: policy.maxPacketLossPct - 0.01 },
    policy,
  )
  expect(result).toMatchObject({
    executed: true, appliedForceN: policy.maxGripForceN, grade: "HUMAN_RECOVERY",
  })
})
