import { useEffect, useRef } from "react"

// Each cloud is sampled once in its joint's local coordinate system.
function sample(width: number, height: number, inside: (x: number, y: number) => boolean) {
  const points: [number, number][] = []
  for (let y = -height; y <= height; y += 4) {
    for (let x = -width; x <= width; x += 4) {
      if (inside(x, y)) points.push([x, y])
    }
  }
  return points
}

function link(length: number, radius: number) {
  return sample(length, radius, (x, y) =>
    x >= 0 && x <= length && Math.abs(y) <= radius * (1 - 0.4 * x / length) &&
    (Math.abs(y) > 3 || x < 12 || x > length - 12))
}

const upper = link(120, 14)
const forearm = link(108, 12)
const hub = sample(19, 19, (x, y) => {
  const radius = Math.hypot(x, y)
  return radius <= 18 && (radius >= 10 || radius <= 4)
})
const base = sample(42, 22, (x, y) => y >= 0 && Math.abs(x) < 20 + y)
const claw = sample(40, 20, (x, y) =>
  (x >= 0 && x <= 9 && Math.abs(y) <= 19) ||
  (x > 8 && x <= 36 && Math.abs(Math.abs(y) - (18 - Math.max(0, x - 24) * 0.65)) < 3))

export function DotMatrixArmCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const hero = canvas?.parentElement
    const ctx = canvas?.getContext("2d")
    if (!canvas || !hero || !ctx) return
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let width = 0, height = 0, scale = 1
    let x = 0, y = 0, strength = 0
    let goalX = 0, goalY = 0, goalStrength = 0
    let request = 0

    function draw() {
      request = 0
      if (document.hidden || !width || !height) return
      x += (goalX - x) * 0.1
      y += (goalY - y) * 0.1
      strength += (goalStrength - strength) * 0.1
      ctx!.clearRect(0, 0, width, height)
      ctx!.fillStyle = "#fff"
      const shoulderX = width - 57 * scale
      const shoulderY = height * 0.76
      const angle = -2.34 + x * 0.035
      const bend = -1.30 + x * 0.16 + y * 0.05
      const elbowX = shoulderX + 120 * scale * Math.cos(angle)
      const elbowY = shoulderY + 120 * scale * Math.sin(angle)
      const wristX = elbowX + 108 * scale * Math.cos(bend)
      const wristY = elbowY + 108 * scale * Math.sin(bend)

      function plot(points: typeof upper, ox: number, oy: number, rotation = 0) {
        const cos = Math.cos(rotation) * scale
        const sin = Math.sin(rotation) * scale
        for (const [u, v] of points) {
          const px = ox + u * cos - v * sin
          const py = oy + u * sin + v * cos
          const distance = Math.hypot(px - (x + 1) * width / 2, py - (y + 1) * height / 2)
          ctx!.globalAlpha = 0.16 + 0.39 * strength * Math.max(0, 1 - distance / 100) ** 2
          ctx!.fillRect(px, py, 1.45 * scale, 1.45 * scale)
        }
      }
      plot(base, shoulderX, shoulderY)
      plot(upper, shoulderX, shoulderY, angle)
      plot(forearm, elbowX, elbowY, bend)
      plot(hub, shoulderX, shoulderY)
      plot(hub, elbowX, elbowY)
      plot(claw, wristX, wristY, -2.7 + y * 0.22)
      if (labelRef.current) labelRef.current.textContent = `X ${x.toFixed(2)} / Y ${y.toFixed(2)}`
      if (!motion.matches && Math.max(Math.abs(goalX-x), Math.abs(goalY-y), Math.abs(goalStrength-strength)) > 0.0005) schedule()
    }

    function schedule() {
      if (!request && !document.hidden && !motion.matches) request = requestAnimationFrame(draw)
    }
    function reset() {
      goalX = goalY = goalStrength = 0
      schedule()
    }
    function resize() {
      cancelAnimationFrame(request)
      request = 0
      if (document.hidden) return
      width = hero!.clientWidth
      height = hero!.clientHeight
      scale = Math.min(height / 310, width / 520, 1.45)
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas!.width = Math.round(width * dpr)
      canvas!.height = Math.round(height * dpr)
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (motion.matches) x = y = strength = goalX = goalY = goalStrength = 0
      draw()
    }
    function move(event: PointerEvent) {
      if (motion.matches || event.pointerType === "touch") return
      const rect = hero!.getBoundingClientRect()
      goalX = 2 * (event.clientX - rect.left) / rect.width - 1
      goalY = 2 * (event.clientY - rect.top) / rect.height - 1
      goalStrength = 1
      schedule()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(hero)
    hero.addEventListener("pointermove", move)
    hero.addEventListener("pointerleave", reset)
    hero.addEventListener("pointercancel", reset)
    motion.addEventListener("change", resize)
    document.addEventListener("visibilitychange", resize)
    return () => {
      cancelAnimationFrame(request)
      observer.disconnect()
      hero.removeEventListener("pointermove", move)
      hero.removeEventListener("pointerleave", reset)
      hero.removeEventListener("pointercancel", reset)
      motion.removeEventListener("change", resize)
      document.removeEventListener("visibilitychange", resize)
    }
  }, [])

  return <>
    <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
    <span ref={labelRef} aria-hidden="true" className="arm-coordinates pointer-events-none absolute right-6 bottom-3 text-[9px] text-white/30 tabular-nums">X 0.00 / Y 0.00</span>
  </>
}
