/** Plain-language definitions shown next to reports (requirement 10.5: "clear definitions of metrics"). */
export const METRIC_DEFINITIONS: { term: string; definition: string }[] = [
  { term: "Applied", definition: "An application a candidate submitted during the selected period (withdrawn ones included)." },
  { term: "Shortlisted", definition: "Applications that reached the Shortlisted stage or any later stage." },
  { term: "Offered", definition: "Applications for which the employer sent an offer to the candidate (drafts are not counted)." },
  { term: "Accepted", definition: "Offers the candidate accepted on Talentsphere." },
  { term: "Joined (hired)", definition: "The employer confirmed the candidate joined on or after the joining date. Shown as Hired in the pipeline." },
  { term: "Placed", definition: "A college-verified student with at least one joined full-time role. Internships don't count." },
  { term: "Verified placement", definition: "A joined role confirmed by the student's college placement officer." },
  { term: "Placement %", definition: "Placed students ÷ students marked eligible for placements." },
  { term: "Conversion", definition: "Joined ÷ applied, for applications submitted in the period." },
  { term: "Offer acceptance", definition: "Accepted ÷ (accepted + declined) offers." },
  { term: "Time to hire", definition: "Average number of days from application to joining." },
];
