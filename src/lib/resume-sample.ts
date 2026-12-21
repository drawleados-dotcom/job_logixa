import type { ResumeData } from "./resume-pdf";

/** A made-up student, to show the resume templates with on the admin screens. */
export const SAMPLE_RESUME: ResumeData = {
  fullName: "Ananya Rao", headline: "Front-end developer", email: "ananya@example.com", phone: "+91 90000 00000", location: "Chennai, Tamil Nadu", links: "linkedin.com/in/ananya · github.com/ananya",
  summary: "Computer science graduate who enjoys turning ideas into clear, fast web apps. Comfortable with React, TypeScript and working closely with designers.",
  skills: ["React", "TypeScript", "JavaScript", "HTML", "CSS", "Node.js", "SQL", "Git"],
  education: [{ degree: "B.E.", institution: "City Engineering College", fieldOfStudy: "Computer Science", startYear: 2022, endYear: 2026, grade: "8.6" }],
  experience: [{ title: "Web development intern", company: "Example Labs", location: "Bengaluru", period: "Jun 2025 - Aug 2025", description: "Built a dashboard that the support team uses every day.\nCut the page's loading time by half." }],
  projects: [
    { title: "Campus Map", description: "Indoor maps that help new students find their classrooms.", skills: ["React", "Node.js"], links: "github.com/ananya/campus-map" },
    { title: "Study Planner", description: "Plans revision around exam dates and sends reminders.", skills: ["TypeScript", "SQL"] },
  ],
  certifications: [{ name: "Cloud Practitioner", issuer: "Example Academy", year: "2025" }],
  achievements: [{ title: "Hackathon winner", description: "First of 80 teams" }],
};
