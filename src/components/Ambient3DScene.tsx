import React, { useEffect, useRef } from 'react';

/**
 * Luxury warm Nusantara 3D ambient depth layer.
 * Renders glossy floating 3D porcelain/gold/emerald spheres and glass rings
 * with ultra-lightweight GPU parallax on desktop pointer movement.
 */
export function Ambient3DScene() {
  const layerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !layerRef.current) return;
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      layerRef.current.style.setProperty('--px', `${(nx * -14).toFixed(1)}px`);
      layerRef.current.style.setProperty('--py', `${(ny * -10).toFixed(1)}px`);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  return (
    <div
      ref={layerRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 temu-ambient-3d"
    >
      {/* Top-left glossy champagne-gold 3D orb */}
      <div className="temu-orb-3d temu-orb-gold -top-12 -left-10 w-44 h-44 sm:w-64 sm:h-64" />
      {/* Top-right sculpted emerald jade 3D sphere */}
      <div className="temu-orb-3d temu-orb-emerald top-24 -right-12 w-36 h-36 sm:w-56 sm:h-56" />
      {/* Mid-left warm terracotta pearl */}
      <div className="temu-orb-3d temu-orb-terracotta top-[48%] -left-14 w-32 h-32 sm:w-48 sm:h-48" />
      {/* Bottom-right soft blush porcelain orb */}
      <div className="temu-orb-3d temu-orb-pearl bottom-16 right-[8%] w-28 h-28 sm:w-44 sm:h-44" />
      {/* Subtle 3D perspective studio floor horizon glow */}
      <div className="temu-3d-floor-grid" />
    </div>
  );
}
