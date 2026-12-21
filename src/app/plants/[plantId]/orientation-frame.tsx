"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Wider than this (width / height) counts as landscape. */
const LANDSCAPE_RATIO = 1.15;

/**
 * Sets `data-landscape` once the photo inside has loaded wider than it is tall, so CSS can
 * give it a shorter panel. Stored photos carry no dimensions, so the browser measures.
 */
export function OrientationFrame({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [landscape, setLandscape] = useState(false);

  useEffect(() => {
    const img = ref.current?.querySelector("img");
    if (!img) return;
    const measure = () => {
      if (img.naturalWidth && img.naturalHeight) setLandscape(img.naturalWidth / img.naturalHeight > LANDSCAPE_RATIO);
    };
    if (img.complete) measure();
    img.addEventListener("load", measure);
    return () => img.removeEventListener("load", measure);
  }, []);

  return (
    <div ref={ref} data-landscape={landscape || undefined} className={className}>
      {children}
    </div>
  );
}
