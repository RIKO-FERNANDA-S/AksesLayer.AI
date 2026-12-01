import type { CSSProperties } from "react";

type IconProps = {
  name: string;
  size?: number;
  color?: string;
  className?: string;
};

/** Material Symbols Outlined glyph. Always decorative: pair it with visible text. */
export function Icon({ name, size, color, className }: IconProps) {
  const style: CSSProperties = {};
  if (size) style.fontSize = size;
  if (color) style.color = color;

  return (
    <span className={className ? `i ${className}` : "i"} style={style} aria-hidden="true">
      {name}
    </span>
  );
}
