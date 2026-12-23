import * as React from "react";
import { RESUME_PAGE, type ResumeFontWeight, type ResumeLayout } from "@/lib/resume-templates";

// The same font as the PDF. Text is fitted to the width measured for the PDF, so a stand-in font still lines up.
const WEIGHT: Record<ResumeFontWeight, number> = { regular: 400, medium: 500, semibold: 600, bold: 700 };

/** One page of a resume, drawn exactly as the PDF places it. Without a label it is decorative (thumbnails). */
export function ResumeSheet({ layout, page = 0, label, className }: { layout: ResumeLayout; page?: number; label?: string; className?: string }) {
  const clip = React.useId();
  const H = RESUME_PAGE.height;
  return (
    <svg viewBox={`0 0 ${RESUME_PAGE.width} ${H}`} className={className} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      style={{ fontFamily: "var(--font-inter), sans-serif", fontKerning: "none" }}>
      <rect width={RESUME_PAGE.width} height={H} fill="#ffffff" />
      {layout[page]?.map((op, i) => {
        switch (op.kind) {
          case "rect": return <rect key={i} x={op.x} y={H - op.y - op.height} width={op.width} height={op.height} fill={op.color} />;
          case "circle": return <circle key={i} cx={op.cx} cy={H - op.cy} r={op.r} fill={op.color} />;
          case "photo": {
            if (!op.src) return null;
            const id = `${clip}-${i}`, r = op.size / 2;
            return (
              <g key={i}>
                <clipPath id={id}><circle cx={op.x + r} cy={H - op.y - r} r={r} /></clipPath>
                <image href={op.src} x={op.x} y={H - op.y - op.size} width={op.size} height={op.size} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id})`} />
              </g>
            );
          }
          default:
            return <text key={i} x={op.x} y={H - op.y} fontSize={op.size} fill={op.color} textLength={op.width} lengthAdjust="spacingAndGlyphs" xmlSpace="preserve" fontWeight={WEIGHT[op.font]}>{op.text}</text>;
        }
      })}
    </svg>
  );
}
