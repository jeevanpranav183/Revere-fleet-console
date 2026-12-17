import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, expect, it, vi } from "vitest"
import App from "../src/App"

afterEach(() => {
  vi.unstubAllGlobals()
})

it.each(["", "#overview"])("opens the task matrix at /%s", (hash) => {
  vi.stubGlobal("window", { location: { hash } })
  const html = renderToStaticMarkup(<App />)
  expect(html).toContain("Embodiment × Task Matrix")
  expect(html).toContain('href="#console"')
  expect(html).toContain("22 N")
})

it("opens the cockpit directly at /#console", () => {
  vi.stubGlobal("window", { location: { hash: "#console" } })
  const html = renderToStaticMarkup(<App />)
  expect(html).toContain("4 ROBOTS ONLINE")
  expect(html).toContain('href="#overview"')
})
