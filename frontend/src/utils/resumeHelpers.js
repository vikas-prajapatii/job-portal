export function computeCompletionScore(resume) {
  if (!resume) return 0
  if (resume.uploadedFileUrl || resume.uploadedFileName) return 100
  let score = 0
  const pi = resume.personalInfo ?? {}
  if (pi.firstName || pi.lastName) score += 10
  if (pi.email) score += 5
  if (pi.headline) score += 5
  if (resume.summary?.trim()) score += 15
  if (resume.workExperiences?.length > 0) score += 20
  if (resume.educations?.length > 0) score += 15
  if ((resume.skills?.length ?? 0) >= 2) score += 15
  if (resume.projects?.length > 0) score += 10
  if (resume.certifications?.length > 0) score += 5
  return Math.min(score, 100)
}

export const RESUME_STARTERS = [
  {
    id: "PROFILE",
    label: "Pre-fill Contact Info",
    badge: "Fast Start",
    desc: "Blank structure with your account name & email ready",
  },
  {
    id: "BACKEND_ENGINEER",
    label: "Backend / Java Starter",
    badge: "Role Preset",
    desc: "Includes Java/Spring Boot summary, experience, education & skills",
    headline: "Senior Backend Software Engineer",
    summary:
      "Backend engineer with experience designing fault-tolerant microservices, event-driven APIs, and high-throughput PostgreSQL & Redis architectures. Proven track record reducing p95 latency and scaling cloud-native deployments.",
    experiences: [
      {
        companyName: "QuantumForge Systems",
        jobTitle: "Backend Software Engineer",
        employmentType: "FULL_TIME",
        location: "Bengaluru, India",
        startDate: "2023-06-01",
        endDate: null,
        isCurrentJob: true,
        description:
          "• Architected Spring Boot microservices handling 50K+ RPM with Redis caching and PostgreSQL read replicas.\n• Automated CI/CD pipelines via Docker & GitHub Actions, cutting deployment rollouts by 45%.",
        technologies: ["Java", "Spring Boot", "PostgreSQL", "Redis", "Docker"],
      },
    ],
    educations: [
      {
        institutionName: "National Institute of Technology",
        degree: "B.Tech",
        fieldOfStudy: "Computer Science & Engineering",
        grade: "8.7 / 10",
        startDate: "2019-08-01",
        endDate: "2023-05-01",
        isCurrentlyStudying: false,
        description: "Relevant coursework: Distributed Systems, DBMS, Operating Systems, Algorithms.",
      },
    ],
    skills: [
      { skillName: "Java", proficiencyLevel: "EXPERT", yearsOfExperience: 3 },
      { skillName: "Spring Boot", proficiencyLevel: "ADVANCED", yearsOfExperience: 3 },
      { skillName: "PostgreSQL", proficiencyLevel: "ADVANCED", yearsOfExperience: 3 },
      { skillName: "Docker", proficiencyLevel: "INTERMEDIATE", yearsOfExperience: 2 },
      { skillName: "Redis", proficiencyLevel: "INTERMEDIATE", yearsOfExperience: 2 },
    ],
    projects: [
      {
        title: "Distributed Job Portal Microservices",
        description:
          "Multi-service recruitment platform featuring Spring Cloud Gateway, Eureka discovery, JWT auth, and AI skill-gap analysis.",
        technologies: ["Java", "Spring Cloud", "React", "PostgreSQL"],
        isOngoing: false,
      },
    ],
  },
  {
    id: "FULLSTACK_REACT",
    label: "Full Stack / React Starter",
    badge: "Role Preset",
    desc: "Includes React, TypeScript, Node.js sections ready to customize",
    headline: "Full Stack Software Engineer",
    summary:
      "Product-focused Full Stack Engineer specializing in accessible React & TypeScript interfaces paired with scalable Node.js and relational/NoSQL APIs. Passionate about crisp UI craftsmanship and end-to-end delivery.",
    experiences: [
      {
        companyName: "NexaScale Labs",
        jobTitle: "Full Stack Developer",
        employmentType: "FULL_TIME",
        location: "Remote",
        startDate: "2023-07-01",
        endDate: null,
        isCurrentJob: true,
        description:
          "• Built interactive React + TypeScript dashboards improving workflow completion speed by 35%.\n• Designed REST & GraphQL APIs in Node.js and PostgreSQL with automated integration tests.",
        technologies: ["React", "TypeScript", "Node.js", "Tailwind CSS", "PostgreSQL"],
      },
    ],
    educations: [
      {
        institutionName: "State Engineering University",
        degree: "B.E.",
        fieldOfStudy: "Information Technology",
        grade: "8.5 / 10",
        startDate: "2019-08-01",
        endDate: "2023-05-01",
        isCurrentlyStudying: false,
        description: "Focused on Web Engineering, Software Architecture, and Human-Computer Interaction.",
      },
    ],
    skills: [
      { skillName: "React", proficiencyLevel: "EXPERT", yearsOfExperience: 3 },
      { skillName: "TypeScript", proficiencyLevel: "ADVANCED", yearsOfExperience: 2 },
      { skillName: "Node.js", proficiencyLevel: "ADVANCED", yearsOfExperience: 2 },
      { skillName: "Tailwind CSS", proficiencyLevel: "ADVANCED", yearsOfExperience: 3 },
      { skillName: "MongoDB", proficiencyLevel: "INTERMEDIATE", yearsOfExperience: 2 },
    ],
    projects: [
      {
        title: "Real-Time SaaS Collaboration Workspace",
        description:
          "Built a live split-screen editor and Kanban workflow app using React 18, Redux Toolkit, and WebSockets.",
        technologies: ["React", "Redux Toolkit", "Node.js", "PostgreSQL"],
        isOngoing: false,
      },
    ],
  },
  {
    id: "BLANK",
    label: "Empty Blank Canvas",
    badge: "Minimal",
    desc: "Start completely from scratch with zero pre-filled content",
  },
]
