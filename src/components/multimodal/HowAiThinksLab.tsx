import { useMemo, useState } from 'react';
import { RotateCcw, Play, Sparkles } from 'lucide-react';
import {
  ASSET_PATHS,
  ATTENTION_SENTENCES,
  EMBEDDING_NODES,
  INFERENCE_SCENARIOS,
  cosineSimilarity,
  getAttentionWeights,
  tokenizeText,
} from '../../data/multimodal/briefingData';
import { ResilientImage } from './ResilientImage';

type PipelineStage = 'tokenize' | 'attention' | 'inference';
type InputModality = 'text' | 'image' | 'audio';
type AttentionMode = 'language' | 'vision';

const AUDIO_BARS = [
  0.22, 0.38, 0.74, 0.91, 0.65, 0.42, 0.28, 0.56, 0.84, 0.96, 0.79, 0.48,
  0.31, 0.67, 0.88, 0.72, 0.44, 0.26, 0.53, 0.77, 0.61, 0.35, 0.19, 0.46,
];

const PATCH_LABELS: Record<string, { label: string; rgb: string; lum: string }> = {
  '3-2': { label: 'Wrench Jaw (Steel)', rgb: '[164, 168, 172]', lum: '0.66' },
  '4-2': { label: 'Brass Hex Fitting', rgb: '[178, 142, 74]', lum: '0.58' },
  '3-4': { label: 'Grip Knuckles (Hand)', rgb: '[198, 152, 128]', lum: '0.63' },
  '2-5': { label: 'Forearm / Cuff', rgb: '[56, 68, 84]', lum: '0.26' },
};

export function HowAiThinksLab() {
  const [stage, setStage] = useState<PipelineStage>('tokenize');

  // Stage 1 states
  const [modality, setModality] = useState<InputModality>('text');
  const [customText, setCustomText] = useState(
    'The puppy barked loudly next to the carburetor.'
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string>('dog');
  const [selectedPatch, setSelectedPatch] = useState<{ r: number; c: number }>({
    r: 3,
    c: 4,
  });
  const [selectedAudioFrame, setSelectedAudioFrame] = useState<number>(9);

  // Stage 2 states
  const [attentionMode, setAttentionMode] = useState<AttentionMode>('language');
  const [endingWord, setEndingWord] = useState<'tired' | 'wide'>('tired');
  const [focusTokenIndex, setFocusTokenIndex] = useState<number>(7); // "it"
  const [visionFocus, setVisionFocus] = useState<'hand' | 'wrench'>('hand');

  // Stage 3 states
  const [scenarioKey, setScenarioKey] = useState<'plumbing' | 'animal'>('plumbing');
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [temperature, setTemperature] = useState<number>(0.7);
  const [sampledHistory, setSampledHistory] = useState<string[]>([]);

  const tokens = useMemo(() => tokenizeText(customText), [customText]);

  const selectedNode = useMemo(
    () =>
      EMBEDDING_NODES.find((n) => n.id === selectedNodeId) ?? EMBEDDING_NODES[0],
    [selectedNodeId]
  );

  const neighborScores = useMemo(() => {
    return EMBEDDING_NODES.filter((n) => n.id !== selectedNode.id)
      .map((n) => ({
        node: n,
        score: cosineSimilarity(selectedNode.vector, n.vector),
      }))
      .sort((a, b) => b.score - a.score);
  }, [selectedNode]);

  // Stage 2 attention weights
  const sentenceWords = ATTENTION_SENTENCES[endingWord];
  const attentionWeights = useMemo(
    () => getAttentionWeights(endingWord, focusTokenIndex),
    [endingWord, focusTokenIndex]
  );

  // Stage 3 probabilities via softmax(logit / temperature)
  const currentSteps = INFERENCE_SCENARIOS[scenarioKey];
  const activeStep = currentSteps[Math.min(stepIndex, currentSteps.length - 1)];

  const probabilities = useMemo(() => {
    const temp = Math.max(0.15, temperature);
    const exps = activeStep.candidates.map((c) => Math.exp(c.logit / temp));
    const sum = exps.reduce((a, b) => a + b, 0);
    return activeStep.candidates.map((c, idx) => ({
      ...c,
      prob: exps[idx] / sum,
    }));
  }, [activeStep, temperature]);

  const handleSampleNext = () => {
    // Pick top token deterministically at low temp, weighted sample otherwise
    const r = Math.random();
    let chosen = probabilities[0].token;
    if (temperature > 0.35) {
      let acc = 0;
      for (const item of probabilities) {
        acc += item.prob;
        if (r <= acc) {
          chosen = item.token;
          break;
        }
      }
    }
    setSampledHistory((prev) => [...prev, chosen]);
    if (stepIndex < currentSteps.length - 1) {
      setStepIndex((s) => s + 1);
    }
  };

  const handleResetInference = (nextScenario?: 'plumbing' | 'animal') => {
    if (nextScenario) setScenarioKey(nextScenario);
    setStepIndex(0);
    setSampledHistory([]);
  };

  const patchKey = `${selectedPatch.r}-${selectedPatch.c}`;
  const patchMeta = PATCH_LABELS[patchKey] ?? {
    label: `Visual Patch [${selectedPatch.r}, ${selectedPatch.c}]`,
    rgb: `[${92 + selectedPatch.c * 14}, ${88 + selectedPatch.r * 16}, ${76 + selectedPatch.c * 9}]`,
    lum: (0.28 + ((selectedPatch.r * 7 + selectedPatch.c * 11) % 60) / 100).toFixed(2),
  };

  return (
    <section
      id="how-digital-systems-work"
      className="py-16 md:py-24 border-t border-slate-200 scroll-mt-16"
    >
      <div className="max-w-[1200px] mx-auto px-6">
        {/* Section Header */}
        <div className="max-w-3xl mb-10">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-3">
            <span>Part 1</span>
            <span aria-hidden="true">·</span>
            <span>Mechanism</span>
            <span aria-hidden="true">·</span>
            <span>Interactive Pipeline Sandbox</span>
          </div>
          <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-slate-900 mb-4">
            How Digital Systems Index Text, Vision & Sound
          </h2>
          <p className="text-base text-slate-600 leading-relaxed">
            Digital tools do not think like humans—they convert text, pixels, and audio waveforms into
            numbers, computes mathematical relationships across all pieces at
            once, and predicts the highest-probability continuation. Step
            through all three stages below.
          </p>
        </div>

        {/* Stage Selector Segmented Control */}
        <div
          role="tablist"
          aria-label="Digital signal processing stages"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-xl mb-8"
        >
          <button
            role="tab"
            aria-selected={stage === 'tokenize'}
            onClick={() => setStage('tokenize')}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              stage === 'tokenize'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            01. Tokenization & Embeddings
          </button>
          <button
            role="tab"
            aria-selected={stage === 'attention'}
            onClick={() => setStage('attention')}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              stage === 'attention'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            02. Transformer Self-Attention
          </button>
          <button
            role="tab"
            aria-selected={stage === 'inference'}
            onClick={() => setStage('inference')}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              stage === 'inference'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            03. Prediction & Inference
          </button>
        </div>

        {/* Two-Zone Sandbox: 65% Stage + 35% Concept/Control Deck */}
        {stage === 'tokenize' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Left Interactive Stage */}
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">
                    Stage 1: Translation into Numbers
                  </h3>
                  <p className="text-sm text-slate-500">
                    Switch modalities to see how raw inputs become numeric vectors.
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['text', 'image', 'audio'] as InputModality[]).map((m) => (
                    <button
                      key={m}
                      onClick={() => setModality(m)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer capitalize ${
                        modality === m
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {m === 'text'
                        ? 'Text Tokens'
                        : m === 'image'
                          ? 'Image Patches'
                          : 'Audio Slices'}
                    </button>
                  ))}
                </div>
              </div>

              {modality === 'text' && (
                <div className="space-y-6">
                  {/* Live Tokenizer Input */}
                  <div>
                    <label
                      htmlFor="tokenizer-input"
                      className="block text-xs font-medium text-slate-600 mb-2"
                    >
                      Type any sentence to split it into numbered tokens
                    </label>
                    <input
                      id="tokenizer-input"
                      type="text"
                      value={customText}
                      onChange={(e) => setCustomText(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600/30 focus:border-sky-600"
                    />
                    <div className="mt-3 flex flex-wrap gap-2">
                      {tokens.map((tok, i) => (
                        <div
                          key={`${tok.text}-${i}`}
                          className={`inline-flex items-baseline gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-mono tabular-nums ${
                            tok.isSubword
                              ? 'bg-amber-50 border-amber-200 text-amber-900'
                              : 'bg-sky-50/70 border-sky-200 text-slate-900'
                          }`}
                        >
                          <span className="font-medium">
                            {tok.isSubword ? `##${tok.text}` : tok.text}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {tok.id}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 2D Vector Embedding Map */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-medium text-slate-700">
                        Semantic Embedding Map — Click any concept to measure distance
                      </span>
                      <span className="text-xs font-mono text-slate-500 tabular-nums">
                        Focus: {selectedNode.label}
                      </span>
                    </div>
                    <div className="relative w-full h-72 bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
                      <svg
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        className="w-full h-full"
                        role="img"
                        aria-label="2D semantic embedding map comparing Animal concepts against Tools and Hardware"
                      >
                        {/* Coordinate Grid */}
                        {[20, 40, 60, 80].map((v) => (
                          <g key={v}>
                            <line
                              x1={v}
                              y1={0}
                              x2={v}
                              y2={100}
                              stroke="#e2e8f0"
                              strokeWidth="0.35"
                            />
                            <line
                              x1={0}
                              y1={v}
                              x2={100}
                              y2={v}
                              stroke="#e2e8f0"
                              strokeWidth="0.35"
                            />
                          </g>
                        ))}
                        {/* Similarity Lines from Selected Node */}
                        {EMBEDDING_NODES.filter(
                          (n) => n.id !== selectedNode.id
                        ).map((n) => {
                          const sim = cosineSimilarity(
                            selectedNode.vector,
                            n.vector
                          );
                          const isClose = sim > 0.65;
                          return (
                            <line
                              key={n.id}
                              x1={selectedNode.x}
                              y1={selectedNode.y}
                              x2={n.x}
                              y2={n.y}
                              stroke={isClose ? '#0284c7' : '#cbd5e1'}
                              strokeWidth={isClose ? '0.65' : '0.35'}
                              strokeDasharray={isClose ? undefined : '1.2 1.2'}
                            />
                          );
                        })}
                      </svg>

                      {/* Interactive HTML Nodes overlaid for crisp typography & accessible hit targets */}
                      {EMBEDDING_NODES.map((node) => {
                        const isSelected = node.id === selectedNode.id;
                        const sim = cosineSimilarity(
                          selectedNode.vector,
                          node.vector
                        );
                        return (
                          <button
                            key={node.id}
                            onClick={() => setSelectedNodeId(node.id)}
                            style={{
                              left: `${node.x}%`,
                              top: `${node.y}%`,
                            }}
                            className={`absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded-md text-xs font-medium transition-transform duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-600 ${
                              isSelected
                                ? 'bg-sky-600 text-white shadow-sm scale-105 z-20'
                                : sim > 0.65
                                  ? 'bg-white text-sky-900 border border-sky-300 hover:border-sky-500 z-10'
                                  : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-400 z-10'
                            }`}
                          >
                            {node.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {modality === 'image' && (
                <div className="space-y-4">
                  <p className="text-sm text-slate-600">
                    Vision encoders slice an image into uniform square patches.
                    Click any square patch below to inspect its numerical color
                    and brightness vector.
                  </p>
                  <div className="relative aspect-[4/3] w-full max-w-xl mx-auto rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                    <ResilientImage
                      src={ASSET_PATHS.handWrench}
                      alt="Hand gripping an adjustable wrench sliced into vision patches"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 grid grid-cols-8 grid-rows-6">
                      {Array.from({ length: 48 }).map((_, idx) => {
                        const r = Math.floor(idx / 8);
                        const c = idx % 8;
                        const isActive =
                          selectedPatch.r === r && selectedPatch.c === c;
                        return (
                          <button
                            key={idx}
                            onClick={() => setSelectedPatch({ r, c })}
                            aria-label={`Select image patch row ${r} column ${c}`}
                            className={`border transition-colors cursor-pointer ${
                              isActive
                                ? 'border-sky-400 bg-sky-500/35 ring-2 ring-inset ring-white'
                                : 'border-white/25 hover:bg-white/15'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2 text-xs font-mono text-slate-600 tabular-nums">
                    <span>Selected: {patchMeta.label}</span>
                    <span>Mean RGB: {patchMeta.rgb}</span>
                    <span>Luminance: {patchMeta.lum}</span>
                  </div>
                </div>
              )}

              {modality === 'audio' && (
                <div className="space-y-5">
                  <p className="text-sm text-slate-600">
                    Audio models slice continuous speech waves into 20-millisecond
                    acoustic frames, turning amplitude and frequency bands into
                    vectors. Click any slice to inspect its frame numbers.
                  </p>
                  <div className="h-56 bg-slate-50 border border-slate-200 rounded-xl p-6 flex items-end justify-between gap-1.5">
                    {AUDIO_BARS.map((amp, idx) => {
                      const isSelected = idx === selectedAudioFrame;
                      return (
                        <button
                          key={idx}
                          onClick={() => setSelectedAudioFrame(idx)}
                          aria-label={`Inspect audio slice ${idx + 1} at ${idx * 20} milliseconds`}
                          className="flex-1 h-full flex items-end justify-center group cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-600"
                        >
                          <div
                            style={{ height: `${Math.round(amp * 100)}%` }}
                            className={`w-full rounded-t transition-colors ${
                              isSelected
                                ? 'bg-sky-600'
                                : 'bg-slate-300 group-hover:bg-slate-400'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-3 gap-4 pt-2 text-xs font-mono tabular-nums text-slate-700">
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                      <div className="text-slate-500 mb-1">Time Slice</div>
                      <div className="text-sm font-medium">
                        {selectedAudioFrame * 20} – {(selectedAudioFrame + 1) * 20} ms
                      </div>
                    </div>
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                      <div className="text-slate-500 mb-1">RMS Amplitude</div>
                      <div className="text-sm font-medium">
                        {AUDIO_BARS[selectedAudioFrame].toFixed(2)} dBFS
                      </div>
                    </div>
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                      <div className="text-slate-500 mb-1">Pitch Vector</div>
                      <div className="text-sm font-medium">
                        {(115 + AUDIO_BARS[selectedAudioFrame] * 140).toFixed(0)} Hz
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right Concept & Vector Readout Deck */}
            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6">
              <div>
                <div className="text-xs font-medium text-slate-500 mb-2">
                  Vector Readout · Cosine Proximity
                </div>
                <h4 className="text-lg font-semibold text-slate-900 mb-1">
                  {selectedNode.label}
                </h4>
                <p className="text-xs text-slate-500 mb-4">
                  Cluster: {selectedNode.cluster}
                </p>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg font-mono text-xs text-slate-700 tabular-nums mb-6">
                  vec = [{selectedNode.vector.map((v) => v.toFixed(2)).join(', ')}]
                </div>

                <div className="space-y-3">
                  <div className="text-xs font-medium text-slate-700">
                    Nearest & Farthest Concepts
                  </div>
                  {neighborScores.slice(0, 3).map(({ node, score }) => (
                    <div
                      key={node.id}
                      className="flex items-center justify-between text-sm py-1.5 border-b border-slate-100"
                    >
                      <span className="text-slate-800">{node.label}</span>
                      <span className="font-mono text-xs font-medium text-emerald-700 tabular-nums">
                        Close · {score.toFixed(2)}
                      </span>
                    </div>
                  ))}
                  {neighborScores.slice(-2).map(({ node, score }) => (
                    <div
                      key={node.id}
                      className="flex items-center justify-between text-sm py-1.5 border-b border-slate-100 last:border-b-0"
                    >
                      <span className="text-slate-800">{node.label}</span>
                      <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
                        Far · {score.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
                Notice how <strong className="text-slate-900">Dog</strong>,{' '}
                <strong className="text-slate-900">Puppy</strong>, and{' '}
                <strong className="text-slate-900">Bark</strong> share nearly
                identical numeric coordinates, while{' '}
                <strong className="text-slate-900">Carburetor</strong> sits in
                the opposite corner of embedding space.
              </div>
            </div>
          </div>
        )}

        {stage === 'attention' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">
                    Stage 2: Transformer Self-Attention
                  </h3>
                  <p className="text-sm text-slate-500">
                    Watch attention weights re-route context simultaneously across
                    tokens or image patches.
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    onClick={() => setAttentionMode('language')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      attentionMode === 'language'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Sentence Context
                  </button>
                  <button
                    onClick={() => setAttentionMode('vision')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      attentionMode === 'vision'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Image Patch Links
                  </button>
                </div>
              </div>

              {attentionMode === 'language' ? (
                <div className="space-y-6">
                  {/* Toggle ending word */}
                  <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
                    <span className="text-sm font-medium text-slate-700">
                      Swap the final word to watch what &ldquo;it&rdquo; refers to:
                    </span>
                    <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                      <button
                        onClick={() => {
                          setEndingWord('tired');
                          setFocusTokenIndex(7);
                        }}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          endingWord === 'tired'
                            ? 'bg-sky-600 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        ...too tired
                      </button>
                      <button
                        onClick={() => {
                          setEndingWord('wide');
                          setFocusTokenIndex(7);
                        }}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          endingWord === 'wide'
                            ? 'bg-sky-600 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        ...too wide
                      </button>
                    </div>
                  </div>

                  {/* SVG Attention Arcs + Token Strip */}
                  <div className="pt-2">
                    <svg
                      viewBox="0 0 1100 170"
                      className="w-full h-40 overflow-visible"
                      role="img"
                      aria-label={`Self-attention arcs from token ${sentenceWords[focusTokenIndex]}`}
                    >
                      {sentenceWords.map((word, idx) => {
                        if (idx === focusTokenIndex) return null;
                        const weight = attentionWeights[idx];
                        if (weight < 0.06) return null;
                        const x1 = focusTokenIndex * 100 + 50;
                        const x2 = idx * 100 + 50;
                        const midX = (x1 + x2) / 2;
                        const dist = Math.abs(x2 - x1);
                        const arcHeight = Math.min(148, 35 + dist * 0.22);
                        const isDominant = weight > 0.65;
                        return (
                          <g key={`${word}-${idx}`}>
                            <path
                              d={`M ${x1} 158 Q ${midX} ${158 - arcHeight} ${x2} 158`}
                              fill="none"
                              stroke={isDominant ? '#0284c7' : '#94a3b8'}
                              strokeWidth={Math.max(1.2, weight * 5.2)}
                              strokeOpacity={Math.max(0.25, weight)}
                            />
                            {weight > 0.4 && (
                              <text
                                x={midX}
                                y={154 - arcHeight * 0.56}
                                textAnchor="middle"
                                className="fill-sky-700 font-mono text-[14px] font-medium"
                              >
                                {(weight * 100).toFixed(0)}%
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </svg>

                    <div className="grid grid-cols-11 gap-1.5 mt-1">
                      {sentenceWords.map((word, idx) => {
                        const isFocused = idx === focusTokenIndex;
                        const weight = attentionWeights[idx];
                        const isStrongTarget = !isFocused && weight > 0.65;
                        return (
                          <button
                            key={`${word}-${idx}`}
                            onClick={() => setFocusTokenIndex(idx)}
                            className={`px-1 py-2.5 rounded-lg border text-xs font-medium text-center transition-colors cursor-pointer truncate ${
                              isFocused
                                ? 'bg-sky-600 border-sky-600 text-white'
                                : isStrongTarget
                                  ? 'bg-sky-50 border-sky-400 text-sky-900 font-semibold'
                                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                            }`}
                          >
                            {word}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-slate-500 mt-3">
                      Click any word above to inspect its outgoing self-attention
                      weights.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <span className="text-sm text-slate-600">
                      Click a visual region to inspect how cross-patch attention
                      infers <strong className="text-slate-900">holding a tool</strong>:
                    </span>
                    <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                      <button
                        onClick={() => setVisionFocus('hand')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                          visionFocus === 'hand'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Focus: Hand Patches
                      </button>
                      <button
                        onClick={() => setVisionFocus('wrench')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                          visionFocus === 'wrench'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Focus: Wrench Patches
                      </button>
                    </div>
                  </div>
                  <div className="relative aspect-[4/3] w-full max-w-xl mx-auto rounded-xl overflow-hidden border border-slate-200">
                    <ResilientImage
                      src={ASSET_PATHS.handWrench}
                      alt="Hand gripping adjustable wrench with visual self-attention links"
                      className="w-full h-full object-cover"
                    />
                    <svg
                      viewBox="0 0 400 300"
                      className="absolute inset-0 w-full h-full pointer-events-none"
                    >
                      {/* Wrench box */}
                      <rect
                        x="110"
                        y="148"
                        width="120"
                        height="68"
                        rx="6"
                        fill={
                          visionFocus === 'wrench'
                            ? 'rgba(2,132,199,0.22)'
                            : 'rgba(15,23,42,0.12)'
                        }
                        stroke="#38bdf8"
                        strokeWidth="2"
                      />
                      {/* Hand box */}
                      <rect
                        x="208"
                        y="88"
                        width="125"
                        height="108"
                        rx="6"
                        fill={
                          visionFocus === 'hand'
                            ? 'rgba(2,132,199,0.22)'
                            : 'rgba(15,23,42,0.12)'
                        }
                        stroke="#38bdf8"
                        strokeWidth="2"
                      />
                      {/* Attention bridge curve */}
                      <path
                        d="M 270 142 Q 220 72 170 176"
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="4"
                        strokeOpacity="0.9"
                      />
                      <path
                        d="M 270 142 Q 220 72 170 176"
                        fill="none"
                        stroke="#0284c7"
                        strokeWidth="2.5"
                      />
                      <circle cx="270" cy="142" r="5" fill="#0284c7" stroke="#fff" strokeWidth="2" />
                      <circle cx="170" cy="176" r="5" fill="#0284c7" stroke="#fff" strokeWidth="2" />
                    </svg>
                    <div className="absolute bottom-3 left-3 right-3 bg-slate-900/80 text-white text-xs px-3.5 py-2 rounded-lg flex items-center justify-between gap-2">
                      <span>
                        {visionFocus === 'hand'
                          ? 'Hand patches attend strongly to steel handle & brass hex fitting'
                          : 'Wrench jaw patches attend to gripping fingers + torque angle'}
                      </span>
                      <span className="font-mono text-sky-300 tabular-nums shrink-0">
                        Link 0.89
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right Concept Deck */}
            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6">
              <div>
                <div className="text-xs font-medium text-slate-500 mb-2">
                  Active Attention Breakdown
                </div>
                <h4 className="text-lg font-semibold text-slate-900 mb-3">
                  {attentionMode === 'language'
                    ? `Query token: "${sentenceWords[focusTokenIndex]}"`
                    : 'Cross-Patch Spatial Link'}
                </h4>

                {attentionMode === 'language' ? (
                  <div className="space-y-2.5">
                    {sentenceWords
                      .map((word, idx) => ({ word, weight: attentionWeights[idx], idx }))
                      .sort((a, b) => b.weight - a.weight)
                      .slice(0, 5)
                      .map((item) => (
                        <div key={item.idx} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-800">
                              {item.word}
                            </span>
                            <span className="font-mono tabular-nums text-slate-600">
                              {(item.weight * 100).toFixed(0)}%
                            </span>
                          </div>
                          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              style={{ width: `${Math.round(item.weight * 100)}%` }}
                              className="h-full bg-sky-600 rounded-full transition-all duration-200"
                            />
                          </div>
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
                    <p>
                      A visual Transformer never sees &ldquo;a tool&rdquo; as a
                      single label first. It links patches of fingers curled
                      around steel geometry to assemble the relational concept{' '}
                      <strong className="text-slate-900">
                        holding and turning a wrench
                      </strong>
                      .
                    </p>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
                {endingWord === 'tired'
                  ? 'Because "tired" describes a living creature, Self-Attention shifts 84% of the pronoun weight onto "animal".'
                  : 'Because "wide" describes physical space, Self-Attention immediately shifts 86% of the pronoun weight onto "street".'}
              </div>
            </div>
          </div>
        )}

        {stage === 'inference' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">
                    Stage 3: Statistical Next-Token Prediction
                  </h3>
                  <p className="text-sm text-slate-500">
                    Digital tokenizers score candidate terms in a vocabulary and
                    samples the most probable continuation.
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    onClick={() => handleResetInference('plumbing')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                      scenarioKey === 'plumbing'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Plumbing Prompt
                  </button>
                  <button
                    onClick={() => handleResetInference('animal')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                      scenarioKey === 'animal'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Street Prompt
                  </button>
                </div>
              </div>

              {/* Active Prompt Strip */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm text-slate-800 leading-relaxed">
                <span>{activeStep.prompt}</span>
                <span className="inline-block ml-1.5 px-2 py-0.5 bg-sky-100 text-sky-800 rounded font-medium">
                  [next token ?]
                </span>
              </div>

              {/* Candidate Probability Bars */}
              <div className="space-y-3.5">
                {probabilities.map((cand, idx) => {
                  const pct = cand.prob * 100;
                  return (
                    <div key={cand.token} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-baseline gap-2.5">
                          <span className="font-mono font-medium text-slate-900">
                            {cand.token}
                          </span>
                          <span className="text-xs text-slate-500">
                            {cand.note}
                          </span>
                        </div>
                        <span className="font-mono text-xs font-medium text-slate-800 tabular-nums">
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${Math.max(2, pct)}%` }}
                          className={`h-full rounded-full transition-all duration-200 ${
                            idx === 0 ? 'bg-sky-600' : 'bg-slate-400'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  Step {stepIndex + 1} of {currentSteps.length}
                  {sampledHistory.length > 0 &&
                    ` · Sampled: ${sampledHistory.join(' → ')}`}
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    onClick={() => handleResetInference()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Reset
                  </button>
                  <button
                    onClick={handleSampleNext}
                    disabled={stepIndex >= currentSteps.length - 1 && sampledHistory.length >= currentSteps.length}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    Sample Next Token
                  </button>
                </div>
              </div>
            </div>

            {/* Right Control Deck */}
            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6">
              <div>
                <div className="text-xs font-medium text-slate-500 mb-2">
                  Inference Parameter
                </div>
                <h4 className="text-lg font-semibold text-slate-900 mb-4">
                  Probability Distribution Curve
                </h4>

                <div className="space-y-2 mb-6">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="temp-slider"
                      className="font-medium text-slate-700"
                    >
                      Sampling Temperature
                    </label>
                    <span className="font-mono font-medium text-sky-700 tabular-nums">
                      T = {temperature.toFixed(2)}
                    </span>
                  </div>
                  <input
                    id="temp-slider"
                    type="range"
                    min={0.2}
                    max={1.4}
                    step={0.05}
                    value={temperature}
                    onChange={(e) => setTemperature(parseFloat(e.target.value))}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>0.2 Focused</span>
                    <span>0.7 Balanced</span>
                    <span>1.4 Exploratory</span>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs text-slate-600 leading-relaxed">
                  <div className="flex items-center gap-1.5 font-medium text-slate-900">
                    <Sparkles className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                    Why it feels like understanding
                  </div>
                  <p>
                    Across billions of learned weights, the model does not look
                    up a fixed rulebook—it calculates which continuation has the
                    highest statistical probability given every token and image
                    patch in context.
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 text-xs text-slate-500">
                Lower temperatures lock onto the single strongest prediction;
                higher temperatures flatten the curve so less common words gain
                a chance to be selected.
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
