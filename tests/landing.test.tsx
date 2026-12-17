import { renderToStaticMarkup } from "react-dom/server"
import { expect, it, vi } from "vitest"
import { LandingView, TaskDetails } from "../src/components/LandingView"
import { policies } from "../src/core/policies"
import { REPLAY_SECONDS, SAMPLE_HZ } from "../src/core/ringBuffer"

it.each(Object.values(policies))("renders $shortLabel limits and launch action", (task) => {
  const html = renderToStaticMarkup(<TaskDetails task={task} onLaunch={vi.fn()} />)
  expect(html).toContain(task.maxGripForceN + " N")
  expect(html).toContain(`≥${task.staleFrameMs} ms or ≥${task.maxPacketLossPct}% loss`)
  expect(html).toContain(task.failureMode)
  expect(html).toContain(`href="#console">Launch ${task.shortLabel} Console →`)
})

it("exposes only one running profile to assistive technology", () => {
  const html = renderToStaticMarkup(<LandingView onLaunch={vi.fn()} />)
  expect(html.match(/aria-pressed="true"/g)).toHaveLength(1)
  expect(html.match(/class="running" aria-hidden="false"/g)).toHaveLength(1)
})

it("reports the configured replay capacity and domain count", () => {
  const html = renderToStaticMarkup(<LandingView onLaunch={vi.fn()} />)
  expect(html).toContain(`${SAMPLE_HZ * REPLAY_SECONDS} FRAMES · ${SAMPLE_HZ}Hz`)
  expect(html).toContain(`${Object.keys(policies).length} DOMAIN SCHEMAS`)
})
