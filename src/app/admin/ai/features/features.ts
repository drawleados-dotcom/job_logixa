import type { SettingKey } from "@/lib/services/settings";

type Flags = { configured: boolean; toolsOn: boolean; matchingOn: boolean; readinessOn: boolean; bottlenecksOn: boolean };

/**
 * The automated features of the platform, in plain words: how each decides, and what leaves the platform.
 * `setting`: the platform setting that switches it on and off; `offHint`: what switching it off does.
 */
export function aiFeatures({ configured, toolsOn, matchingOn, readinessOn, bottlenecksOn }: Flags) {
  return [
    {
      id: "matching", name: "Student–Job Matching", kind: "Rules", on: matchingOn, setting: "aiMatching" as SettingKey, switchLabel: "Match students with jobs",
      offHint: "Off: no Recommended for you, AI-matched jobs or match rates. Students can apply to any job whose employer rules they meet.",
      what: "Recommends jobs to students and shows how well each one fits.",
      how: "Compares the job with the student's preferred roles, skills, locations, work mode, job type, experience and salary. Students see the reasons on the job page. Gender, age and address are never read.",
      data: "Nothing leaves the platform.",
    },
    {
      id: "readiness", name: "Career Readiness", kind: "Rules", on: readinessOn, setting: "aiReadiness" as SettingKey, switchLabel: "Show profile strength and ATS scores",
      offHint: "Off hides profile completion and resume ATS scores from every student. The AI resume review is on the ATS page, so it goes too.",
      what: "Profile strength, and the ATS score of a resume.",
      how: "Profile strength counts the sections a student has filled in. The ATS score checks the resume's text, layout and keywords against fixed rules, and lists what to improve.",
      data: "Nothing leaves the platform.",
    },
    {
      id: "bottlenecks", name: "Hiring Bottleneck Detection", kind: "Rules", on: bottlenecksOn, setting: "aiBottlenecks" as SettingKey, switchLabel: "Show employers their bottlenecks",
      offHint: "Off hides the bottleneck report, its dashboard panel and insights, and its reminder buttons from every employer.",
      what: "Shows employers where candidates wait too long, and drafts a status update for them.",
      how: "Compares each candidate's wait with the employer's own time limits (Settings → Recruitment SLAs in its portal). Nothing is sent, moved or rejected until a person does it.",
      data: "Nothing leaves the platform.",
    },
    {
      id: "resume", name: "AI Resume Assistant", kind: "AI model", on: configured && toolsOn, setting: "aiResumeTools" as SettingKey, switchLabel: "Offer it to students",
      offHint: configured ? "Off hides the AI review button for every student." : "No AI key is set on the server (ANTHROPIC_API_KEY), so students don't see it either way.",
      what: "Reviews a resume's wording and suggests better phrasing.",
      how: "Claude, by Anthropic, reads the resume and is told not to invent experience, results or skills. The student asks for each review and agrees before anything is sent.",
      data: "The text of the resume, or of the project they are describing, goes to Anthropic, only for students who agree.",
    },
  ];
}
