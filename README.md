# AisleGuard
**Human-in-the-Loop Robotics | Physical AI | Fleet Supervision**

A browser-based simulation exploring how one operator can safely supervise four grocery-picking robots through exception triage, teleoperation, and safety-aware controls.

[Live Demo](https://aisleguard.vercel.app)

## Why I Built This

Working as a QA Club Engineer at Sam's Club sparked my curiosity about automating repetitive retail operations.

But automation introduces another problem: **What happens when multiple robots need human intervention simultaneously?**

I built AisleGuard to explore how thoughtful human-machine interaction could make multi-robot supervision safer and more efficient.

## What It Does

- **1:4 Fleet Supervision** — Monitor four simulated robots from one interface.
- **Exception Triage** — Prioritize critical interventions instead of constantly monitoring every robot.
- **Teleoperation** — Intervene through contextual controls and click-to-grasp interactions.
- **Safety Guardrails** — Simulate safe-stop behavior during network degradation.
- **Learning Data** — Capture intervention metadata for potential imitation-learning workflows.

## Tech Stack

React · TypeScript · Tailwind CSS · Vite · Vitest

## Run Locally

```bash
npm install
npm run dev
```

## What's Next?

Validate operator workload, test simultaneous exceptions, and explore integration with real robotics systems.

*Independent personal prototype using simulated robots, not a production robotics control system.*
