import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Thermometer,
  BatteryCharging,
  ShieldAlert,
  Play,
  RotateCcw,
} from 'lucide-react';
import { ASSET_PATHS } from '../../data/multimodal/briefingData';
import { ResilientImage } from './ResilientImage';

const MEMORY_EVENTS = [
  { minute: 1, label: 'Sink overview' },
  { minute: 4, label: 'Shutoff valve' },
  { minute: 8, label: 'P-trap leak' },
  { minute: 12, label: 'Slip nut wrench' },
  { minute: 16, label: 'Washer check' },
  { minute: 20, label: 'Supply line' },
  { minute: 25, label: 'Dry test' },
  { minute: 30, label: 'Cabinet floor' },
];

const PROACTIVE_TIMELINE = [
  {
    step: 0,
    time: '00:02',
    scene: 'Electrical panel cover removed; breaker #4 remains switched ON.',
    reactive: 'Silent — waiting for you to ask a question.',
    proactive: 'Monitoring quietly — registers breaker #4 in ON position.',
    hazard: false,
  },
  {
    step: 1,
    time: '00:08',
    scene: 'You pick up wire strippers and inspect the junction box.',
    reactive: 'Silent — waiting for you to finish speaking.',
    proactive: 'Cross-checks tool + live breaker state; raises safety priority.',
    hazard: false,
  },
  {
    step: 2,
    time: '00:11',
    scene: 'Your fingers move within inches of the exposed hot copper lead.',
    reactive: 'Still silent — no voice prompt has been spoken yet.',
    proactive:
      'Interrupts unprompted: "Wait — stop. Don\'t touch that wire, you didn\'t turn breaker #4 off."',
    hazard: true,
  },
];

export function FrontierLimitationsLab() {
  // 1. Goldfish Memory (Context Window)
  const [sessionMin, setSessionMin] = useState<number>(22);
  const [fps, setFps] = useState<1 | 2>(1);

  // 2. Spatial & Fine-Motor Blindness
  const [inspectionScale, setInspectionScale] = useState<'macro' | 'micro'>(
    'macro'
  );

  // 3. Battery & Heat
  const [device, setDevice] = useState<'glasses' | 'phone'>('glasses');
  const [videoStreamOn, setVideoStreamOn] = useState<boolean>(true);
  const [audioStreamOn, setAudioStreamOn] = useState<boolean>(true);
  const [uplinkOn, setUplinkOn] = useState<boolean>(true);

  // 4. Proactivity
  const [proactivityMode, setProactivityMode] = useState<'reactive' | 'proactive'>(
    'proactive'
  );
  const [timelineStep, setTimelineStep] = useState<number>(2);

  // Calculations for Context Window (~258 tokens/frame + ~32 audio tokens/sec)
  const tokensPerMin = fps * 60 * 258 + 60 * 32;
  const totalTokens = sessionMin * tokensPerMin;
  const maxContextTokens = 256000;
  const retentionMinutes = Math.floor(maxContextTokens / tokensPerMin);
  const evictedBeforeMinute = Math.max(0, sessionMin - retentionMinutes);

  // Calculations for Battery & Heat
  const batteryWh = device === 'glasses' ? 0.59 : 17.3; // 154mAh vs 4500mAh
  const baseDrawW = device === 'glasses' ? 0.14 : 1.1;
  const videoDrawW = videoStreamOn ? (device === 'glasses' ? 0.42 : 1.8) : 0;
  const audioDrawW = audioStreamOn ? (device === 'glasses' ? 0.12 : 0.45) : 0;
  const radioDrawW = uplinkOn ? (device === 'glasses' ? 0.25 : 1.15) : 0;
  const totalDrawW = baseDrawW + videoDrawW + audioDrawW + radioDrawW;
  const runtimeMinutes = Math.round((batteryWh / totalDrawW) * 60);
  const tempC =
    device === 'glasses'
      ? Math.round(30 + totalDrawW * 15)
      : Math.round(29 + totalDrawW * 3.1);

  const thermalState =
    tempC >= 42
      ? { label: 'Thermal Limit', tone: 'text-red-700 bg-red-50 border-red-200' }
      : tempC >= 37
        ? { label: 'Warm Load', tone: 'text-amber-800 bg-amber-50 border-amber-200' }
        : { label: 'Nominal', tone: 'text-emerald-800 bg-emerald-50 border-emerald-200' };

  const activeTimeline = PROACTIVE_TIMELINE[timelineStep];

  return (
    <section
      id="current-limits"
      className="py-16 md:py-24 border-t border-slate-200 scroll-mt-16"
    >
      <div className="max-w-[1200px] mx-auto px-6">
        {/* Header */}
        <div className="max-w-3xl mb-10">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-3">
            <span>Part 4</span>
            <span aria-hidden="true">·</span>
            <span>Engineering Bottlenecks</span>
            <span aria-hidden="true">·</span>
            <span>Interactive Stress Tests</span>
          </div>
          <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-slate-900 mb-4">
            Why it is not quite movie-level yet
          </h2>
          <p className="text-base text-slate-600 leading-relaxed">
            Automated sensing systems have four practical engineering limits you should understand
            physical and architectural bottlenecks still separate today&apos;s
            systems from a true all-day assistant. Adjust each stress test below.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Bottleneck 1: Goldfish Memory (Context Window) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div>
                <div className="text-xs font-medium text-slate-500 mb-1">
                  01. Short-Term Memory Limit
                </div>
                <h3 className="text-xl font-semibold text-slate-900">
                  The &ldquo;Goldfish Memory&rdquo; Context Window
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  Continuous video burns hundreds of visual tokens every second.
                  After 15–30 minutes, earlier moments get pushed out of memory.
                </p>
              </div>

              {/* Controls */}
              <div className="space-y-4 p-4 bg-slate-50 border border-slate-200 rounded-xl">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <label
                      htmlFor="session-duration"
                      className="font-medium text-slate-700"
                    >
                      Live Session Duration
                    </label>
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      {sessionMin} minutes ({(totalTokens / 1000).toFixed(0)}k tokens)
                    </span>
                  </div>
                  <input
                    id="session-duration"
                    type="range"
                    min={1}
                    max={45}
                    value={sessionMin}
                    onChange={(e) => setSessionMin(Number(e.target.value))}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs font-medium text-slate-700">
                    Video Sampling Rate
                  </span>
                  <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                    <button
                      onClick={() => setFps(1)}
                      className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                        fps === 1
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      1 FPS
                    </button>
                    <button
                      onClick={() => setFps(2)}
                      className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                        fps === 2
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      2 FPS
                    </button>
                  </div>
                </div>
              </div>

              {/* Sliding Window Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {MEMORY_EVENTS.map((ev) => {
                  const notYetShown = ev.minute > sessionMin;
                  const evicted = !notYetShown && ev.minute <= evictedBeforeMinute;
                  return (
                    <div
                      key={ev.minute}
                      className={`p-2.5 rounded-lg border text-xs ${
                        notYetShown
                          ? 'bg-slate-50 border-slate-100 text-slate-400'
                          : evicted
                            ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                            : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono text-[11px] tabular-nums mb-1">
                        <span>Min {ev.minute}</span>
                        {!notYetShown &&
                          (evicted ? (
                            <AlertTriangle className="w-3 h-3 text-amber-700" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="w-3 h-3 text-emerald-700" aria-hidden="true" />
                          ))}
                      </div>
                      <div
                        className={`font-medium truncate ${
                          evicted ? 'line-through opacity-75' : ''
                        }`}
                      >
                        {ev.label}
                      </div>
                      <div className="text-[11px] mt-0.5 opacity-80">
                        {notYetShown
                          ? 'Upcoming'
                          : evicted
                            ? 'Forgotten'
                            : 'In memory'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 text-xs text-slate-600 font-mono tabular-nums">
              Effective recall window at {fps} FPS: ~{retentionMinutes} minutes
              before earliest frames roll off.
            </div>
          </div>

          {/* Bottleneck 2: Spatial & Fine-Motor Blindness */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-slate-500 mb-1">
                    02. Patch Resolution Ceiling
                  </div>
                  <h3 className="text-xl font-semibold text-slate-900">
                    Spatial &amp; Fine-Motor Blindness
                  </h3>
                </div>
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
                  <button
                    onClick={() => setInspectionScale('macro')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                      inspectionScale === 'macro'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Macro Layout
                  </button>
                  <button
                    onClick={() => setInspectionScale('micro')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                      inspectionScale === 'micro'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Pin #4 Check
                  </button>
                </div>
              </div>

              <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
                <ResilientImage
                  src={ASSET_PATHS.motherboardMacro}
                  alt="Desktop motherboard inspection comparing macro slot recognition with micro pin blindness"
                  className={`w-full h-full object-cover transition-transform duration-300 ${
                    inspectionScale === 'micro'
                      ? 'scale-[2.3] origin-[46%_38%]'
                      : 'scale-100'
                  }`}
                />

                {inspectionScale === 'macro' ? (
                  <svg
                    viewBox="0 0 400 300"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  >
                    <rect
                      x="148"
                      y="72"
                      width="62"
                      height="82"
                      rx="4"
                      fill="rgba(5,150,105,0.16)"
                      stroke="#34d399"
                      strokeWidth="2"
                    />
                    <text
                      x="150"
                      y="65"
                      className="fill-white text-[11px] font-mono font-medium"
                    >
                      CPU Socket · 97%
                    </text>
                    <rect
                      x="232"
                      y="36"
                      width="78"
                      height="156"
                      rx="4"
                      fill="rgba(2,132,199,0.16)"
                      stroke="#38bdf8"
                      strokeWidth="2"
                    />
                    <text
                      x="234"
                      y="29"
                      className="fill-white text-[11px] font-mono font-medium"
                    >
                      DIMM RAM Slots · 98%
                    </text>
                  </svg>
                ) : (
                  <div className="absolute inset-0 grid grid-cols-10 grid-rows-8 pointer-events-none">
                    {Array.from({ length: 80 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="border border-amber-300/35 bg-slate-950/20 backdrop-blur-[1.5px]"
                      />
                    ))}
                  </div>
                )}

                <div className="absolute bottom-3 left-3 right-3 bg-slate-950/85 text-white text-xs px-3.5 py-2.5 rounded-lg flex items-center justify-between gap-3">
                  <span>
                    {inspectionScale === 'macro'
                      ? 'Macro recognition: Confidently locates motherboard, RAM channels, and CPU socket.'
                      : 'Micro patch limit: Individual sub-millimeter pins collapse inside coarse vision patches—risk of hallucination.'}
                  </span>
                  <span
                    className={`font-mono shrink-0 ${
                      inspectionScale === 'macro'
                        ? 'text-emerald-300'
                        : 'text-amber-300'
                    }`}
                  >
                    {inspectionScale === 'macro' ? 'Reliable' : 'Low Res'}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 text-xs text-slate-600">
              Vision encoders compress frames into fixed-size patches before
              reasoning, trading millimeter precision for real-time speed.
            </div>
          </div>

          {/* Bottleneck 3: Battery & Heat */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-slate-500 mb-1">
                    03. Power &amp; Thermal Physics
                  </div>
                  <h3 className="text-xl font-semibold text-slate-900">
                    Battery Drain &amp; Wearable Heat
                  </h3>
                </div>
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
                  <button
                    onClick={() => setDevice('glasses')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                      device === 'glasses'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Smart Glasses
                  </button>
                  <button
                    onClick={() => setDevice('phone')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                      device === 'phone'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Smartphone
                  </button>
                </div>
              </div>

              {/* Active Stream Toggles */}
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  onClick={() => setVideoStreamOn((v) => !v)}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    videoStreamOn
                      ? 'bg-sky-50 border-sky-300 text-slate-900'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  <div className="text-xs font-medium">Live Video</div>
                  <div className="text-[11px] font-mono mt-0.5">
                    {videoStreamOn ? 'Active · 1 FPS' : 'Off'}
                  </div>
                </button>
                <button
                  onClick={() => setAudioStreamOn((a) => !a)}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    audioStreamOn
                      ? 'bg-sky-50 border-sky-300 text-slate-900'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  <div className="text-xs font-medium">Open Mic</div>
                  <div className="text-[11px] font-mono mt-0.5">
                    {audioStreamOn ? 'Active · 16 kHz' : 'Off'}
                  </div>
                </button>
                <button
                  onClick={() => setUplinkOn((u) => !u)}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    uplinkOn
                      ? 'bg-sky-50 border-sky-300 text-slate-900'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  <div className="text-xs font-medium">Cloud Uplink</div>
                  <div className="text-[11px] font-mono mt-0.5">
                    {uplinkOn ? 'Streaming' : 'Idle'}
                  </div>
                </button>
              </div>

              {/* Metrics Readout */}
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
                    <BatteryCharging className="w-3.5 h-3.5" aria-hidden="true" />
                    Estimated Continuous Runtime
                  </div>
                  <div className="text-2xl font-semibold font-mono text-slate-900 tabular-nums">
                    {runtimeMinutes >= 90
                      ? `${(runtimeMinutes / 60).toFixed(1)} hrs`
                      : `${runtimeMinutes} min`}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-1">
                    Draw: {totalDrawW.toFixed(2)} W · Cell: {batteryWh} Wh
                  </div>
                </div>

                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col justify-between">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
                    <Thermometer className="w-3.5 h-3.5" aria-hidden="true" />
                    Temple / Chassis Temp
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-2xl font-semibold font-mono text-slate-900 tabular-nums">
                      {tempC}°C
                    </span>
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded border ${thermalState.tone}`}
                    >
                      {thermalState.label}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 text-xs text-slate-600">
              Tiny eyeglass temples hold ~30x less battery energy than a phone,
              limiting continuous live camera streaming to roughly 30–60 minutes.
            </div>
          </div>

          {/* Bottleneck 4: Reactive vs Proactive Tools */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-slate-500 mb-1">
                    04. The Next Frontier
                  </div>
                  <h3 className="text-xl font-semibold text-slate-900">
                    Reactive vs. Proactive Awareness
                  </h3>
                </div>
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
                  <button
                    onClick={() => setProactivityMode('reactive')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                      proactivityMode === 'reactive'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Reactive (Today)
                  </button>
                  <button
                    onClick={() => setProactivityMode('proactive')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                      proactivityMode === 'proactive'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Proactive (Frontier)
                  </button>
                </div>
              </div>

              {/* Timeline Steps */}
              <div className="flex items-center gap-2">
                {PROACTIVE_TIMELINE.map((t) => (
                  <button
                    key={t.step}
                    onClick={() => setTimelineStep(t.step)}
                    className={`flex-1 py-2 px-3 rounded-lg border text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                      timelineStep === t.step
                        ? 'bg-sky-600 border-sky-600 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {t.time} · Step {t.step + 1}
                  </button>
                ))}
              </div>

              {/* Active Scene & Local Optical Overlay */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div>
                  <div className="text-xs font-medium text-slate-500 mb-1">
                    Observed Camera Scene ({activeTimeline.time})
                  </div>
                  <p className="text-sm font-medium text-slate-900">
                    {activeTimeline.scene}
                  </p>
                </div>

                <div
                  className={`p-3.5 rounded-lg border text-xs leading-relaxed flex items-start gap-2.5 ${
                    activeTimeline.hazard && proactivityMode === 'proactive'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                      : activeTimeline.hazard && proactivityMode === 'reactive'
                        ? 'bg-red-50 border-red-200 text-red-900'
                        : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  {activeTimeline.hazard ? (
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" aria-hidden="true" />
                  )}
                  <div>
                    <div className="font-semibold mb-0.5">
                      {proactivityMode === 'proactive'
                        ? 'Proactive Assistant Output'
                        : 'Reactive Assistant Output'}
                    </div>
                    <div>
                      {proactivityMode === 'proactive'
                        ? activeTimeline.proactive
                        : activeTimeline.reactive}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
              <span className="text-xs text-slate-600">
                Step through the breaker scene to compare silence vs. timely
                intervention.
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setTimelineStep(0)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset
                </button>
                <button
                  onClick={() =>
                    setTimelineStep((s) => (s + 1) % PROACTIVE_TIMELINE.length)
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  Next Step
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
