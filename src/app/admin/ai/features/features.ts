/** The automated features of the platform, in plain words: how each decides, and what leaves the platform. */
export function aiFeatures({ configured, toolsOn }: { configured: boolean; toolsOn: boolean }) {
  return [
    {
      id: "matching", name: "Student–Job Matching", kind: "Rules", on: true,
      what: "Recommends jobs to students and shows how well each one fits.",
      how: "Compares the job with the student's preferred roles, skills, locations, work mode, job type, experience and salary. Students see the reasons on the job page. Gender, age and address are never read.",
      data: "Nothing leaves the platform.",
    },
    {
      id: "readiness", name: "Career Readiness", kind: "Rules", on: true,
      what: "Profile strength, and the ATS score of a resume.",
      how: "Profile strength counts the sections a student has filled in. The ATS score checks the resume's text, layout and keywords against fixed rules, and lists what to improve.",
      data: "Nothing leaves the platform.",
    },
    {
      id: "bottlenecks", name: "Hiring Bottleneck Detection", kind: "Rules", on: true,
      what: "Shows employers where candidates wait too long, and drafts a status update for them.",
      how: "Compares each candidate's wait with the employer's own time limits (Settings → Recruitment SLAs in its portal). Nothing is sent, moved or rejected until a person does it.",
      data: "Nothing leaves the platform.",
    },
    {
      id: "resume", name: "AI Resume Assistant", kind: "AI model", on: configured && toolsOn,
      what: "Reviews a resume's wording and suggests better phrasing.",
      how: "Claude, by Anthropic, reads the resume and is told not to invent experience, results or skills. The student asks for each review and agrees before anything is sent.",
      data: "The resume's text goes to Anthropic, only for students who agree.",
    },
  ];
}
