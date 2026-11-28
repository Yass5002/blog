import fs from "fs";

/**
 * Loads key=value pairs from .env.local (handling comments, CRLF, and quoted values).
 */
export function loadEnvFile(filePath = ".env.local") {
  if (!fs.existsSync(filePath)) return {};
  const raw = fs.readFileSync(filePath, "utf8");
  const env = {};

  for (const rawLine of raw.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;

    const key = trimmed.slice(0, eqIdx).trim();
    if (!/^[\w.-]+$/.test(key)) continue;

    let val = trimmed.slice(eqIdx + 1).trim();
    const quoteMatch = val.match(/^(["'])([\s\S]*?)\1(?:\s*#.*)?$/);
    if (quoteMatch) {
      val = quoteMatch[2];
    } else {
      // Strip inline comments on unquoted values
      const commentIdx = val.indexOf(" #");
      if (commentIdx !== -1) {
        val = val.slice(0, commentIdx).trim();
      }
    }

    env[key] = val;
  }

  return env;
}
