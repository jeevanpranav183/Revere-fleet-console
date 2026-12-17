import { getStation } from "../core/stations"
import type { DomainId } from "../core/policies"
import { useState } from "react"
import { OctagonAlert, Camera, MapPin, Scan } from "lucide-react"
import type { BotUnit } from "../core/types"

function shelfItem(aisle: string) {
  if (aisle.includes("Produce")) return "apple"
  if (aisle.includes("Dairy")) return "yogurt"
  if (aisle.includes("Dry Goods")) return "oats"
  if (aisle.includes("Frozen")) return "peas"
  if (aisle.startsWith("Station") || aisle.startsWith("Folding")) return "shirt"
  return "box"
}

const modes = ["RGB", "DEPTH", "MASK"] as const
type CameraMode = (typeof modes)[number]

type TargetHandler = (point: { x: number; y: number }) => void

function Feed({
  source, stationLabel, cropped = false,
  onTarget,
  bot,
  wrist,
  mode,
  timestamp,
  offset,
}: {
  bot: BotUnit
  cropped?: boolean
  stationLabel?: string
  source?: string
  onTarget?: TargetHandler
  mode: CameraMode
  timestamp: string
  wrist: boolean
  offset: { x: number; y: number }
}) {
  const id = wrist ? "w" : "a"
  const paint = (name: string) => "url(#" + id + name + ")"
  const item = shelfItem(bot.aisle)
  const apple = item === "apple"
  const shelf = {
    apple: "#0a1519",
    yogurt: "#637e92",
    oats: "#584334",
    peas: "#365971",
    box: "#293746",
    shirt: "#303748",
  }[item]
  const colors = bot.itemName.startsWith("Gala")
    ? ["#f0ae58", "#ae4924", "#482219"]
    : ["#e88761", "#a33329", "#42141c"]
  const [imageState, setImageState] = useState<"loading" | "ready" | "failed">(
    "loading",
  )
  const usePhoto = Boolean(source)
  const photo = usePhoto && imageState === "ready"
  const size = wrist ? (photo ? 127 : 93) : 46
  const filter =
    mode === "DEPTH"
      ? "hue-rotate-180 saturate-200 contrast-125"
      : mode === "MASK"
        ? "grayscale contrast-150"
        : ""
  const x = offset.x
  const y = offset.y
  return (
    <div className="feed">
      <div className="camera mono">
        <Camera size={15} />
        {wrist ? "CAM 02 · WRIST GRIPPER" : `CAM 01 · ${stationLabel?.toUpperCase() ?? "OVERHEAD AISLE"}`}
        <time className="ml-auto">{timestamp}</time>
      </div>
      <div className={"absolute inset-0 " + filter}>
        {!photo && (
          <svg
            viewBox="0 0 360 420"
            preserveAspectRatio="xMidYMid slice"
            className="scene"
            aria-label={bot.itemName}
          >
            <defs>
              {[
                colors,
                ["#d6dc84", "#759348", "#233721"],
                ["#ffd98a", "#c48336", "#51351b"],
              ].map(([light, mid, dark], i) => (
                <radialGradient key={i} id={id + i} cx=".34" cy=".26" r=".75">
                  <stop stopColor={light} />
                  <stop offset=".49" stopColor={mid} />
                  <stop offset="1" stopColor={dark} />
                </radialGradient>
              ))}
              <linearGradient id={id + "steel"} x2=".9" y2=".3">
                {["#252f3c", "#748596", "#354657", "#16212d", "#8193a3"].map(
                  (color, i) => (
                    <stop key={i} offset={i / 4} stopColor={color} />
                  ),
                )}
              </linearGradient>
              <pattern
                id={id + "grid"}
                width="24"
                height="24"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M24 0H0V24"
                  fill="none"
                  stroke="#bfefff"
                  opacity=".19"
                />
              </pattern>
              <radialGradient id={id + "shade"} r=".7">
                <stop offset=".25" stopOpacity="0" />
                <stop offset="1" stopColor="#020915" stopOpacity=".85" />
              </radialGradient>
              <linearGradient id={id + "wrap"}>
                {["#050b20", "#ffffff", "#ffffff", "#071326", "#ffffff"].map(
                  (color, i) => (
                    <stop
                      key={i}
                      offset={[0, 0.21, 0.55, 0.93, 1][i]}
                      stopColor={color}
                      stopOpacity={[0.46, 0.24, 0, 0.52, 0.15][i]}
                    />
                  ),
                )}
              </linearGradient>
              <g id={id + item} textAnchor="middle" fontWeight="bold">
                {apple && (
                  <>
                    <ellipse
                      cy="6"
                      rx="32"
                      ry="30"
                      fill="#050810"
                      opacity=".7"
                    />
                    <path d="M0-26C-37-41-42 9-18 26Q-9 32 0 28Q19 35 29 6C37-18 23-36 0-26" />
                    <ellipse
                      cy="-11"
                      rx="8"
                      ry="5"
                      fill="#260f10"
                      opacity=".44"
                    />
                    <path
                      d="M0-10Q-5-18 0-28"
                      stroke="#392515"
                      strokeWidth="3"
                      fill="none"
                    />
                    <path d="M0-15Q6-31 19-24Q15-13 0-15" fill="#537342" />
                    <path
                      d="M-23-5Q-22-17-14-18"
                      fill="none"
                      stroke="#fff"
                      opacity=".38"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    {Array.from({ length: 38 }, (_, i) => (
                      <circle
                        key={i}
                        cx={Math.sin(i * 23) * Math.sqrt(i) * 4}
                        cy={Math.cos(i * 23) * Math.sqrt(i) * 4}
                        r=".48"
                        fill="#fff6ae"
                        opacity=".45"
                      />
                    ))}
                  </>
                )}
                {item === "yogurt" && (
                  <>
                    <ellipse cy="24" rx="24" ry="8" fill="#102638" />
                    <path d="M-29-19L-22 23Q0 35 22 23L29-19Z" fill="#ecf7fd" />
                    <path
                      d="M-25 8Q-8 18 24 14L22 23Q0 34-22 23Z"
                      fill="#287eb9"
                    />
                    <text y="1" fontSize="11" fill="#113c71">
                      GREEK
                    </text>
                    <text y="9" fontSize="6" fill="#113c71">
                      YOGURT
                    </text>
                    <path
                      d="M-29-19L-22 23Q0 35 22 23L29-19Z"
                      fill={paint("wrap")}
                    />
                    <ellipse cy="-19" rx="31" ry="12" fill="#103a74" />
                    <ellipse
                      cy="-22"
                      rx="30"
                      ry="10"
                      fill="#2778bb"
                      stroke="#b9e4ff"
                    />
                    <ellipse
                      cy="-22"
                      rx="24"
                      ry="7"
                      stroke="#84bbe9"
                      fill="none"
                    />
                    <path d="M-11-23Q0-15 12-26Q1-22-11-23" fill="white" />
                  </>
                )}
                {item === "oats" && (
                  <>
                    <path d="M-23-25V25Q0 36 23 25V-25Z" fill="#e4b46a" />
                    <path
                      d="M-23-19Q0-11 23-19V14Q0 23-23 14Z"
                      fill="#fff1cb"
                    />
                    <text y="-6" fontSize="6" fill="#805321">
                      ORGANIC
                    </text>
                    <text y="7" fontSize="13" fill="#503018">
                      OATS
                    </text>
                    <path
                      d="M-22 19Q0 27 22 19"
                      stroke="#86501f"
                      strokeWidth="2"
                      fill="none"
                    />
                    <path d="M-23-25V25Q0 36 23 25V-25Z" fill={paint("wrap")} />
                    <ellipse cy="-23" rx="25" ry="8" fill="#46251d" />
                    <ellipse
                      cy="-26"
                      rx="25"
                      ry="6"
                      fill="#75412c"
                      stroke="#d0a47a"
                    />
                  </>
                )}
                {item === "peas" && (
                  <>
                    <path
                      d="M-27-30H27L24-23Q32 1 24 23L27 30H-27L-24 23Q-32 0-24-23Z"
                      fill="#9ad7f1"
                    />
                    <path
                      d="M-24-22Q0-16 24-22Q33 0 24 22Q0 17-24 22Q-33 0-24-22"
                      fill="#24604c"
                    />
                    <text y="-12" fontSize="5" fill="#cdfaf8">
                      FROZEN
                    </text>
                    <text y="0" fontSize="13" fill="white">
                      PEAS
                    </text>
                    {[-14, -5, 4, 13].map((cx, i) => (
                      <circle
                        key={cx}
                        cx={cx}
                        cy={9 + (i % 2) * 3}
                        r="5.5"
                        fill={paint("1")}
                      />
                    ))}
                    <path
                      d="M-25-27H25M-25 27H25"
                      stroke="#47738b"
                      strokeWidth="4"
                      strokeDasharray="1 2"
                    />
                    <path
                      d="M-24-23Q0-17 24-23Q32 1 24 23Q0 17-24 23Q-32 0-24-23"
                      fill={paint("wrap")}
                    />
                    <path
                      d="M-24-23L-14-10M24 23L15 10"
                      stroke="#cffbea"
                      opacity=".45"
                    />
                  </>
                )}
                {item === "shirt" && (
                  <g stroke="#526987" strokeWidth="1.5">
                    <path fill="#b1c6de" d="M-10-28L-21-24 -32-7 -21-1 -17-7 -18 26Q0 30 18 26L17-7 21-1 32-7 21-24 10-28Q0-16-10-28Z" />
                    <path fill="none" d="M-11-27Q0-7 11-27 M-16 22Q0 25 16 22 M-17-7L-14-17 M17-7L14-17" />
                  </g>
                )}
                {item === "box" && (
                  <rect x="-27" y="-30" width="54" height="60" fill="#a59072" />
                )}
              </g>
            </defs>
            <rect width="360" height="420" fill="#111d24" />
            <g
              transform={
                wrist
                  ? "translate(180 210) scale(2.45) rotate(-14)"
                  : "translate(180 210) rotate(-7)"
              }
            >
              {[-1, 0, 1].map((row) => (
                <g key={row} transform={"translate(0 " + row * 218 + ")"}>
                  <rect
                    x="-182"
                    y="-107"
                    width="364"
                    height="214"
                    rx="9"
                    fill={shelf}
                    stroke="#465963"
                    strokeWidth="7"
                  />
                  {Array.from({ length: 15 }, (_, i) => (
                    <use
                      key={i}
                      href={"#" + id + item}
                      fill={paint(String(row === 0 ? 0 : row < 0 ? 1 : 2))}
                      transform={`translate(${((i % 5) - 2) * 68} ${(Math.floor(i / 5) - 1) * 66}) rotate(${apple ? Math.sin(i * 4 + row) * 90 : item === "peas" ? Math.sin(i + row) * 7 : 0})`}
                    />
                  ))}
                  <path
                    d="M-180 108H180"
                    stroke={paint("steel")}
                    strokeWidth="8"
                  />
                  <rect x="78" y="99" width="58" height="18" fill="#bcc4bc" />
                  <path
                    d="M84 108H130"
                    stroke="#293541"
                    strokeWidth="10"
                    strokeDasharray="1 2 3 1"
                  />
                </g>
              ))}
            </g>
            <rect width="360" height="420" fill={paint("shade")} />
            {wrist &&
              [-1, 1].map((side) => (
                <g key={side} transform={`translate(180 210) scale(${side} 1)`}>
                  <path
                    d="M190 200L92 70 98-25 125-50 154 53 213 95"
                    stroke="#09121a"
                    strokeWidth="7"
                    fill={paint("steel")}
                  />
                  <path
                    d="M180 146L122 58 119-12"
                    stroke="#111c28"
                    strokeWidth="14"
                    fill="none"
                  />
                  <rect
                    x="84"
                    y="-32"
                    width="22"
                    height="82"
                    rx="6"
                    fill="#14212e"
                    stroke="#8292a2"
                    strokeWidth="2"
                  />
                  <path
                    d="M88-24V42"
                    stroke="#8799a9"
                    strokeDasharray="2 4"
                    strokeWidth="6"
                  />
                  <circle
                    cx="130"
                    cy="61"
                    r="18"
                    fill={paint("steel")}
                    stroke="#0b141c"
                    strokeWidth="4"
                  />
                  <circle cx="130" cy="61" r="8" fill="#15212a" />
                </g>
              ))}
            <rect width="360" height="420" fill={paint("grid")} />
          </svg>
        )}
        {usePhoto && imageState !== "failed" && (
          <img
            className="absolute inset-0 h-full w-full object-cover"
            src={source}
            style={cropped ? { transform: "scale(1.5)" } : undefined}
            alt={
              wrist ? "Gripper camera simulation" : "Overhead camera simulation"
            }
            onLoad={() => setImageState("ready")}
            onError={() => setImageState("failed")}
          />
        )}
      </div>
      <svg
        className="scene"
        aria-hidden
        viewBox={photo ? "0 0 746.667 420" : "0 0 360 420"}
        preserveAspectRatio="xMidYMid slice"
      >
        <g
          transform={photo ? "translate(373.333 210)" : "translate(180 210)"}
          fill="none"

        >
          {mode === "MASK" && (
            <rect
              x={-size}
              y={-size}
              width={size * 2}
              height={size * 2}
              rx={size * 0.76}
              fill="currentColor"
              fillOpacity=".38"
              stroke="currentColor"
              strokeWidth="2"
              className={
                bot.status === "INTERVENTION_NEEDED"
                  ? "text-amber-400"
                  : "text-white"
              }

            />
          )}
          <rect
            x={-size}
            y={-size}
            width={2 * size}
            height={2 * size}
            stroke="currentColor"
            strokeDasharray="4 4"
          />
          {[0, 90, 180, 270].map((a) => (
            <path
              key={a}
              transform={"rotate(" + a + ")"}
              d={`M${-size} ${16 - size}v-16h16`}
              stroke="currentColor"
              strokeWidth="3"
            />
          ))}
        </g>
      </svg>
      <svg
        key={bot.id}
        aria-hidden
        className="reticle"
        viewBox="-26 -26 52 52"
        style={{ left: 50 + x / 2 + "%", top: 50 + y / 2 + "%" }}
        fill="none"
        stroke="#ecfeff"
        strokeWidth="1.6"
      >
        <circle r="14" />
        <path d="M-25 0H-6M6 0H25M0-25V-6M0 6V25" />
      </svg>
      {onTarget && (
        <button
          type="button"
          className="point-prompt"
          aria-label={wrist ? "Set grasp target" : "Set overhead grasp target"}
          title="Click to set grasp target"
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect()
            const unit = (v: number) => Math.max(0, Math.min(1, v))
            onTarget(
              event.detail === 0
                ? { x: 0.5, y: 0.5 }
                : {
                    x: unit((event.clientX - rect.left) / rect.width),
                    y: unit((event.clientY - rect.top) / rect.height),
                  },
            )
          }}
        />
      )}
      <div className="absolute right-3 top-[54px] rounded bg-black/75 px-2 py-1 font-mono text-[10px] text-white">
        REC ● 1280×720 · {bot.telemetry.fps}FPS · RGB-D
      </div>
      {mode === "DEPTH" && (
        <div className="absolute bottom-14 left-3 rounded bg-black/80 px-2 py-1 font-mono text-xs text-white">
          0.2m — 1.8m
          <div className="h-1 bg-white/60" />
        </div>
      )}
      {(bot.telemetry.staleFrame || bot.status === "SAFE_STOP") && (
        <div
          className="absolute inset-0"
          style={{
            background:
              "repeating-linear-gradient(transparent 0 2px,#0009 2px 4px)",
          }}
        />
      )}
      <div className="readout mono">
        {wrist
          ? "DIST  4.2 cm"
          : "CONF  " + (bot.exception?.confidencePct ?? 98) + "%"}
      </div>
      <div className="feedFoot mono">
        <span className="camera-target"><Scan size={15} /> TARGET · {bot.itemName}</span>
        {wrist && (
          <>
            GRIP {bot.telemetry.gripForceN} / {bot.gripProfile.maxForceN} N
            <div className="track flex-1">
              <div
                style={{
                  width:
                    (100 * bot.telemetry.gripForceN) /
                      bot.gripProfile.maxForceN +
                    "%",
                }}
              />
            </div>
          </>
        )}
      </div>
    </div>
  )
}

// Each screen unit represents one simulated millimeter. World Y points up.
function meters(mm: number) {
  return (mm / 1000).toFixed(mm % 10 === 0 ? 2 : 3)
}

export function DualCamHud({
  domain = "grocery_produce",
  bot,
  offset,
  stopped,
  now,
  events = [],
  mode: selectedMode, onMode,
  onTarget,
}: {
  bot: BotUnit
  offset: { x: number; y: number }
  stopped: boolean
  now?: Date
  events?: string[]
  domain?: DomainId
  mode?: CameraMode
  onMode?: (mode: CameraMode) => void
  onTarget?: TargetHandler
}) {
  const station = getStation(domain, bot.id)
  const [localMode, setLocalMode] = useState<CameraMode>("RGB")
  const mode = selectedMode ?? localMode
  const setMode = onMode ?? setLocalMode
  const timestamp =
    now?.toLocaleTimeString("en-GB", {
      timeZone: "America/Los_Angeles",
    }) ?? "--:--:--"
  const t = bot.telemetry
  const stale = t.staleFrame || bot.status === "SAFE_STOP"
  const metrics = [
    ["Network", t.latencyMs, "ms"],
    ["Jitter", t.jitterMs, "ms"],
    ["Packet loss", t.packetLossPct, "%"],
    ["FPS", t.fps, ""],
    ["Speed cap", t.speedCapMs, "m/s"],
    ["Grip force", t.gripForceN, "N"],
  ]
  return (
    <article
      className={bot.status}
      style={{ gridTemplateRows: "auto auto minmax(280px,1fr) auto auto auto" }}
    >
      <div className="hudHead flex flex-wrap gap-3 items-center">
        <strong className="text-xl">{bot.id}</strong>
        <span className="font-mono text-[11px] tracking-[0.16em] uppercase text-white/65 opacity-100">SUPERVISOR MODE</span>
        <span className="muted flex gap-1 items-center">
          <MapPin size={14} />
          {bot.aisle}
        </span>
        <span className="badge">{bot.status.replaceAll("_", " ")}</span>
        <div
          role="group"
          aria-label="Camera mode"
          className="ml-auto flex gap-1"
        >
          {modes.map((value) => (
            <button
              type="button"
              key={value}
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
              className="font-mono"
              style={{
                padding: "5px 8px",
                fontSize: 11,
                ...(mode === value
                  ? {
                      background: "#242424",
                      color: "#fff",
                      borderColor: "#666",
                    }
                  : {}),
              }}
            >
              {value}
            </button>
          ))}
        </div>
      </div>
      <div className="mono flex items-center justify-between px-4 pt-2">
        <span>
          EE POSE: X {meters(Math.round(420 + offset.x))}m · Y{" "}
          {meters(Math.round(-180 - offset.y))}m · Z 0.61m
        </span>
        {(stale || bot.status === "TELEOP_ACTIVE") && (
          <small className="ml-auto">{stale ? "MOTION LOCKED" : "MANUAL MODE"}</small>
        )}
      </div>
      <div className={"feeds " + (stale ? "stale" : "")}>
        <Feed
          key={station?.image ?? bot.id}
          source={station?.image}
          stationLabel={station?.zone}
          onTarget={!stale && !stopped && bot.status === "TELEOP_ACTIVE" ? onTarget : undefined}
          mode={mode}
          timestamp={timestamp}
          bot={bot}
          wrist={false}
          offset={offset}
        />
        <Feed
          key={`wrist-${domain}-${bot.id}`}
          source={station?.wristImage ?? station?.image}
          cropped={!station?.wristImage}
          mode={mode}
          timestamp={timestamp}
          bot={bot}
          wrist
          onTarget={
            stale || stopped || bot.status === "AUTO_PAUSED"
              ? undefined
              : onTarget
          }
          offset={offset}
        />
        {stale && (
          <b role="alert">
            <OctagonAlert aria-hidden size={24} />
            {stopped
              ? "STALE FRAME · ESTOP ALL · SAFE-STOP"
              : bot.status === "SAFE_STOP"
                ? "STALE FRAME · LATENCY SPIKE · SAFE-STOP"
                : "STALE FRAME · LATENCY SPIKE · SPEED CAPPED"}
            <span>
              {t.latencyMs} ms · {t.packetLossPct}% packet loss · Motion locked
            </span>
          </b>
        )}
      </div>
      <section className="metrics">
        {metrics.map(([name, value, unit]) => (
          <div key={name}>
            <small>{name}</small>
            <strong>{value}</strong> <span>{unit}</span>
            {name === "Network" && (
              <svg viewBox="0 0 100 18" className={stale ? "red" : "green"}>
                <polyline
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  points={
                    "0,12 6,10 11,12 17,9 22,10 26,5 32,12 38,10 43,11 49,7 54,12 60,10 66,11 70,8 78,11 84,10 " +
                    (stale ? "90,1 100,1" : "90,12 100,9")
                  }
                />
              </svg>
            )}
          </div>
        ))}
      </section>
      <div className="incident mono">{bot.replaySteps.map(step => step.split(": ").at(-1)).join(" → ")}</div>
      <div
        role="log"
        aria-label="ROS events"
        className="min-w-0 bg-[#0b1119] px-4 py-2 font-mono text-[11px] leading-5 text-slate-400"
      >
        {events.slice(-3).map((line, i) => (
          <div
            key={i}
            title={line}
            className={
              "truncate " +
              (line.includes("[WARN]")
                ? "text-amber-300"
                : line.includes("[ERROR]")
                  ? "text-red-400"
                  : "")
            }
          >
            {line}
          </div>
        ))}
      </div>
    </article>
  )
}
