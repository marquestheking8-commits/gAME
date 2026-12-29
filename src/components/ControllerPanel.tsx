import React, { useEffect, useRef } from 'react';
import {
  getActiveBindingSummary,
  getControllerGlyphs,
  type ControllerFamily,
  type ControllerPreset,
  type ControllerSettings,
} from '../game/controllerMapping';
import { Gamepad2, X, SlidersHorizontal, RotateCcw } from 'lucide-react';

export interface LivePadTelemetry {
  connected: boolean;
  id: string;
  family: ControllerFamily;
  moveX: number;
  moveY: number;
  lookX: number;
  lookY: number;
  l2Analog: number;
  r2Analog: number;
  buttons: ReadonlyArray<number>;
}

interface ControllerPanelProps {
  open: boolean;
  onClose: () => void;
  settings: ControllerSettings;
  onChange: (next: ControllerSettings) => void;
  telemetryRef: React.MutableRefObject<LivePadTelemetry>;
  inVehicle: boolean;
  onResetDefaults: () => void;
}

export const ControllerPanel: React.FC<ControllerPanelProps> = ({
  open,
  onClose,
  settings,
  onChange,
  telemetryRef,
  inVehicle,
  onResetDefaults,
}) => {
  const [viewMode, setViewMode] = React.useState<'foot' | 'vehicle'>(
    inVehicle ? 'vehicle' : 'foot'
  );
  const [snap, setSnap] = React.useState<LivePadTelemetry>(() => ({ ...telemetryRef.current }));

  useEffect(() => {
    setViewMode(inVehicle ? 'vehicle' : 'foot');
  }, [inVehicle]);

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => {
      const cur = telemetryRef.current;
      setSnap({
        ...cur,
        buttons: [...cur.buttons],
      });
    }, 50);
    return () => window.clearInterval(id);
  }, [open, telemetryRef]);

  if (!open) return null;

  const glyphs = getControllerGlyphs(snap.family);
  const bindings = getActiveBindingSummary(settings.preset, snap.family, viewMode === 'vehicle');
  const btnOn = (idx: number) => snap.buttons[idx] === 1;

  const groups = Array.from(new Set(bindings.map((b) => b.group)));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Controller Mapping and Settings"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-2xl border border-neutral-700/80 bg-neutral-900 text-neutral-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-neutral-800 px-5 py-4 sticky top-0 bg-neutral-900/95 backdrop-blur-sm z-10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold leading-tight text-white">
                Controller Mapping
              </h2>
              <p className="text-xs text-neutral-400 truncate">
                {snap.connected
                  ? `${glyphs.shortName} detected · ${snap.id || 'Standard Gamepad'}`
                  : 'No controller connected — plug in or press any button to wake'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close controller settings"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-700 bg-neutral-800 text-neutral-300 hover:bg-neutral-700 hover:text-white cursor-pointer transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-5">
          {/* Preset selector + live SVG diagram */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-3 rounded-xl border border-neutral-800 bg-neutral-950/60 p-4">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-neutral-400">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Control Preset
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    {
                      id: 'modern',
                      title: 'Modern Console',
                      desc: `${glyphs.l2} Aim · ${glyphs.r2} Fire · Analog Gas`,
                    },
                    {
                      id: 'classic_ps2',
                      title: 'Classic PS2',
                      desc: `${glyphs.south} Gas · ${glyphs.r1} Aim · ${glyphs.east} Fire`,
                    },
                  ] as Array<{ id: ControllerPreset; title: string; desc: string }>
                ).map((p) => {
                  const active = settings.preset === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onChange({ ...settings, preset: p.id })}
                      aria-pressed={active}
                      className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-amber-500/15 text-white'
                          : 'border-neutral-800 bg-neutral-900 text-neutral-300 hover:border-neutral-600'
                      }`}
                    >
                      <span className="text-sm font-semibold">{p.title}</span>
                      <span className="text-[11px] text-neutral-400 mt-0.5">{p.desc}</span>
                    </button>
                  );
                })}
              </div>

              {/* Tuning sliders */}
              <div className="flex flex-col gap-2.5 pt-1">
                <label className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-neutral-300">Stick Deadzone</span>
                    <span className="font-mono text-amber-300">
                      {Math.round(settings.deadzone * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.04"
                    max="0.32"
                    step="0.01"
                    value={settings.deadzone}
                    onChange={(e) =>
                      onChange({ ...settings, deadzone: Number(e.target.value) })
                    }
                    className="accent-amber-400 cursor-pointer"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-neutral-300">Camera Sensitivity</span>
                    <span className="font-mono text-amber-300">
                      {settings.lookSensitivity.toFixed(2)}×
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.4"
                    max="2.2"
                    step="0.05"
                    value={settings.lookSensitivity}
                    onChange={(e) =>
                      onChange({ ...settings, lookSensitivity: Number(e.target.value) })
                    }
                    className="accent-amber-400 cursor-pointer"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-neutral-300">ADS Fine-Aim Multiplier</span>
                    <span className="font-mono text-amber-300">
                      {Math.round(settings.adsSensitivity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.25"
                    max="1.0"
                    step="0.02"
                    value={settings.adsSensitivity}
                    onChange={(e) =>
                      onChange({ ...settings, adsSensitivity: Number(e.target.value) })
                    }
                    className="accent-amber-400 cursor-pointer"
                  />
                </label>
              </div>

              {/* Toggles */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                {(
                  [
                    { key: 'invertY', label: 'Invert Look Y' },
                    { key: 'autoCenterCamera', label: 'Auto-Center Cam' },
                    { key: 'sprintToggle', label: `${glyphs.l3} Sprint Toggle` },
                    { key: 'rumbleEnabled', label: 'Haptic Rumble' },
                  ] as const
                ).map(({ key, label }) => {
                  const checked = settings[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      role="switch"
                      aria-checked={checked}
                      onClick={() => onChange({ ...settings, [key]: !checked })}
                      className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                        checked
                          ? 'border-amber-500/60 bg-amber-500/10 text-amber-200'
                          : 'border-neutral-800 bg-neutral-900 text-neutral-400 hover:border-neutral-700'
                      }`}
                    >
                      <span>{label}</span>
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          checked ? 'bg-amber-400' : 'bg-neutral-600'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onResetDefaults}
                className="mt-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs text-neutral-300 hover:bg-neutral-800 cursor-pointer transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Controller Defaults
              </button>
            </div>

            {/* Live Input Visualizer */}
            <div className="flex flex-col items-center justify-between rounded-xl border border-neutral-800 bg-neutral-950/60 p-4">
              <div className="flex w-full items-center justify-between text-xs text-neutral-400 mb-2">
                <span className="uppercase tracking-wider font-medium">Live Input Tester</span>
                <span className={snap.connected ? 'text-emerald-400 font-medium' : 'text-neutral-500'}>
                  {snap.connected ? `${glyphs.shortName} Active` : 'Standby'}
                </span>
              </div>

              <svg viewBox="0 0 320 190" className="w-full max-w-[300px] h-auto select-none">
                {/* Analog trigger bars */}
                <rect x="44" y="8" width="66" height="12" rx="4" fill="#262626" stroke="#404040" />
                <rect
                  x="44"
                  y="8"
                  width={Math.max(0, Math.min(66, snap.l2Analog * 66))}
                  height="12"
                  rx="4"
                  fill="#f59e0b"
                />
                <text x="77" y="17" textAnchor="middle" fill="#fff" fontSize="8" fontWeight="700">
                  {glyphs.l2} {Math.round(snap.l2Analog * 100)}%
                </text>

                <rect x="210" y="8" width="66" height="12" rx="4" fill="#262626" stroke="#404040" />
                <rect
                  x="210"
                  y="8"
                  width={Math.max(0, Math.min(66, snap.r2Analog * 66))}
                  height="12"
                  rx="4"
                  fill="#f59e0b"
                />
                <text x="243" y="17" textAnchor="middle" fill="#fff" fontSize="8" fontWeight="700">
                  {glyphs.r2} {Math.round(snap.r2Analog * 100)}%
                </text>

                {/* Bumpers L1 / R1 */}
                <rect
                  x="42"
                  y="27"
                  width="68"
                  height="15"
                  rx="6"
                  fill={btnOn(4) ? '#f59e0b' : '#262626'}
                  stroke="#525252"
                />
                <text x="76" y="38" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="700">
                  {glyphs.l1}
                </text>

                <rect
                  x="210"
                  y="27"
                  width="68"
                  height="15"
                  rx="6"
                  fill={btnOn(5) ? '#f59e0b' : '#262626'}
                  stroke="#525252"
                />
                <text x="244" y="38" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="700">
                  {glyphs.r1}
                </text>

                {/* Controller shell */}
                <path
                  d="M72 48 H248 C278 48 294 86 294 128 C294 166 266 184 244 168 L216 142 H104 L76 168 C54 184 26 166 26 128 C26 86 42 48 72 48 Z"
                  fill="#1c1c1e"
                  stroke="#404040"
                  strokeWidth="2"
                />

                {/* Select / Start */}
                <rect
                  x="132"
                  y="62"
                  width="22"
                  height="9"
                  rx="4"
                  fill={btnOn(8) ? '#f59e0b' : '#333'}
                />
                <rect
                  x="166"
                  y="62"
                  width="22"
                  height="9"
                  rx="4"
                  fill={btnOn(9) ? '#f59e0b' : '#333'}
                />

                {/* D-Pad */}
                <g transform="translate(80, 92)">
                  <rect x="-8" y="-22" width="16" height="16" rx="3" fill={btnOn(12) ? '#f59e0b' : '#2e2e32'} />
                  <rect x="-8" y="6" width="16" height="16" rx="3" fill={btnOn(13) ? '#f59e0b' : '#2e2e32'} />
                  <rect x="-22" y="-8" width="16" height="16" rx="3" fill={btnOn(14) ? '#f59e0b' : '#2e2e32'} />
                  <rect x="6" y="-8" width="16" height="16" rx="3" fill={btnOn(15) ? '#f59e0b' : '#2e2e32'} />
                </g>

                {/* Face buttons */}
                <g transform="translate(240, 92)">
                  <circle cx="0" cy="-18" r="10" fill={btnOn(3) ? '#22c55e' : '#2e2e32'} stroke="#525252" />
                  <text x="0" y="-15" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="700">{glyphs.north}</text>
                  <circle cx="0" cy="18" r="10" fill={btnOn(0) ? '#3b82f6' : '#2e2e32'} stroke="#525252" />
                  <text x="0" y="21" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="700">{glyphs.south}</text>
                  <circle cx="-18" cy="0" r="10" fill={btnOn(2) ? '#ec4899' : '#2e2e32'} stroke="#525252" />
                  <text x="-18" y="3" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="700">{glyphs.west}</text>
                  <circle cx="18" cy="0" r="10" fill={btnOn(1) ? '#ef4444' : '#2e2e32'} stroke="#525252" />
                  <text x="18" y="3" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="700">{glyphs.east}</text>
                </g>

                {/* Left Analog Stick */}
                <circle cx="122" cy="126" r="20" fill="#141416" stroke="#404040" strokeWidth="1.5" />
                <circle
                  cx={122 + snap.moveX * 11}
                  cy={126 + snap.moveY * 11}
                  r="11"
                  fill={btnOn(10) ? '#f59e0b' : '#3a3a40'}
                  stroke="#71717a"
                />

                {/* Right Analog Stick */}
                <circle cx="198" cy="126" r="20" fill="#141416" stroke="#404040" strokeWidth="1.5" />
                <circle
                  cx={198 + snap.lookX * 11}
                  cy={126 + snap.lookY * 11}
                  r="11"
                  fill={btnOn(11) ? '#f59e0b' : '#3a3a40'}
                  stroke="#71717a"
                />
              </svg>

              <div className="grid grid-cols-2 gap-3 w-full text-[11px] font-mono text-neutral-400 pt-2">
                <div className="rounded-lg bg-neutral-900 border border-neutral-800 px-2.5 py-1.5 text-center">
                  L-Stick: {snap.moveX.toFixed(2)}, {snap.moveY.toFixed(2)}
                </div>
                <div className="rounded-lg bg-neutral-900 border border-neutral-800 px-2.5 py-1.5 text-center">
                  R-Stick: {snap.lookX.toFixed(2)}, {snap.lookY.toFixed(2)}
                </div>
              </div>
            </div>
          </div>

          {/* Complete Binding Table */}
          <div className="flex flex-col gap-3 rounded-xl border border-neutral-800 bg-neutral-950/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium uppercase tracking-wider text-neutral-400">
                {settings.preset === 'modern' ? 'Modern Console' : 'Classic PS2'} Bindings
              </span>
              <div className="inline-flex rounded-lg border border-neutral-800 bg-neutral-900 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('foot')}
                  aria-pressed={viewMode === 'foot'}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                    viewMode === 'foot'
                      ? 'bg-amber-500 text-black'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  On Foot
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('vehicle')}
                  aria-pressed={viewMode === 'vehicle'}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                    viewMode === 'vehicle'
                      ? 'bg-amber-500 text-black'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  In Vehicle
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {groups.map((grp) => (
                <div key={grp} className="rounded-lg border border-neutral-800/80 bg-neutral-900/70 p-2.5">
                  <div className="text-[11px] font-semibold text-amber-400 mb-1.5">{grp}</div>
                  <div className="flex flex-col gap-1">
                    {bindings
                      .filter((b) => b.group === grp)
                      .map((b) => (
                        <div key={`${b.group}-${b.keys}`} className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono text-[11px] rounded bg-neutral-800 border border-neutral-700 px-1.5 py-0.5 text-neutral-100 whitespace-nowrap">
                            {b.keys}
                          </span>
                          <span className="text-neutral-300 text-right">{b.action}</span>
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Lightweight zero-dependency UI shims matching the extracted CitySandbox JSX API
export const Badge: React.FC<{
  variant?: 'default' | 'secondary' | 'outline';
  className?: string;
  children: React.ReactNode;
}> = ({ variant = 'secondary', className = '', children }) => {
  const base =
    'inline-flex items-center shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap select-none';
  const style =
    variant === 'default'
      ? 'bg-amber-500/90 text-black border-amber-400/80'
      : variant === 'outline'
        ? 'bg-transparent text-neutral-200 border-neutral-600'
        : 'bg-neutral-800/90 text-neutral-200 border-neutral-700/80';
  return <div className={`${base} ${style} ${className}`}>{children}</div>;
};

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'default' | 'secondary' | 'outline' | 'ghost';
    size?: 'sm' | 'default' | 'icon';
  }
> = ({ variant = 'secondary', size = 'default', className = '', ...props }) => {
  const base =
    'inline-flex items-center justify-center font-medium transition-colors cursor-pointer select-none disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400';
  const vClass =
    variant === 'default'
      ? 'bg-amber-500 hover:bg-amber-400 text-black border border-transparent rounded-full'
      : variant === 'outline'
        ? 'bg-neutral-900 hover:bg-neutral-800 text-neutral-100 border border-neutral-700 rounded-full'
        : variant === 'ghost'
          ? 'bg-transparent hover:bg-white/10 text-neutral-100 border border-transparent'
          : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-100 border border-neutral-700/80 rounded-full';
  const sClass =
    size === 'icon'
      ? 'h-9 w-9 rounded-full p-0'
      : size === 'sm'
        ? 'h-8 px-3 text-xs'
        : 'h-9 px-4 text-sm';
  return <button type="button" className={`${base} ${vClass} ${sClass} ${className}`} {...props} />;
};

export const ToggleGroup: React.FC<{
  type?: 'single';
  label?: string;
  value: string;
  onValueChange: (val: string) => void;
  children: React.ReactNode;
}> = ({ label, value, onValueChange, children }) => (
  <div className="flex flex-col gap-1.5 w-full">
    {label && <span className="text-xs font-medium text-neutral-400">{label}</span>}
    <div className="inline-flex h-9 w-full items-center rounded-lg border border-neutral-700/80 bg-neutral-800 p-0.5 gap-0.5">
      {React.Children.map(children, (child) => {
        if (!React.isValidElement<{ value: string; children: React.ReactNode }>(child)) {
          return child;
        }
        const active = child.props.value === value;
        return (
          <button
            type="button"
            aria-pressed={active}
            onClick={() => onValueChange(child.props.value)}
            className={`flex-1 h-full rounded-md text-xs font-medium transition-colors cursor-pointer ${
              active
                ? 'bg-amber-500 text-black font-semibold'
                : 'text-neutral-300 hover:bg-neutral-700/70'
            }`}
          >
            {child.props.children}
          </button>
        );
      })}
    </div>
  </div>
);

export const ToggleGroupItem: React.FC<{ value: string; children: React.ReactNode }> = ({
  children,
}) => <>{children}</>;

export const Select: React.FC<{
  label?: string;
  value: string;
  onValueChange: (val: string) => void;
  children: React.ReactNode;
}> = ({ label, value, onValueChange, children }) => {
  const items: Array<{ value: string; label: string }> = [];
  const collect = (node: React.ReactNode) => {
    React.Children.forEach(node, (child) => {
      if (!React.isValidElement<{ value?: string; children?: React.ReactNode }>(child)) return;
      if (typeof child.props.value === 'string') {
        items.push({ value: child.props.value, label: String(child.props.children ?? child.props.value) });
      } else if (child.props.children) {
        collect(child.props.children);
      }
    });
  };
  collect(children);
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && <span className="text-xs font-medium text-neutral-400">{label}</span>}
      <select
        aria-label={label ?? 'Select option'}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        className="h-9 w-full rounded-lg border border-neutral-700/80 bg-neutral-800 px-3 text-sm font-medium text-neutral-100 focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer"
      >
        {items.map((it) => (
          <option key={it.value} value={it.value} className="bg-neutral-900 text-neutral-100">
            {it.label}
          </option>
        ))}
      </select>
    </div>
  );
};

export const SelectTrigger: React.FC<{ children?: React.ReactNode }> = ({ children }) => <>{children}</>;
export const SelectValue: React.FC = () => null;
export const SelectContent: React.FC<{ children?: React.ReactNode }> = ({ children }) => <>{children}</>;
export const SelectItem: React.FC<{ value: string; children?: React.ReactNode }> = ({ children }) => (
  <>{children}</>
);

export class SandboxErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unknown error' };
  }
  componentDidCatch() {
    // Error captured in boundary UI
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 text-red-400 bg-neutral-950 min-h-screen flex flex-col items-center justify-center gap-3">
          <h2 className="text-lg font-semibold">3D Sandbox Failed to Load</h2>
          <p className="text-sm text-neutral-400">{this.state.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

export function usePersistedControllerSettings(): [
  ControllerSettings,
  React.Dispatch<React.SetStateAction<ControllerSettings>>,
] {
  const KEY = 'ps2_city_controller_settings_v1';
  const [settings, setSettings] = React.useState<ControllerSettings>(() => {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ControllerSettings>;
        return {
          preset: parsed.preset === 'classic_ps2' ? 'classic_ps2' : 'modern',
          deadzone:
            typeof parsed.deadzone === 'number'
              ? Math.max(0.04, Math.min(0.32, parsed.deadzone))
              : 0.12,
          lookSensitivity:
            typeof parsed.lookSensitivity === 'number'
              ? Math.max(0.4, Math.min(2.2, parsed.lookSensitivity))
              : 1.0,
          adsSensitivity:
            typeof parsed.adsSensitivity === 'number'
              ? Math.max(0.25, Math.min(1.0, parsed.adsSensitivity))
              : 0.52,
          invertY: Boolean(parsed.invertY),
          autoCenterCamera: parsed.autoCenterCamera !== false,
          rumbleEnabled: parsed.rumbleEnabled !== false,
          sprintToggle: parsed.sprintToggle !== false,
        };
      }
    } catch {
      // ignore storage issues
    }
    return {
      preset: 'modern',
      deadzone: 0.12,
      lookSensitivity: 1.0,
      adsSensitivity: 0.52,
      invertY: false,
      autoCenterCamera: true,
      rumbleEnabled: true,
      sprintToggle: true,
    };
  });

  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    try {
      window.localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      // ignore storage issues
    }
  }, [settings]);

  return [settings, setSettings];
}
