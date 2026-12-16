# AisleGuard

**Revere Physical AI — 1-to-4 Grocery Fleet Supervision Console**

A browser simulation of one operator supervising four grocery picking robots. Built with React, TypeScript, Tailwind CSS, and inline SVG.

## Why exception triage matters

A dedicated operator per robot pays a labor cost even during routine picks. Sharing one operator across robots could reduce labor per order if interventions are brief and infrequent. Simultaneous exceptions can erase that gain as robots sit idle. AisleGuard prioritizes stops and requests for help, shows the last three seconds of pick context, and offers targeted actions before manual takeover.

## Quickstart

Use Node.js 24 and npm.

```sh
npm install
npx vitest run
npm run dev
```

Open the local URL printed by Vite. Start with REV-03, then select any fleet card to target it with the simulator. **Reset Fleet** restores the starting scenario. Run `npm run build` to type-check and bundle for production.

## Scenarios to try

- **Occluded grasp** — On REV-03, press Space and request 35 N. The apple grip caps at 22 N. Use the nudge pad to move the wrist reticle.
- **Wi-Fi dead zone** — Inject 340 ms latency and 11.5% packet loss. Both feeds show a stale-frame warning, motion locks, and the speed cap drops to zero.
- **Out of stock** — Trigger missing stock on REV-03 and press S to substitute Gala apples. Substitution requires permission and a suggested item.
- **Shopper proximity** — Simulate a shopper entering the aisle. The robot pauses without requesting operator assistance.
- **Training hygiene** — Resolve a pick or hand back control. Edit the root cause to pause the two-second handoff. Uncheck retention to discard a lag or fault episode. Session counters track both choices. The simulation logs metadata only.

## Assumptions & Open Questions

The 250 ms degradation and 320 ms stop thresholds are simulation settings. What end-to-end budget can a real ROS 2 deployment sustain across camera capture, transport, operator display, and actuation? Which protections must run locally during a disconnect?

The 1:4 ratio is a design hypothesis. What ratios do operators sustain today, and how do peak exception rates, handling time, and overlapping requests affect wait time and cost per completed order?
