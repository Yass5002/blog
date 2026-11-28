import fs from "fs";
import path from "path";
import { loadEnvFile } from "./load-env.mjs";

// 1. Load .env.local
const env = loadEnvFile(".env.local");

const projectId = env.NEXT_PUBLIC_SANITY_PROJECT_ID;
const dataset = env.NEXT_PUBLIC_SANITY_DATASET || "production";
const apiVersion = env.NEXT_PUBLIC_SANITY_API_VERSION || "2023-03-25";
const token = env.SANITY_API_WRITE_TOKEN;

if (!projectId || !token) {
  console.error("Missing NEXT_PUBLIC_SANITY_PROJECT_ID or SANITY_API_WRITE_TOKEN in .env.local");
  process.exit(1);
}

const authHeader = { Authorization: `Bearer ${token}` };

async function query(groq) {
  const url = `https://${projectId}.api.sanity.io/v${apiVersion}/data/query/${dataset}?query=${encodeURIComponent(groq)}`;
  const res = await fetch(url, { headers: authHeader });
  if (!res.ok) throw new Error(`Query failed: ${await res.text()}`);
  const json = await res.json();
  return json.result;
}

async function mutate(mutations) {
  const url = `https://${projectId}.api.sanity.io/v${apiVersion}/data/mutate/${dataset}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { ...authHeader, "Content-Type": "application/json" },
    body: JSON.stringify({ mutations }),
  });
  if (!res.ok) throw new Error(`Mutate failed: ${await res.text()}`);
  return await res.json();
}

async function uploadImage(localPath, filename) {
  const buffer = fs.readFileSync(localPath);
  const uploadUrl = `https://${projectId}.api.sanity.io/v${apiVersion}/assets/images/${dataset}?filename=${encodeURIComponent(filename)}`;
  const res = await fetch(uploadUrl, {
    method: "POST",
    headers: { ...authHeader, "Content-Type": "image/jpeg" },
    body: buffer,
  });
  if (!res.ok) throw new Error(`Upload failed: ${await res.text()}`);
  const json = await res.json();
  return json.document._id;
}

async function main() {
  console.log(`Syncing Sanity project ${projectId} (dataset: ${dataset})...`);

  // 1. Author Sync
  console.log("Checking author document...");
  const existingAuthor = await query('*[_type == "author" && slug.current == "yassine-el-ouazzani"][0]');

  let imageAssetId = existingAuthor?.image?.asset?._ref;
  if (!imageAssetId) {
    const profileImgPath = path.join(process.cwd(), "public/img/profile.jpg");
    if (fs.existsSync(profileImgPath)) {
      console.log("Uploading profile photo to Sanity asset library...");
      imageAssetId = await uploadImage(profileImgPath, "profile.jpg");
      console.log("Uploaded asset ID:", imageAssetId);
    }
  }

  const bioBlocks = [
    "I am a software engineer building native Android and full-stack web applications. My focus is writing clean, reliable code that holds up in production.",
    "On mobile, I work primarily with Kotlin for native Android and Flutter for cross-platform apps. I focus on lifecycle management, offline caching, memory efficiency, and smooth UI performance.",
    "On the backend and web, I work with TypeScript, Next.js, Node.js, and Python. I build REST and GraphQL APIs, handle database design, and spend time looking into how tools work under the hood through reverse engineering.",
    "This blog is where I share technical deep dives, architecture notes, and solutions to real problems I run into while building software."
  ].map((p, idx) => ({
    _key: `bio-block-${idx}`,
    _type: "block",
    style: "normal",
    markDefs: [],
    children: [
      {
        _key: `span-${idx}`,
        _type: "span",
        marks: [],
        text: p,
      },
    ],
  }));

  const authorDoc = {
    _id: existingAuthor?._id || "author-yassine-el-ouazzani",
    _type: "author",
    name: "Yassine El Ouazzani",
    slug: { _type: "slug", current: "yassine-el-ouazzani" },
    focus: "Full-Stack & Mobile Engineer",
    location: "Morocco",
    connect: [
      { _key: "github", label: "GitHub", url: "https://github.com/Yass5002" },
      { _key: "portfolio", label: "Portfolio", url: "https://yssn.tech" },
      { _key: "linkedin", label: "LinkedIn", url: "https://www.linkedin.com/in/yassine-elouazzani" },
      { _key: "email", label: "Email", url: "mailto:yassacerman@gmail.com" },
    ],
    bio: bioBlocks,
    ...(imageAssetId
      ? {
          image: {
            _type: "image",
            asset: { _type: "reference", _ref: imageAssetId },
          },
        }
      : {}),
  };

  // 2. Settings Sync
  console.log("Checking settings document...");
  const existingSettings = await query('*[_type == "settings"][0]');

  const settingsFields = {
    title: "Yassine El Ouazzani",
    copyright: "Yassine El Ouazzani",
    url: "https://blog.yssn.tech",
    description:
      "Software engineer specializing in mobile application development with Kotlin and Flutter, alongside full-stack web systems built with Python, Node.js, and TypeScript.",
    email: "yassacerman@gmail.com"
    // homepageLayout is intentionally not set here: it is chosen in Studio
    // (currently "minimal") and must not be overwritten by this script.
  };

  const settingsMutation = existingSettings?._id
    ? {
        patch: {
          id: existingSettings._id,
          set: settingsFields
        }
      }
    : {
        createOrReplace: {
          _id: "settings",
          _type: "settings",
          ...settingsFields
        }
      };

  const mutations = [
    { createOrReplace: authorDoc },
    settingsMutation
  ];

  console.log("Applying mutations to Sanity dataset...");
  await mutate(mutations);
  console.log("Successfully synced author and settings to Sanity!");
}

main().catch(err => {
  console.error("Sync error:", err);
  process.exit(1);
});
