"use client";
import { useEffect, useRef } from "react";

export function OrbFallback() {
  return (
    <div className="orb-fallback" aria-hidden="true">
      <i className="orbit-line" />
      <i className="orbit-line second" />
      <i className="orb blue-orb" />
      <i className="gold-ring" />
      <i className="orb red-orb" />
    </div>
  );
}

export default function OrbScene() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = host.current!;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let stop: (() => void) | undefined;
    let generation = 0;
    const setup = async () => {
      const version = ++generation;
      stop?.();
      stop = undefined;
      if (preference.matches) return;
      try {
        const { mountScene } = await import("../lib/orb-renderer");
        if (version === generation) stop = mountScene(node);
      } catch {
        /* The gradient composition stays visible when GPU setup fails. */
      }
    };
    void setup();
    preference.addEventListener("change", setup);
    return () => {
      generation++;
      stop?.();
      preference.removeEventListener("change", setup);
    };
  }, []);
  return (
    <div ref={host} className="orb-scene" aria-hidden="true">
      <OrbFallback />
    </div>
  );
}
