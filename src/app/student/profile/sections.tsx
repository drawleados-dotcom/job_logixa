"use client";
/**
 * The editable list sections of My Profile. SectionEditor takes a validation schema and a render
 * function, which can't be passed from a Server Component (the page) to a Client Component, so each
 * section is wrapped here and the page passes only the items (plain data).
 */
import type * as React from "react";
import { Code2, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SectionEditor } from "@/components/forms/section-editor";
import { achievementSchema, certificationSchema, educationSchema, experienceSchema, projectSchema } from "@/lib/validation/student";
import { MIN_PROJECTS, experienceInputs, projectInputs } from "@/lib/profile-strength";
import { formatDate } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any -- items are the page's JSON copies of the Prisma rows */
type Items = any[];
/** Create Resume puts a checkbox in front of each entry. */
type Lead = (item: any) => React.ReactNode;

function duration(start?: Date | null, end?: Date | null) {
  if (!start) return "";
  const months = Math.max(1, ((end ?? new Date()).getFullYear() - start.getFullYear()) * 12 + (end ?? new Date()).getMonth() - start.getMonth() + 1);
  const y = Math.floor(months / 12), m = months % 12;
  return [y && `${y} yr${y > 1 ? "s" : ""}`, m && `${m} mo${m > 1 ? "s" : ""}`].filter(Boolean).join(" ");
}

export function EducationList({ items, lead }: { items: Items; lead?: Lead }) {
  return (
    <SectionEditor inline lead={lead} kind="education" label="Education" items={items} schema={educationSchema} empty="Add your school and any earlier degrees."
      fields={[{ name: "institution", label: "Institution", required: true, full: true }, { name: "degree", label: "Degree / class", required: true }, { name: "fieldOfStudy", label: "Field of study" }, { name: "startYear", label: "Start year", type: "number" }, { name: "endYear", label: "End year", type: "number" }, { name: "grade", label: "Grade / CGPA / %" }]}
      render={(e) => ({ title: `${e.degree}${e.fieldOfStudy ? `, ${e.fieldOfStudy}` : ""}`, subtitle: [e.institution, [e.startYear, e.endYear].filter(Boolean).join(" – "), e.grade].filter(Boolean).join(" · ") })} />
  );
}

export function ExperienceList({ items, lead }: { items: Items; lead?: Lead }) {
  return (
    <SectionEditor inline lead={lead} section="experience" unfinished={(e) => experienceInputs(e).some(([, ok]) => !ok)} kind="experience" label="Experience" items={items} schema={experienceSchema} empty="Add internships and jobs, with what you worked on."
      fields={[
        { name: "kind", label: "Type", type: "select", options: [{ value: "INTERNSHIP", label: "Internship" }, { value: "EMPLOYMENT", label: "Employment (job)" }] },
        { name: "title", label: "Role / designation", required: true }, { name: "company", label: "Company", type: "company", required: true }, { name: "location", label: "Location", type: "city" },
        { name: "startDate", label: "Start date", type: "date" }, { name: "endDate", label: "End date", type: "date" }, { name: "current", label: "I currently work here", type: "checkbox" },
        { name: "description", label: "What you did", type: "textarea", placeholder: "Responsibilities, technologies used, results" },
      ]}
      render={(e) => ({
        title: <span className="flex flex-wrap items-center gap-2">{e.title}<Badge variant="secondary">{e.kind === "INTERNSHIP" ? "Internship" : "Employment"}</Badge></span>,
        subtitle: [e.company, e.location].filter(Boolean).join(" · ") + (e.startDate ? ` · ${formatDate(e.startDate, "MMM yyyy")} – ${e.current ? "Present" : e.endDate ? formatDate(e.endDate, "MMM yyyy") : "?"} (${duration(new Date(e.startDate), e.current || !e.endDate ? null : new Date(e.endDate))})` : ""),
        body: e.description,
      })} />
  );
}

export function ProjectList({ items }: { items: Items }) {
  return (
    <SectionEditor inline section="projects" unfinished={(p) => projectInputs(p).some(([, ok]) => !ok)} min={MIN_PROJECTS} kind="project" label="Project" items={items} schema={projectSchema} empty="Add projects you've built. They also appear on your public portfolio."
      fields={[{ name: "title", label: "Title", required: true, full: true }, { name: "description", label: "Description", type: "textarea" }, { name: "githubUrl", label: "Code (GitHub) URL", type: "url" }, { name: "liveUrl", label: "Live URL", type: "url" }, { name: "skills", label: "Skills used (comma separated)", full: true }, { name: "published", label: "Show on my public portfolio", type: "checkbox" }]}
      render={(pr) => ({
        title: <span className="flex flex-wrap items-center gap-2">{pr.title}{!pr.published && <Badge variant="secondary">Hidden from portfolio</Badge>}</span>,
        body: pr.description,
        extra: (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            {pr.skills.map((s: string) => <Badge key={s} variant="outline" className="font-normal">{s}</Badge>)}
            {pr.githubUrl && <a href={pr.githubUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline"><Code2 className="h-3 w-3" /> Code</a>}
            {pr.liveUrl && <a href={pr.liveUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline"><ExternalLink className="h-3 w-3" /> Live</a>}
          </div>
        ),
      })} />
  );
}

export function AchievementList({ items, lead }: { items: Items; lead?: Lead }) {
  return (
    <SectionEditor inline lead={lead} kind="achievement" label="Achievement" items={items} schema={achievementSchema} empty="Hackathons, competitions, awards, scholarships."
      fields={[{ name: "title", label: "Title", required: true, full: true }, { name: "date", label: "Date", type: "date" }, { name: "description", label: "Description", type: "textarea" }]}
      render={(a) => ({ title: a.title, subtitle: a.date && formatDate(a.date), body: a.description })} />
  );
}

export function CertificationList({ items, lead }: { items: Items; lead?: Lead }) {
  return (
    <SectionEditor inline lead={lead} kind="certification" label="Certification" items={items} schema={certificationSchema} empty="Courses and certifications with a credential link."
      fields={[{ name: "name", label: "Name", required: true, full: true }, { name: "issuer", label: "Issued by" }, { name: "issuedOn", label: "Issued on", type: "date" }, { name: "credentialUrl", label: "Credential URL", type: "url", full: true }]}
      render={(c) => ({ title: c.name, subtitle: [c.issuer, c.issuedOn && formatDate(c.issuedOn, "MMM yyyy")].filter(Boolean).join(" · "), extra: c.credentialUrl && <a href={c.credentialUrl} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">View credential</a> })} />
  );
}
