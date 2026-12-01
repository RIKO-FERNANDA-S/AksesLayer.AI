"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

type LandingPhotoProps = {
  src: string;
  alt: string;
};

/** Photo with an honest placeholder if the remote image cannot be loaded. */
export function LandingPhoto({ src, alt }: LandingPhotoProps) {
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    // The error event can fire before hydration, so check the loaded state once mounted.
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, []);

  if (failed) {
    return (
      <div className="ph" role="img" aria-label={alt}>
        <span>
          <Icon name="image" />
          Ganti dengan foto asli
        </span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imgRef}
      className="im"
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}
