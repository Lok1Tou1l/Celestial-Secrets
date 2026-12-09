import { useEffect, useRef, useState } from 'react';
import { Crosshair, Orbit } from 'lucide-react';

interface MobileControlsProps {
  isAimingAtStar: boolean;
  beamActive: boolean;
  hasSelectedStar: boolean;
  onMove: (x: number, y: number) => void;
  onBeamHold: (held: boolean) => void;
  onFireCrosshair: () => void;
}

const PAD_RADIUS = 52;
const KNOB_MAX_OFFSET = 32;

export function MobileControls({
  isAimingAtStar,
  beamActive,
  hasSelectedStar,
  onMove,
  onBeamHold,
  onFireCrosshair,
}: MobileControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const joystickPointerId = useRef<number | null>(null);
  const beamPointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [beamHeldVisual, setBeamHeldVisual] = useState(false);

  useEffect(() => {
    return () => {
      onMove(0, 0);
      onBeamHold(false);
    };
  }, [onMove, onBeamHold]);

  const updateJoystickFromEvent = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > KNOB_MAX_OFFSET && dist > 0) {
      dx = (dx / dist) * KNOB_MAX_OFFSET;
      dy = (dy / dist) * KNOB_MAX_OFFSET;
    }

    setKnobOffset({ x: dx, y: dy });
    // Invert dy so dragging thumb upward yields +1 forward movement
    onMove(dx / KNOB_MAX_OFFSET, -dy / KNOB_MAX_OFFSET);
  };

  const resetJoystick = () => {
    joystickPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div className="fixed inset-x-0 bottom-14 sm:bottom-16 z-20 pointer-events-none flex items-end justify-between px-4 sm:px-6 pb-2">
      {/* Left Thumb Zone: Analog Brass Astrolabe Movement Pad */}
      <div
        ref={padRef}
        role="application"
        aria-label="Movement joystick"
        onPointerDown={(e) => {
          e.stopPropagation();
          if (joystickPointerId.current !== null) return;
          joystickPointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateJoystickFromEvent(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          e.stopPropagation();
          if (joystickPointerId.current !== e.pointerId) return;
          updateJoystickFromEvent(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          if (joystickPointerId.current === e.pointerId) {
            resetJoystick();
          }
        }}
        onPointerCancel={(e) => {
          e.stopPropagation();
          if (joystickPointerId.current === e.pointerId) {
            resetJoystick();
          }
        }}
        className="pointer-events-auto relative rounded-full border-2 border-[#c79a43]/70 bg-[#1a130b]/60 shadow-[0_6px_22px_rgba(0,0,0,0.55)] flex items-center justify-center touch-none select-none"
        style={{
          width: `${PAD_RADIUS * 2}px`,
          height: `${PAD_RADIUS * 2}px`,
        }}
      >
        {/* Inner engraved compass ring */}
        <div className="pointer-events-none absolute inset-3 rounded-full border border-[#e6b85c]/30" />
        <span className="pointer-events-none absolute top-1.5 text-[9px] font-mono-tabular text-[#d9bc82]/75">
          N
        </span>
        <span className="pointer-events-none absolute bottom-1.5 text-[9px] font-mono-tabular text-[#d9bc82]/75">
          S
        </span>
        <span className="pointer-events-none absolute left-2 text-[9px] font-mono-tabular text-[#d9bc82]/75">
          W
        </span>
        <span className="pointer-events-none absolute right-2 text-[9px] font-mono-tabular text-[#d9bc82]/75">
          E
        </span>

        {/* Movable Brass Thumb Puck */}
        <div
          className="pointer-events-none w-11 h-11 rounded-full parchment-slip border-2 border-[#5b432c] shadow-lg flex items-center justify-center"
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
        >
          <div className="w-3 h-3 rounded-full bg-[#8c2d25]/80 border border-[#c79a43]" />
        </div>
      </div>

      {/* Right Thumb Zone: Hold Beam & Link Star Tactile Triggers */}
      <div className="pointer-events-auto flex items-end gap-3">
        {/* Hold Beam Trigger */}
        <button
          type="button"
          aria-label="Hold to project beam"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            beamPointerId.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            setBeamHeldVisual(true);
            onBeamHold(true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            if (beamPointerId.current === e.pointerId) {
              beamPointerId.current = null;
              setBeamHeldVisual(false);
              onBeamHold(false);
            }
          }}
          onPointerCancel={(e) => {
            e.stopPropagation();
            if (beamPointerId.current === e.pointerId) {
              beamPointerId.current = null;
              setBeamHeldVisual(false);
              onBeamHold(false);
            }
          }}
          className={`min-w-[54px] min-h-[54px] w-14 h-14 rounded-full border-2 flex flex-col items-center justify-center gap-0.5 shadow-xl touch-none select-none transition-transform active:scale-95 ${
            beamHeldVisual || beamActive
              ? 'bg-[#1c4266] border-[#7cd8ff] text-[#e6f5ff]'
              : 'parchment-slip border-[#5b432c] text-[#2a1d12]'
          }`}
        >
          <Orbit
            className={`w-5 h-5 ${beamHeldVisual || beamActive ? 'text-[#7cd8ff]' : 'text-[#46617d]'}`}
          />
          <span className="text-[10px] font-display font-bold leading-none">Beam</span>
        </button>

        {/* Primary Link / Select Star Trigger */}
        <button
          type="button"
          aria-label={hasSelectedStar ? 'Link aimed star' : 'Select aimed star'}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onFireCrosshair();
          }}
          className={`min-w-[64px] min-h-[64px] w-16 h-16 rounded-full border-2 flex flex-col items-center justify-center gap-0.5 shadow-xl touch-none select-none transition-transform active:scale-95 ${
            isAimingAtStar
              ? 'bg-[#c79a43] border-[#fff0c2] text-[#24160a]'
              : 'bg-[#2d1e12]/90 border-[#c79a43] text-[#f5ebd6]'
          }`}
        >
          <Crosshair
            className={`w-6 h-6 ${isAimingAtStar ? 'text-[#24160a]' : 'text-[#e6b85c]'}`}
          />
          <span className="text-[11px] font-display font-bold leading-none">
            {hasSelectedStar ? 'Link' : 'Ignite'}
          </span>
        </button>
      </div>
    </div>
  );
}
