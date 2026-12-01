/** Words and colours for an ATS score (0–100), shared by the report and the Resumes page. */
export function scoreLabel(score: number) {
  return score >= 80 ? "Excellent" : score >= 65 ? "Good" : score >= 50 ? "Needs work" : "Poor";
}
export function scoreTone(score: number): "success" | "default" | "warning" | "destructive" {
  return score >= 80 ? "success" : score >= 65 ? "default" : score >= 50 ? "warning" : "destructive";
}
