// Word lists used by the ATS resume checker (src/lib/ats/analyze.ts).

/** Standard section headings an ATS looks for, by section. Compared lower-case, letters only. */
export const SECTION_HEADINGS: Record<string, { label: string; names: string[] }> = {
  summary: { label: "Summary", names: ["summary", "professional summary", "profile", "profile summary", "career summary", "objective", "career objective", "professional profile", "about me", "about", "personal statement"] },
  experience: { label: "Experience", names: ["experience", "work experience", "professional experience", "employment", "employment history", "work history", "internships", "internship", "internship experience", "industrial experience", "relevant experience", "industry experience", "career history"] },
  education: { label: "Education", names: ["education", "academic background", "academics", "academic details", "academic qualifications", "educational qualifications", "educational qualification", "qualifications", "academic profile", "education and training"] },
  skills: { label: "Skills", names: ["skills", "technical skills", "key skills", "core skills", "core competencies", "competencies", "skills and tools", "tools and technologies", "technologies", "tech stack", "skill set", "skillset", "it skills", "software skills", "areas of expertise", "expertise", "soft skills"] },
  projects: { label: "Projects", names: ["projects", "academic projects", "personal projects", "key projects", "major projects", "projects undertaken", "project work", "selected projects", "mini projects"] },
  certifications: { label: "Certifications", names: ["certifications", "certification", "certificates", "licenses and certifications", "courses", "courses and certifications", "online courses", "trainings", "training"] },
  achievements: { label: "Achievements", names: ["achievements", "awards", "awards and achievements", "honors", "honours", "honors and awards", "accomplishments", "scholarships"] },
  activities: { label: "Activities", names: ["extracurricular activities", "extra curricular activities", "extracurriculars", "activities", "co curricular activities", "volunteering", "volunteer experience", "leadership", "positions of responsibility", "publications", "research", "languages", "languages known", "interests", "hobbies", "hobbies and interests", "references", "declaration", "personal details", "personal information", "contact", "contact details", "links", "workshops", "seminars", "hackathons", "coding profiles"] },
};

/** Strong verbs to open a bullet with (past tense; present forms are derived in analyze.ts). */
export const ACTION_VERBS = new Set([
  "accelerated", "accomplished", "achieved", "acquired", "adapted", "administered", "advised", "analyzed", "analysed", "architected", "arranged", "assembled", "assessed", "audited", "authored", "automated",
  "balanced", "benchmarked", "boosted", "budgeted", "built", "calculated", "captained", "catalogued", "chaired", "championed", "coached", "coded", "collaborated", "compiled", "completed", "composed", "computed",
  "conceived", "conceptualized", "conducted", "configured", "consolidated", "constructed", "consulted", "contributed", "converted", "coordinated", "co-founded", "crafted", "created", "curated", "customized",
  "cut", "debugged", "decreased", "defined", "delegated", "delivered", "demonstrated", "deployed", "designed", "detected", "developed", "devised", "diagnosed", "digitized", "directed", "discovered", "documented",
  "doubled", "drafted", "drove", "earned", "edited", "educated", "eliminated", "enabled", "engineered", "enhanced", "established", "estimated", "evaluated", "examined", "exceeded", "executed", "expanded",
  "expedited", "experimented", "explored", "extracted", "fabricated", "facilitated", "finalized", "fixed", "forecasted", "formulated", "fostered", "founded", "generated", "grew", "guided", "halved", "headed",
  "hosted", "identified", "illustrated", "implemented", "improved", "increased", "influenced", "initiated", "innovated", "inspected", "installed", "instituted", "instructed", "integrated", "interpreted",
  "interviewed", "introduced", "invented", "investigated", "launched", "led", "leveraged", "maintained", "managed", "mapped", "marketed", "maximized", "measured", "mentored", "merged", "migrated", "minimized",
  "mobilized", "modeled", "modelled", "modernized", "modified", "monitored", "motivated", "negotiated", "networked", "operated", "optimized", "optimised", "orchestrated", "organized", "organised", "outperformed",
  "overhauled", "oversaw", "owned", "partnered", "performed", "persuaded", "piloted", "pioneered", "planned", "predicted", "prepared", "presented", "prioritized", "processed", "produced", "programmed", "promoted",
  "proposed", "prototyped", "proved", "provided", "published", "qualified", "quantified", "raised", "ranked", "realized", "rebuilt", "recommended", "reconciled", "recruited", "redesigned", "reduced", "reengineered",
  "refactored", "refined", "regulated", "rehabilitated", "reorganized", "repaired", "replaced", "reported", "represented", "researched", "resolved", "restored", "restructured", "retained", "revamped", "reviewed",
  "revised", "revitalized", "saved", "scaled", "scheduled", "scripted", "secured", "selected", "served", "set", "shaped", "shipped", "simplified", "simulated", "solved", "sourced", "spearheaded", "sped", "standardized",
  "steered", "streamlined", "strengthened", "structured", "succeeded", "summarized", "supervised", "surpassed", "surveyed", "synthesized", "systematized", "taught", "tested", "tracked", "trained", "transformed",
  "translated", "tripled", "troubleshot", "tuned", "uncovered", "unified", "upgraded", "validated", "verified", "visualized", "volunteered", "won", "wrote",
]);

/** Present-tense forms of common resume verbs, for the tense-consistency check. */
export const PRESENT_VERBS = new Set([
  "analyze", "analyse", "architect", "assist", "automate", "build", "coach", "code", "collaborate", "conduct", "configure", "contribute", "coordinate", "create", "debug", "deliver", "deploy", "design",
  "develop", "document", "drive", "engineer", "enhance", "ensure", "evaluate", "execute", "facilitate", "guide", "handle", "help", "implement", "improve", "increase", "integrate", "lead", "maintain",
  "manage", "mentor", "migrate", "monitor", "optimize", "optimise", "organize", "organise", "own", "oversee", "perform", "plan", "prepare", "present", "produce", "program", "reduce", "refactor", "research",
  "resolve", "review", "run", "scale", "streamline", "supervise", "support", "teach", "test", "track", "train", "troubleshoot", "work", "write",
]);

/** Irregular past forms (regular ones end in -ed). */
export const IRREGULAR_PAST = new Set([
  "built", "led", "wrote", "drove", "won", "grew", "ran", "made", "taught", "sold", "began", "brought", "bought", "chose", "did", "drew", "found", "gave", "got", "held", "kept", "knew", "left", "lost",
  "met", "paid", "rose", "sent", "set", "spoke", "spent", "stood", "thought", "took", "understood", "oversaw", "overcame", "undertook", "troubleshot", "rebuilt", "cut", "sped", "shot", "fed", "hit", "put",
]);

/** -ing forms whose past tense isn't stem + "ed". */
export const ING_TO_PAST: Record<string, string> = {
  building: "built", leading: "led", writing: "wrote", driving: "drove", running: "ran", making: "made", teaching: "taught", selling: "sold", bringing: "brought", choosing: "chose", doing: "did",
  drawing: "drew", finding: "found", giving: "gave", getting: "got", holding: "held", keeping: "kept", overseeing: "oversaw", setting: "set", speaking: "spoke", spending: "spent", taking: "took",
  thinking: "thought", undertaking: "undertook", troubleshooting: "troubleshot", rebuilding: "rebuilt", cutting: "cut", winning: "won", growing: "grew", planning: "planned", shipping: "shipped",
  creating: "created", managing: "managed", designing: "designed", developing: "developed", coding: "coded", automating: "automated", coordinating: "coordinated", organizing: "organized", preparing: "prepared",
  analyzing: "analyzed", analysing: "analysed", optimizing: "optimized", optimising: "optimised", producing: "produced", reducing: "reduced", resolving: "resolved", scheduling: "scheduled", supervising: "supervised",
  testing: "tested", handling: "handled", training: "trained", maintaining: "maintained", implementing: "implemented", deploying: "deployed", integrating: "integrated", improving: "improved", increasing: "increased",
  documenting: "documented", executing: "executed", generating: "generated", migrating: "migrated", monitoring: "monitored", conducting: "conducted", evaluating: "evaluated", configuring: "configured",
  supporting: "supported", researching: "researched", reviewing: "reviewed", tracking: "tracked", collaborating: "collaborated", facilitating: "facilitated", ensuring: "ensured", delivering: "delivered",
  debugging: "debugged", mentoring: "mentored", presenting: "presented", refactoring: "refactored", scaling: "scaled", streamlining: "streamlined", using: "used", programming: "programmed",
};

/** Weak openers or filler phrases, with stronger replacements. */
export const WEAK_PHRASES: { pattern: RegExp; phrase: string; better: string }[] = [
  { pattern: /\bresponsible for\b/i, phrase: "responsible for", better: "Led, Managed or Owned" },
  { pattern: /\bworked on\b/i, phrase: "worked on", better: "Built, Developed or Delivered" },
  { pattern: /\bworked with\b/i, phrase: "worked with", better: "Collaborated with" },
  { pattern: /\bhelped( to| with| in)?\b/i, phrase: "helped", better: "Supported, Enabled or Collaborated to" },
  { pattern: /\bassisted( in| with)?\b/i, phrase: "assisted", better: "Supported or Co-developed" },
  { pattern: /\binvolved in\b/i, phrase: "involved in", better: "Contributed to or Drove" },
  { pattern: /\bparticipated in\b/i, phrase: "participated in", better: "Contributed to (and say what you did)" },
  { pattern: /\b(duties|tasks|responsibilities) included\b/i, phrase: "duties included", better: "a direct action verb" },
  { pattern: /\btasked with\b/i, phrase: "tasked with", better: "Led or Delivered" },
  { pattern: /\bin charge of\b/i, phrase: "in charge of", better: "Led or Managed" },
  { pattern: /\bwas part of\b/i, phrase: "was part of", better: "Contributed to" },
  { pattern: /\b(familiar with|exposure to|basic knowledge of|knowledge of)\b/i, phrase: "familiar with", better: "what you built with it" },
  { pattern: /\bhandled\b/i, phrase: "handled", better: "Managed or Resolved" },
];

/** Overused self-descriptions that say nothing an ATS or recruiter can verify. */
export const BUZZWORDS = [
  "hardworking", "hard-working", "hard working", "team player", "go-getter", "results-driven", "result-oriented", "result oriented", "results oriented", "self-motivated", "highly motivated",
  "self-starter", "synergy", "think outside the box", "out of the box", "go-to person", "proven track record", "best of breed", "quick learner", "fast learner", "strong work ethic", "perfectionist",
  "goal-oriented", "goal oriented", "detail oriented", "dynamic individual", "motivated individual", "passionate individual", "enthusiastic individual", "excellent communication skills", "dedicated individual",
];

/** Personal details that ATS-friendly resumes leave out (they invite bias and waste space). */
export const PERSONAL_DETAILS: { pattern: RegExp; label: string }[] = [
  { pattern: /\b(date of birth|d\.?o\.?b\.?)\b/i, label: "date of birth" },
  { pattern: /^\s*age\s*[:\-]/im, label: "age" },
  { pattern: /\bgender\s*[:\-]/i, label: "gender" },
  { pattern: /\bmarital status\b/i, label: "marital status" },
  { pattern: /\breligion\s*[:\-]/i, label: "religion" },
  { pattern: /\b(caste|community)\s*[:\-]/i, label: "caste" },
  { pattern: /\bnationality\s*[:\-]/i, label: "nationality" },
  { pattern: /\b(father'?s?|mother'?s?) name\b/i, label: "parents' names" },
  { pattern: /\bpassport (no|number)\b/i, label: "passport number" },
];

/** Common misspellings → correct spelling (lower-case). */
export const MISSPELLINGS: Record<string, string> = {
  acheive: "achieve", acheived: "achieved", acheivement: "achievement", acheivements: "achievements", achivement: "achievement", achivements: "achievements", achived: "achieved",
  acomplish: "accomplish", acomplished: "accomplished", accomodate: "accommodate", adress: "address", agression: "aggression", analysys: "analysis", analitical: "analytical",
  analyitcal: "analytical", aplication: "application", aplications: "applications", applicaton: "application", arguement: "argument", atleast: "at least", basicly: "basically", begining: "beginning",
  beleive: "believe", buisness: "business", bussiness: "business", calender: "calendar", certfication: "certification", certificaton: "certification", certifcate: "certificate", collaberate: "collaborate",
  collaberated: "collaborated", collegue: "colleague", collegues: "colleagues", comittee: "committee", commited: "committed", comunication: "communication", communcation: "communication",
  comunicate: "communicate", concious: "conscious", cordinate: "coordinate", cordinated: "coordinated", cordinator: "coordinator", databse: "database", definately: "definitely", deployement: "deployment",
  desgin: "design", desgined: "designed", devloped: "developed", devlopment: "development", developement: "development", developped: "developed", diffrent: "different", dissapoint: "disappoint",
  effecient: "efficient", efficent: "efficient", efficeincy: "efficiency", embarass: "embarrass", engeneer: "engineer", enginner: "engineer", engieer: "engineer", enviroment: "environment", enviornment: "environment",
  excercise: "exercise", existance: "existence", experiance: "experience", experince: "experience", expirience: "experience", expertize: "expertise", familar: "familiar", familier: "familiar", finaly: "finally",
  foriegn: "foreign", freind: "friend", fullfill: "fulfil", goverment: "government", graduaion: "graduation", grammer: "grammar", happend: "happened", immediatly: "immediately", implmented: "implemented",
  impliment: "implement", implimented: "implemented", improvment: "improvement", independant: "independent", inteface: "interface", intrested: "interested", interships: "internships", interenship: "internship",
  internhip: "internship", javscript: "javascript", knowlege: "knowledge", knowledgable: "knowledgeable", langauge: "language", langauges: "languages", leadeship: "leadership", liason: "liaison",
  maintainance: "maintenance", maintanance: "maintenance", managment: "management", mangement: "management", manger: "manager", millenium: "millennium", neccessary: "necessary", necesary: "necessary",
  noticable: "noticeable", occured: "occurred", occurence: "occurrence", oppurtunity: "opportunity", oppertunity: "opportunity", optimze: "optimize", orgnized: "organized", orgainzed: "organized",
  perfomance: "performance", performace: "performance", persistant: "persistent", persue: "pursue", posession: "possession", prefered: "preferred", presense: "presence", proffesional: "professional",
  profesional: "professional", proficent: "proficient", programing: "programming", programer: "programmer", projet: "project", publically: "publicly", realy: "really", reccomend: "recommend",
  recomend: "recommend", recieve: "receive", recieved: "received", refered: "referred", relevent: "relevant", reponsible: "responsible", resposible: "responsible", responsibilty: "responsibility",
  responsibilites: "responsibilities", seperate: "separate", seperately: "separately", sence: "sense", simular: "similar", skils: "skills", sofware: "software", softwere: "software", speach: "speech",
  stratergy: "strategy", stratergies: "strategies", strenght: "strength", strenghts: "strengths", succes: "success", succesful: "successful", sucessful: "successful", succesfully: "successfully",
  sucessfully: "successfully", suprise: "surprise", techincal: "technical", tecnical: "technical", technolgy: "technology", technolgies: "technologies", tecnology: "technology", teh: "the", thier: "their",
  tommorow: "tomorrow", truely: "truly", uderstanding: "understanding", undestanding: "understanding", univeristy: "university", universty: "university", unviersity: "university", untill: "until",
  usefull: "useful", wich: "which", wierd: "weird", writting: "writing", wrok: "work", wroked: "worked", yeild: "yield", acheiving: "achieving", resposibilities: "responsibilities", hackthon: "hackathon",
  hackathan: "hackathon", knowldge: "knowledge", cirriculum: "curriculum", curiculum: "curriculum", recived: "received", coordinatd: "coordinated", acedemic: "academic", acadamic: "academic", accademic: "academic", activites: "activities", addtional: "additional", aquire: "acquire",
  aquired: "acquired", assesment: "assessment", attendence: "attendance", beggining: "beginning", catagory: "category", comming: "coming", completly: "completely", consistant: "consistent", critisism: "criticism",
  dependancy: "dependency", descision: "decision", desicion: "decision", enterpreneur: "entrepreneur", entreprenuer: "entrepreneur", equiped: "equipped", excelent: "excellent", exellent: "excellent",
  fourty: "forty", gaurantee: "guarantee", harrass: "harass", heirarchy: "hierarchy", hygene: "hygiene", innitiative: "initiative", intiative: "initiative", inititative: "initiative", lisence: "licence",
  medecine: "medicine", mispell: "misspell", negociate: "negotiate", ocassion: "occasion", paralel: "parallel", particpated: "participated", paticipated: "participated", percieve: "perceive", plannning: "planning",
  practicle: "practical", prefrence: "preference", priviledge: "privilege", proccess: "process", procces: "process", relaible: "reliable", reliabilty: "reliability", repetion: "repetition",
  sargent: "sergeant", scalabilty: "scalability", scedule: "schedule", shedule: "schedule", sincerly: "sincerely", strategical: "strategic", supress: "suppress", tendancy: "tendency", threshhold: "threshold",
  transfered: "transferred", upto: "up to", vaccuum: "vacuum", visable: "visible", wether: "whether",
};

/** Official spelling of technology and brand names, keyed by lower-case token. */
export const TECH_CASING: Record<string, string> = {
  javascript: "JavaScript", typescript: "TypeScript", github: "GitHub", gitlab: "GitLab", linkedin: "LinkedIn", nodejs: "Node.js", reactjs: "React", nextjs: "Next.js", expressjs: "Express.js",
  vuejs: "Vue.js", angularjs: "AngularJS", mongodb: "MongoDB", mysql: "MySQL", postgresql: "PostgreSQL", postgres: "Postgres", html: "HTML", html5: "HTML5", css: "CSS", css3: "CSS3", sql: "SQL",
  aws: "AWS", api: "API", apis: "APIs", json: "JSON", jquery: "jQuery", tensorflow: "TensorFlow", pytorch: "PyTorch", numpy: "NumPy", opencv: "OpenCV", graphql: "GraphQL", devops: "DevOps",
  iot: "IoT", ios: "iOS", php: "PHP", python: "Python", kotlin: "Kotlin", flutter: "Flutter", django: "Django", fastapi: "FastAPI", docker: "Docker", kubernetes: "Kubernetes", jenkins: "Jenkins",
  linux: "Linux", ubuntu: "Ubuntu", figma: "Figma", jira: "Jira", matlab: "MATLAB", autocad: "AutoCAD", solidworks: "SolidWorks", salesforce: "Salesforce", wordpress: "WordPress",
  photoshop: "Photoshop", powerpoint: "PowerPoint", youtube: "YouTube", firebase: "Firebase", springboot: "Spring Boot", tailwindcss: "Tailwind CSS", bootstrap: "Bootstrap", redux: "Redux",
  webpack: "Webpack", sqlite: "SQLite", nosql: "NoSQL", oauth: "OAuth", jwt: "JWT", restful: "RESTful", xml: "XML", ajax: "AJAX", keras: "Keras",
  matplotlib: "Matplotlib", tableau: "Tableau", powerbi: "Power BI", gcp: "GCP", dsa: "DSA", oop: "OOP", oops: "OOPs", dbms: "DBMS",
  sdlc: "SDLC", nlp: "NLP", llm: "LLM", llms: "LLMs", genai: "GenAI", java: "Java", golang: "Golang", ruby: "Ruby", rails: "Rails", laravel: "Laravel", graphana: "Grafana", grafana: "Grafana",
  kafka: "Kafka", redis: "Redis", nginx: "NGINX", ansible: "Ansible", terraform: "Terraform", arduino: "Arduino", verilog: "Verilog", vlsi: "VLSI", ansys: "ANSYS", catia: "CATIA", plc: "PLC",
  seo: "SEO", crm: "CRM", erp: "ERP", gpa: "GPA", cgpa: "CGPA", sgpa: "SGPA",
};

type Skill = { name: string; aliases: string[]; soft?: boolean };
// "=" before an alias makes it case-sensitive (for words that are also plain English: React, Go, REST, Excel…).
const s = (name: string, ...aliases: string[]): Skill => ({ name, aliases: aliases.length ? aliases : [name] });
const soft = (name: string, ...aliases: string[]): Skill => ({ name, aliases: aliases.length ? aliases : [name], soft: true });

/** Skills and tools recognised in job descriptions and resumes. */
export const SKILLS: Skill[] = [
  // languages
  s("JavaScript", "javascript", "js", "es6", "ecmascript"), s("TypeScript", "typescript"), s("Python"), s("Java", "java"), s("C++", "c++", "cpp"), s("C#", "c#", "csharp"),
  s("Go", "golang", "=Go"), s("Rust", "=Rust"), s("Kotlin"), s("Swift", "=Swift"), s("Dart", "=Dart"), s("PHP"), s("Ruby", "=Ruby"), s("Scala", "=Scala"), s("R", "=R programming", "=R language", "=RStudio"),
  s("Bash", "bash", "shell scripting", "shell script"), s("SQL", "sql"), s("PL/SQL", "pl/sql", "plsql"), s("MATLAB"), s("Solidity"),
  // frontend
  s("React", "=React", "reactjs", "react.js"), s("Next.js", "next.js", "nextjs"), s("Angular", "=Angular", "angularjs"), s("Vue.js", "vue.js", "vuejs", "=Vue"), s("Svelte"), s("HTML", "html", "html5"),
  s("CSS", "css", "css3"), s("Sass", "sass", "scss"), s("Tailwind CSS", "tailwind", "tailwindcss"), s("Bootstrap", "=Bootstrap"), s("jQuery"), s("Redux"), s("Webpack"), s("Vite", "=Vite"), s("Figma"),
  s("Responsive Design", "responsive design", "responsive web"),
  // backend
  s("Node.js", "node.js", "nodejs", "node js", "=Node"), s("Express.js", "express.js", "expressjs", "=Express"), s("Django"), s("Flask", "=Flask"), s("FastAPI"), s("Spring Boot", "spring boot", "springboot"),
  s("Spring", "=Spring"), s(".NET", ".net", "dotnet", "asp.net"), s("Laravel"), s("Ruby on Rails", "ruby on rails", "=Rails"), s("GraphQL"), s("REST APIs", "rest api", "rest apis", "restful", "=REST"),
  s("Microservices", "microservice", "microservices"), s("gRPC"), s("WebSockets", "websocket", "websockets"),
  // data
  s("MySQL"), s("PostgreSQL", "postgresql", "postgres"), s("MongoDB", "mongodb", "mongo"), s("Redis"), s("Oracle", "=Oracle"), s("SQLite"), s("NoSQL"), s("Firebase"), s("Elasticsearch"),
  s("DynamoDB"), s("Snowflake", "=Snowflake"), s("BigQuery"), s("Kafka"), s("Apache Spark", "apache spark", "pyspark", "=Spark"), s("Hadoop"), s("Airflow"), s("ETL"), s("Data Warehousing", "data warehouse", "data warehousing"),
  s("Power BI", "power bi", "powerbi"), s("Tableau"), s("Excel", "=Excel", "ms excel", "microsoft excel", "advanced excel"), s("Pandas", "pandas"), s("NumPy", "numpy"), s("Matplotlib"),
  s("Scikit-learn", "scikit-learn", "sklearn", "scikit learn"), s("TensorFlow"), s("PyTorch"), s("Keras"), s("OpenCV"), s("NLP", "nlp", "natural language processing"),
  s("Machine Learning", "machine learning", "=ML"), s("Deep Learning", "deep learning"), s("Computer Vision", "computer vision"), s("Data Analysis", "data analysis", "data analytics", "data analyst"),
  s("Data Visualization", "data visualization", "data visualisation"), s("Statistics", "statistics", "statistical analysis"), s("Generative AI", "generative ai", "genai", "gen ai"),
  s("LLMs", "llm", "llms", "large language model", "large language models"), s("Artificial Intelligence", "artificial intelligence", "=AI"), s("Data Structures", "data structures", "=DSA"), s("Algorithms", "algorithms"),
  // cloud & devops
  s("AWS", "aws", "amazon web services"), s("Azure", "azure"), s("Google Cloud", "gcp", "google cloud"), s("Docker"), s("Kubernetes", "kubernetes", "k8s"), s("Terraform"), s("Jenkins"),
  s("CI/CD", "ci/cd", "ci cd", "continuous integration", "continuous deployment"), s("Git", "git"), s("GitHub"), s("GitLab"), s("Linux"), s("Ansible"), s("Nginx"), s("DevOps"), s("Serverless"),
  // mobile
  s("Android", "=Android"), s("iOS", "=iOS"), s("Flutter"), s("React Native", "react native"),
  // testing & process
  s("Jest", "=Jest"), s("Selenium"), s("Cypress", "=Cypress"), s("Playwright"), s("JUnit"), s("Unit Testing", "unit testing", "unit tests"), s("Test Automation", "test automation", "automation testing"),
  s("Manual Testing", "manual testing"), s("Postman"), s("Agile", "=Agile", "agile methodology"), s("Scrum", "scrum"), s("Jira"), s("SDLC"), s("OOP", "oop", "oops", "object-oriented", "object oriented"),
  s("System Design", "system design"), s("Design Patterns", "design patterns"), s("Operating Systems", "operating systems", "=OS"), s("DBMS", "dbms", "database management"), s("Computer Networks", "computer networks", "networking"),
  // core engineering
  s("AutoCAD"), s("SolidWorks"), s("ANSYS"), s("CATIA"), s("PLC", "=PLC"), s("Embedded Systems", "embedded systems", "embedded c"), s("IoT", "iot", "internet of things"), s("Arduino"),
  s("Raspberry Pi", "raspberry pi"), s("VLSI"), s("Verilog"), s("TCP/IP", "tcp/ip"), s("Cybersecurity", "cybersecurity", "cyber security", "information security"), s("Blockchain"),
  // business
  s("SEO", "=SEO", "search engine optimization"), s("Digital Marketing", "digital marketing"), s("Google Analytics", "google analytics"), s("Content Writing", "content writing"),
  s("Social Media Marketing", "social media marketing", "social media"), s("CRM", "=CRM"), s("Salesforce"), s("SAP", "=SAP"), s("Tally", "=Tally"), s("Accounting", "accounting"),
  s("Financial Analysis", "financial analysis"), s("Financial Modeling", "financial modeling", "financial modelling"), s("Business Analysis", "business analysis", "business analyst"),
  s("Project Management", "project management"), s("Product Management", "product management"), s("Market Research", "market research"), s("Sales", "sales"), s("Negotiation", "negotiation"),
  s("Customer Service", "customer service", "customer support"), s("Recruitment", "recruitment", "talent acquisition"), s("Photoshop", "photoshop"), s("Illustrator", "=Illustrator"),
  s("UI/UX", "ui/ux", "ux design", "ui design", "user experience", "user interface design"), s("Canva", "=Canva"), s("MS Office", "ms office", "microsoft office"), s("PowerPoint"),
  // soft skills
  soft("Communication", "communication", "communicate", "communicating"), soft("Teamwork", "teamwork", "team work", "collaboration", "collaborate", "collaborative", "cross-functional"),
  soft("Leadership", "leadership", "=Led", "=led"), soft("Problem Solving", "problem solving", "problem-solving", "solve problems"), soft("Time Management", "time management"),
  soft("Critical Thinking", "critical thinking"), soft("Adaptability", "adaptability", "adaptable", "adapt"), soft("Attention to Detail", "attention to detail", "detail-oriented", "detail oriented"),
  soft("Analytical Skills", "analytical", "analytics"), soft("Creativity", "creativity", "creative"), soft("Presentation Skills", "presentation", "presentations", "presenting"),
  soft("Interpersonal Skills", "interpersonal"), soft("Ownership", "ownership"), soft("Decision Making", "decision making", "decision-making"), soft("Mentoring", "mentoring", "mentored", "mentor"),
  soft("Stakeholder Management", "stakeholder", "stakeholders"), soft("Customer Focus", "customer focus", "customer-focused", "customer-centric"),
];

/** Upper-case words in job descriptions that are not skills. */
export const ACRONYM_STOPLIST = new Set([
  "I", "A", "AN", "WE", "US", "OUR", "THE", "AND", "OR", "TO", "IN", "IT", "ON", "AT", "BY", "OF", "FOR", "IS", "BE", "AS", "YOU", "YOUR", "ALL", "ANY", "NEW", "JOB", "ROLE", "NOTE", "HR", "CEO", "CTO", "CFO",
  "CTC", "LPA", "INR", "USD", "PM", "AM", "IST", "NA", "FAQ", "JD", "ETC", "OK", "UK", "USA", "EU", "APAC", "BE", "BTECH", "ME", "MTECH", "MCA", "BCA", "MBA", "BBA", "BSC", "MSC", "BCOM", "PHD", "CGPA", "GPA",
  "WFH", "WFO", "EOD", "ASAP", "FTE", "PPO", "KPI", "KPIS", "YOE", "TBD", "MUST", "NOT", "NO", "YES", "PER", "VIA", "PVT", "LTD", "INC", "LLP", "LLC", "CO", "DOB", "ID", "URL", "PDF", "DOCX", "CV",
]);

/** Places recognised as a location line on the resume. */
export const PLACES = [
  "india", "remote", "bengaluru", "bangalore", "chennai", "mumbai", "delhi", "new delhi", "hyderabad", "pune", "kolkata", "ahmedabad", "noida", "gurugram", "gurgaon", "coimbatore", "madurai", "trichy",
  "tiruchirappalli", "salem", "vellore", "kochi", "cochin", "trivandrum", "thiruvananthapuram", "mysuru", "mysore", "mangaluru", "mangalore", "jaipur", "lucknow", "chandigarh", "indore", "bhopal", "nagpur",
  "surat", "vadodara", "visakhapatnam", "vizag", "vijayawada", "bhubaneswar", "patna", "ranchi", "guwahati", "dehradun", "nashik", "aurangabad", "thane", "navi mumbai", "goa", "puducherry", "pondicherry",
  "tamil nadu", "karnataka", "kerala", "maharashtra", "telangana", "andhra pradesh", "gujarat", "rajasthan", "uttar pradesh", "west bengal", "odisha", "punjab", "haryana", "madhya pradesh", "bihar",
  "singapore", "dubai", "london", "new york", "san francisco", "toronto", "sydney", "berlin", "usa", "united states", "uk", "united kingdom", "canada", "australia", "germany", "uae",
];
