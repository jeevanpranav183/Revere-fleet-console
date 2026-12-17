export type DomainId = "grocery_produce" | "laundry_garment" | "retail_shelf"

export type DomainPolicy = Readonly<{
  id: DomainId
  label: string
  shortLabel: string
  maxGripForceN: number
  graspPrimitive: string
  staleFrameMs: number
  maxPacketLossPct: number
  evalGradingRule: string
  failureMode: string
  recoveryMacro: string
}>

export const policies = {
  grocery_produce: {
    id: "grocery_produce",
    label: "Grocery · Fragile Produce",
    shortLabel: "Grocery",
    maxGripForceN: 22,
    graspPrimitive: "Soft pinch",
    staleFrameMs: 250,
    maxPacketLossPct: 8,
    evalGradingRule: "No bruising",
    failureMode: "Adjacent apples obscure the grasp point after a slip.",
    recoveryMacro: "Retry Grasp (Rotate 15°)",
  },
  laundry_garment: {
    id: "laundry_garment",
    label: "Laundry · Deformable Garments",
    shortLabel: "Laundry",
    maxGripForceN: 12,
    graspPrimitive: "Edge pinch",
    staleFrameMs: 180,
    maxPacketLossPct: 5,
    evalGradingRule: "Single layer lifted",
    failureMode: "Overlapping folds cause the gripper to lift two layers.",
    recoveryMacro: "Separate folds and retry edge pinch",
  },
  retail_shelf: {
    id: "retail_shelf",
    label: "Retail · Shelf Pick-and-Place",
    shortLabel: "Retail",
    maxGripForceN: 40,
    graspPrimitive: "Parallel jaw",
    staleFrameMs: 220,
    maxPacketLossPct: 6,
    evalGradingRule: "Correct SKU & bin",
    failureMode: "A neighboring carton shifts into the approach path.",
    recoveryMacro: "Recenter jaws and rescan SKU",
  },
} as const satisfies Record<DomainId, DomainPolicy>
