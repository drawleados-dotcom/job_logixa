import { RESUME_PAGE, type ResumeFontWeight, type ResumeLayout } from "@/lib/resume-templates";

// The same font as the PDF. Text is fitted to the width measured for the PDF, so a stand-in font still lines up.
const WEIGHT: Record<ResumeFontWeight, number> = { regular: 400, medium: 500, semibold: 600, bold: 700 };

/** One page of a resume, drawn exactly as the PDF places it. Without a label it is decorative (thumbnails). */
export function ResumeSheet({ layout, page = 0, label, className }: { layout: ResumeLayout; page?: number; label?: string; className?: string }) {
  return (
    <svg viewBox={`0 0 ${RESUME_PAGE.width} ${RESUME_PAGE.height}`} className={className} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      style={{ fontFamily: "var(--font-sans), sans-serif", fontKerning: "none" }}>
      <rect width={RESUME_PAGE.width} height={RESUME_PAGE.height} fill="#ffffff" />
      {layout[page]?.map((op, i) =>
        op.kind === "rect"
          ? <rect key={i} x={op.x} y={RESUME_PAGE.height - op.y - op.height} width={op.width} height={op.height} fill={op.color} />
          : <text key={i} x={op.x} y={RESUME_PAGE.height - op.y} fontSize={op.size} fill={op.color} textLength={op.width} lengthAdjust="spacingAndGlyphs" xmlSpace="preserve" fontWeight={WEIGHT[op.font]}>{op.text}</text>,
      )}
    </svg>
  );
}
