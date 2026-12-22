'use client';

interface CarDamageMapProps {
  selectedZones: string[];
  onToggleZone?: (zone: string) => void;
  readOnly?: boolean;
}

const ZONES = [
  { id: 'Front Bumper', x: 70, y: 12, w: 80, h: 18 },
  { id: 'Hood', x: 75, y: 34, w: 70, h: 32 },
  { id: 'Windshield', x: 78, y: 70, w: 64, h: 20 },
  { id: 'Roof', x: 78, y: 94, w: 64, h: 48 },
  { id: 'Rear Bumper', x: 70, y: 168, w: 80, h: 18 },
  { id: 'Left Front Door', x: 46, y: 76, w: 26, h: 38 },
  { id: 'Left Rear Door', x: 46, y: 118, w: 26, h: 38 },
  { id: 'Right Front Door', x: 148, y: 76, w: 26, h: 38 },
  { id: 'Right Rear Door', x: 148, y: 118, w: 26, h: 38 },
];

export default function CarDamageMap({
  selectedZones,
  onToggleZone,
  readOnly = false,
}: CarDamageMapProps) {
  return (
    <div className="flex flex-col sm:flex-row items-center gap-4 p-3 rounded-xl border border-slate-200 bg-slate-50/70">
      <svg viewBox="0 0 220 200" className="w-40 h-36 shrink-0 select-none">
        {/* Car Body Outline */}
        <rect x="42" y="10" width="136" height="180" rx="28" fill="#ffffff" stroke="#94a3b8" strokeWidth="2" />
        {ZONES.map((z) => {
          const marked = selectedZones.includes(z.id);
          return (
            <g
              key={z.id}
              onClick={() => !readOnly && onToggleZone?.(z.id)}
              className={readOnly ? '' : 'cursor-pointer'}
            >
              <rect
                x={z.x}
                y={z.y}
                width={z.w}
                height={z.h}
                rx="4"
                fill={marked ? '#fecaca' : '#f1f5f9'}
                stroke={marked ? '#dc2626' : '#cbd5e1'}
                strokeWidth={marked ? '2' : '1'}
              />
              {marked && (
                <circle cx={z.x + z.w / 2} cy={z.y + z.h / 2} r="4" fill="#dc2626" />
              )}
              <title>{z.id}</title>
            </g>
          );
        })}
      </svg>

      <div className="flex-1 text-xs space-y-1.5">
        <div className="font-semibold text-slate-800">
          {readOnly ? 'Recorded Pre-Service Condition' : 'Tap Car Zones to Mark Existing Scratches / Dents'}
        </div>
        {selectedZones.length === 0 ? (
          <p className="text-slate-500">No pre-existing damages marked.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {selectedZones.map((z) => (
              <span
                key={z}
                className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-medium border border-red-200"
              >
                {z}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
