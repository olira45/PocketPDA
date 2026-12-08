import { CloudSun, MapPin } from 'lucide-react';
import { SpatialRoomShell } from './SpatialRoomShell';

export interface CompactWeatherBubbleProps {
  isDark: boolean;
  onOpenWeather: () => void;
}

export function CompactWeatherBubble({ isDark, onOpenWeather }: CompactWeatherBubbleProps) {
  return (
    <button
      type="button"
      data-testid="compact-weather-bubble"
      onClick={onOpenWeather}
      className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-left shadow-sm transition hover:-translate-y-0.5 ${
        isDark
          ? 'border-white/12 bg-[#1e2d26] text-[#e6e4d8]'
          : 'border-[#e4e2d8] bg-[#fffdf7] text-[#263e37]'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#3d6d7a] text-white shadow-sm">
          <CloudSun size={18} />
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-1 truncate text-xs font-bold">
            <MapPin size={11} className="shrink-0 opacity-70" /> Parkway Village
          </p>
          <p className="truncate text-[11px] opacity-75">Tap to open 10-Day Weather &amp; NEXRAD Radar</p>
        </div>
      </div>
      <div className="shrink-0 text-right">
        <span className="font-display text-lg font-bold">--°F</span>
        <span className="block text-[10px] opacity-70">Weather Room ›</span>
      </div>
    </button>
  );
}

interface WeatherRoomProps {
  onBack: () => void;
}

export default function WeatherRoom({ onBack }: WeatherRoomProps) {
  return (
    <SpatialRoomShell
      breadcrumbs={['Home', 'Weather & Radar']}
      title="Weather & NEXRAD Radar"
      subtitle="Free 10-Day Forecast · Air Quality · Pollen · NWS Alerts · Live Radar"
      onBack={onBack}
    >
      <div className="rounded-2xl border border-current/15 p-5 text-xs">
        <p className="font-semibold">Weather Room initialized for Checkpoint 2 spatial shell.</p>
      </div>
    </SpatialRoomShell>
  );
}
