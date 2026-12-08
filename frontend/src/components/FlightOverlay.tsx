import { useEffect, useState } from 'react';
import { isStudioImage, PHOTO_FILTER } from '../lib/store';

export interface FlightRequest {
  productId: string;
  sourceRect: DOMRect;
  imgSrc: string;
  alt: string;
}

interface FlightOverlayProps {
  flight: FlightRequest | null;
  onLanded: () => void;
}

export function FlightOverlay({ flight, onLanded }: FlightOverlayProps) {
  const [phase, setPhase] = useState<'idle' | 'flying'>('idle');
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (!flight) {
      setPhase('idle');
      setTargetRect(null);
      return;
    }

    // Measure destination rectangle on next animation frames once Detail view mounts
    let raf1 = 0;
    let raf2 = 0;
    let timer = 0;

    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        const destEl = document.getElementById('detail-hero-target');
        if (destEl) {
          setTargetRect(destEl.getBoundingClientRect());
          setPhase('flying');
          timer = window.setTimeout(() => {
            onLanded();
          }, 920);
        } else {
          onLanded();
        }
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      clearTimeout(timer);
    };
  }, [flight, onLanded]);

  if (!flight) return null;

  const activeRect = phase === 'flying' && targetRect ? targetRect : flight.sourceRect;
  const radius = phase === 'flying' ? '10px' : '12px';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed z-[100] overflow-hidden flex items-center justify-center bg-[radial-gradient(circle_at_50%_38%,#f5f5f7_0%,#dedee3_72%,#c6c6ce_100%)] shadow-[0_20px_50px_rgba(0,0,0,0.22)]"
      style={{
        left: `${activeRect.left}px`,
        top: `${activeRect.top}px`,
        width: `${activeRect.width}px`,
        height: `${activeRect.height}px`,
        borderRadius: radius,
        transition:
          phase === 'flying'
            ? 'left 900ms cubic-bezier(0.65, 0, 0.35, 1), top 900ms cubic-bezier(0.65, 0, 0.35, 1), width 900ms cubic-bezier(0.65, 0, 0.35, 1), height 900ms cubic-bezier(0.65, 0, 0.35, 1), border-radius 900ms cubic-bezier(0.65, 0, 0.35, 1)'
            : 'none',
      }}
    >
      {isStudioImage(flight.imgSrc) ? (
        <img
          src={flight.imgSrc}
          alt={flight.alt}
          className="w-[80%] h-[80%] object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.18)]"
        />
      ) : (
        <img
          src={flight.imgSrc}
          alt={flight.alt}
          className="w-full h-full object-cover"
          style={{ filter: PHOTO_FILTER }}
        />
      )}
    </div>
  );
}
