// components/dashboard/MaterialIcon.tsx
import React from "react";

export function MaterialIcon({
  name,
  className = "",
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block align-middle leading-none select-none ${className}`}
      style={{
        fontFamily: '"Material Symbols Outlined"',
        fontWeight: 400,
        fontStyle: "normal",
        fontFeatureSettings: '"liga"',
      }}
    >
      {name}
    </span>
  );
}
