// Sender domains of common applicant-tracking systems.
export const ATS_DOMAINS = [
  "greenhouse.io",
  "lever.co",
  "workday.com",
  "myworkday.com",
  "workable.com",
  "ashbyhq.com",
  "smartrecruiters.com",
  "icims.com",
  "bamboohr.com",
  "jobvite.com",
] as const;

// Words that signal an application-related email (matched in subject or sender).
export const APPLICATION_KEYWORDS = [
  "application",
  "applied",
  "interview",
  "assessment",
  "recruiter",
  "candidacy",
  "your candidate",
  "thank you for applying",
] as const;
