import { useEffect, useRef, useState } from "react"

export const GUIDE_KEY = "revere_console_guide_seen"

const steps = [
  ["Switch Deployment Domain", "Choose Grocery, Laundry, or Retail in the header. The console loads the domain’s CAM 01 feed and applies its maxGripForceN and latency locks from src/core/policies.ts."],
  ["Triage 1-to-4 Fleet Exceptions", "Select an exception in the right-rail Fleet queue. Engage manual teleoperation, then click the CAM 01 reticle to guide recovery from a slip, tangle, or occlusion. Hand back to autonomy to supervise the next robot."],
  ["Trigger Faults & Watch the Arbiter", "Trigger a Wi-Fi dead zone from the bottom bar to see SAFE-STOP. To test a force clamp, engage manual teleoperation in Grocery and request more than 22 N. The arbiter in src/core/arbiter.ts limits applied force."],
  ["Scrub 30Hz Replay & Export Eval Data", "Drag the replay slider to inspect a captured frame in the 90-frame RingBuffer. Select LIVE to resume. Review retained demonstrations and discarded faults, then use Export Eval Manifest (.json) to inspect episode labels for imitation learning."],
]

export function ConsoleGuideOverlay({ dismiss }: { dismiss: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [step, setStep] = useState(0)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  return <dialog ref={dialog} className="console-guide" aria-labelledby="guide-title"
    onCancel={event => { event.preventDefault(); dismiss() }}>
    <div aria-live="polite">
      <small>Operator guide · {step + 1} / {steps.length}</small>
      <h2 id="guide-title">{steps[step][0]}</h2>
      <p>{steps[step][1]}</p>
    </div>
    <p className="mono">Keys: 1-4 Switch Bot · Space Safe-Stop · Esc Close</p>
    <div className="guide-actions">
      <button onClick={dismiss}>Skip</button>
      <button disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
      {step === steps.length - 1
        ? <button className="primary" onClick={dismiss}>Start Supervising</button>
        : <button className="primary" onClick={() => setStep(step + 1)}>Next</button>}
    </div>
  </dialog>
}
