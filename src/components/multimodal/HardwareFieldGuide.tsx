import { useState } from 'react';
import { HARDWARE_PLATFORMS, HardwarePlatform } from '../../data/multimodal/briefingData';

type CategoryFilter = 'All' | HardwarePlatform['category'];

const CATEGORIES: CategoryFilter[] = [
  'All',
  'Smartphones',
  'Smart Glasses',
  'Mixed Reality',
];

export function HardwareFieldGuide() {
  const [filter, setFilter] = useState<CategoryFilter>('All');

  const visible =
    filter === 'All'
      ? HARDWARE_PLATFORMS
      : HARDWARE_PLATFORMS.filter((p) => p.category === filter);

  return (
    <section
      id="hardware-today"
      className="py-16 md:py-24 border-t border-slate-200 scroll-mt-16"
    >
      <div className="max-w-[1200px] mx-auto px-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-3">
              <span>Part 3</span>
              <span aria-hidden="true">·</span>
              <span>Consumer Hardware</span>
              <span aria-hidden="true">·</span>
              <span>Available Today</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-slate-900 mb-3">
              What is readily available right now
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              On-device camera capture and voice tools are already built into everyday hardware you
              own and everyday smart glasses—each trading off battery runtime,
              hands-free ergonomics, and visual overlays.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter hardware by category"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-xl"
          >
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                role="tab"
                aria-selected={filter === cat}
                onClick={() => setFilter(cat)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Platform Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          {visible.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                  <span>{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.availability}</span>
                </div>
                <h3 className="text-xl font-semibold text-slate-900 mb-3">
                  {item.name}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mb-5">
                  {item.summary}
                </p>

                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-700">
                    Practical daily scenarios
                  </div>
                  <ul className="space-y-1.5 text-sm text-slate-600">
                    {item.bestUseCases.map((useCase) => (
                      <li key={useCase} className="flex items-start gap-2">
                        <span
                          aria-hidden="true"
                          className="text-sky-600 font-semibold leading-5"
                        >
                          –
                        </span>
                        <span>{useCase}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-4 text-xs">
                <div>
                  <div className="text-slate-500 mb-0.5">Live Battery</div>
                  <div className="font-mono font-medium text-slate-900 tabular-nums">
                    {item.typicalLiveBattery}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 mb-0.5">Visual Overlay</div>
                  <div className="font-medium text-slate-900">
                    {item.arOverlay}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Clean Tabular Spec Comparison */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-base font-semibold text-slate-900">
              Hardware Trade-Off Matrix
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3.5 px-6">Platform</th>
                  <th className="py-3.5 px-4">Hands-Free POV</th>
                  <th className="py-3.5 px-4">Visual Highlighting</th>
                  <th className="py-3.5 px-4">Live Video Battery</th>
                  <th className="py-3.5 px-6">Typical Weight</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {HARDWARE_PLATFORMS.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-6 font-medium text-slate-900 whitespace-nowrap">
                      {p.name}
                    </td>
                    <td className="py-3.5 px-4">{p.handsFree}</td>
                    <td className="py-3.5 px-4">{p.arOverlay}</td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                      {p.typicalLiveBattery}
                    </td>
                    <td className="py-3.5 px-6 font-mono text-xs tabular-nums whitespace-nowrap">
                      {p.formFactorWeight}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
