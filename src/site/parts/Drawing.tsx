import type { FieldValues } from "../../core/schema";
import { drawingShapes } from "./drawingShapes";

type Props = { category: FieldValues["category"]; size: FieldValues["size"]; finish?: string | undefined; title: string };

// An ink drawing made from the category and proportions. It is an illustration, not the real item.
export function Drawing({ category, size, finish, title }: Props) {
  const dark = /black|antique/i.test(finish ?? "");
  const shapes = drawingShapes(category, size);
  return (
    <svg viewBox="0 0 200 150" role="img" aria-label={`Illustration of ${title}`} className="drawing">
      <defs>
        <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="5" stroke="currentColor" strokeWidth="1.1" opacity="0.35" />
        </pattern>
      </defs>
      {shapes.map((s, i) =>
        s.kind === "path" ? (
          <path
            key={i}
            d={s.d}
            fill={s.filled ? (dark ? "currentColor" : "url(#hatch)") : "none"}
            fillOpacity={s.filled && dark ? 0.8 : 1}
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : (
          <circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill="var(--paper-raised)" stroke="currentColor" strokeWidth="1.3" />
        ),
      )}
    </svg>
  );
}
