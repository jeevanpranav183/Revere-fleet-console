import { FlaskConical, PackageX, RotateCcw, Users, WifiOff } from "lucide-react"
import type { injectEdgeCase } from "../core/fleetSimulator"

export function ScenarioBar({
  inject,
  reset,
  disabled,
}: {
  inject: (kind: Parameters<typeof injectEdgeCase>[2]) => void
  reset: () => void
  disabled: boolean
}) {
  return (
    <footer className="flex items-center justify-center gap-3">
      <h3>
        <FlaskConical />
        Demo Edge-Case Simulator
      </h3>
      <button disabled={disabled} onClick={() => inject("WIFI_DEAD_ZONE")}>
        <WifiOff />
        Simulate Wi-Fi Dead Zone (340ms)
      </button>
      <button disabled={disabled} onClick={() => inject("OUT_OF_STOCK")}>
        <PackageX />
        Trigger Out-of-Stock
      </button>
      <button disabled={disabled} onClick={() => inject("SHOPPER_PAUSE")}>
        <Users />
        Simulate Shopper Pause
      </button>
      <button onClick={reset}>
        <RotateCcw />
        Reset Fleet
      </button>
    </footer>
  )
}
