/**
 * Photos used on the public website and the sign-in pages, self-hosted in public/images/site.
 * The credited ones are free to use under the Unsplash License (https://unsplash.com/license); photographers are
 * credited here and on the About page.
 */
export const SITE_IMAGES = {
  hero: { src: "/images/site/hero-students.jpg", alt: "Five smiling college students sitting together outdoors", credit: "Naassom Azevedo", width: 1600, height: 2069 },
  studying: { src: "/images/site/students-studying.jpg", alt: "Two students with backpacks reading a book together", credit: "Fotos", width: 1000, height: 563 },
  graduate: { src: "/images/site/graduate.jpg", alt: "A smiling graduate holding his graduation cap", credit: "Muhammad Rizwan", width: 1000, height: 662 },
  classroom: { src: "/images/site/classroom.jpg", alt: "Students working in a classroom", credit: "Javier Trueba", width: 1200, height: 800 },
  campus: { src: "/images/site/campus.jpg", alt: "A college campus building behind a green lawn", credit: "Shashank Raghuvanshi", width: 1400, height: 933 },
  teamLaptop: { src: "/images/site/team-laptop.jpg", alt: "Students collaborating around a laptop in a lecture hall", credit: "Vitaly Gariev", width: 1200, height: 675 },
  handshake: { src: "/images/site/interview-handshake.jpg", alt: "A recruiter shaking hands with a candidate after an interview", credit: "Vitaly Gariev", width: 1200, height: 675 },
  interview: { src: "/images/site/interview-women.jpg", alt: "A hiring manager greeting a candidate across a desk", credit: "Resume Genius", width: 1000, height: 667 },
  teamCafe: { src: "/images/site/team-cafe.jpg", alt: "Three young people working on laptops at a table", credit: "Brooke Cagle", width: 1000, height: 667 },
  student: { src: "/images/site/student-portrait.jpg", alt: "A smiling student with headphones and a notebook", credit: "Oluwaseyi Akinlolu", width: 1000, height: 1500 },
  friends: { src: "/images/site/friends-walking.jpg", alt: "A group of young graduates walking together down a street", credit: "Eliott Reyna", width: 1400, height: 786 },
  lecture: { src: "/images/site/lecture.jpg", alt: "Students talking in a lecture hall", credit: "Vitaly Gariev", width: 1200, height: 675 },
  // From the client's landing page content document (no photographer given).
  offerJobs: { src: "/images/site/offer-jobs.jpg", alt: "A candidate in a job interview", credit: null, width: 644, height: 352 },
  offerTraining: { src: "/images/site/offer-training.jpg", alt: "Students learning on workshop equipment with a trainer", credit: null, width: 642, height: 352 },
  offerProjects: { src: "/images/site/offer-projects.jpg", alt: "Three students working on a project at a laptop", credit: null, width: 644, height: 354 },
  offerRecruitment: { src: "/images/site/offer-recruitment.jpg", alt: "A hiring team comparing resumes on a screen", credit: null, width: 642, height: 354 },
  offerReadiness: { src: "/images/site/offer-readiness.jpg", alt: "A mentor talking with a young professional", credit: null, width: 642, height: 354 },
  corporateTeam: { src: "/images/site/corporate-team.jpg", alt: "Recruiters meeting around a table", credit: null, width: 1296, height: 708 },
  // People cut out of their background (transparent): the closing call to action, and the industry cards.
  heroStudent: { src: "/images/site/hero-student-cut.webp", alt: "A smiling student with headphones and a notebook", credit: "Oluwaseyi Akinlolu", width: 556, height: 760 },
  heroGraduate: { src: "/images/site/hero-graduate-cut.webp", alt: "A smiling graduate holding his graduation cap", credit: "Muhammad Rizwan", width: 851, height: 622 },
  ctaStudents: { src: "/images/site/cta-students.webp", alt: "Two students with backpacks reading a book together", credit: "Fotos", width: 622, height: 534 },
  sectorIt: { src: "/images/site/industry-it.webp", alt: "Three young developers at a laptop", credit: null, width: 522, height: 261 },
  sectorPharma: { src: "/images/site/industry-pharma.webp", alt: "Two scientists in lab coats", credit: null, width: 253, height: 316 },
  sectorManufacturing: { src: "/images/site/industry-manufacturing.webp", alt: "Three factory engineers in safety vests", credit: null, width: 242, height: 291 },
  sectorBanking: { src: "/images/site/industry-banking.webp", alt: "A smiling finance professional", credit: null, width: 317, height: 359 },
  sectorBusiness: { src: "/images/site/industry-business.webp", alt: "A business professional in a suit", credit: null, width: 527, height: 386 },
  sectorEngineering: { src: "/images/site/industry-engineering.webp", alt: "Site engineers in hard hats", credit: null, width: 137, height: 264 },
  // Unsplash photo 1635246550194-11af93a2763f, cropped to the students.
  campusStudents: { src: "/images/site/campus-students.jpg", alt: "Students sitting together outside their college building", credit: null, width: 800, height: 600 },
  // Illustrations for the /home-demo hero, each cut out of one supplied picture (transparent), on a round platform.
  ecoStudents: { src: "/images/site/eco-students.webp", alt: "Two students working together at a laptop", credit: null, width: 600, height: 400 },
  ecoEmployers: { src: "/images/site/eco-employers.webp", alt: "Two recruiters talking beside a shortlist of candidates", credit: null, width: 620, height: 440 },
  ecoCollege: { src: "/images/site/eco-college.webp", alt: "A college building with columns and steps", credit: null, width: 720, height: 284 },
} as const;
