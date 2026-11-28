export interface ConnectLink {
  label: string;
  url: string;
  type?: "github" | "portfolio" | "email" | "linkedin" | "other";
}

export interface DeveloperProfile {
  name: string;
  role?: string;
  location?: string;
  avatar: string;
  connect: ConnectLink[];
  story: string[];
}

export const defaultProfile: DeveloperProfile = {
  name: "Yassine El Ouazzani",
  role: "Full-Stack & Mobile Engineer",
  location: "Morocco",
  avatar: "/img/profile.jpg",
  connect: [
    {
      label: "GitHub",
      url: "https://github.com/Yass5002",
      type: "github"
    },
    {
      label: "Portfolio",
      url: "https://yssn.tech",
      type: "portfolio"
    },
    {
      label: "LinkedIn",
      url: "https://www.linkedin.com/in/yassine-elouazzani",
      type: "linkedin"
    },
    {
      label: "Email",
      url: "mailto:yassacerman@gmail.com",
      type: "email"
    }
  ],
  story: [
    "I am a software engineer building native Android and full-stack web applications. My focus is writing clean, reliable code that holds up in production.",
    "On mobile, I work primarily with Kotlin for native Android and Flutter for cross-platform apps. I focus on lifecycle management, offline caching, memory efficiency, and smooth UI performance.",
    "On the backend and web, I work with TypeScript, Next.js, Node.js, and Python. I build REST and GraphQL APIs, handle database design, and spend time looking into how tools work under the hood through reverse engineering.",
    "This blog is where I share technical deep dives, architecture notes, and solutions to real problems I run into while building software."
  ]
};
