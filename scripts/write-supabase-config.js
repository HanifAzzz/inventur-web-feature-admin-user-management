const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const envPath = path.join(root, ".env");
const exampleEnvPath = path.join(root, ".env.example");
const outputPath = path.join(root, "assets", "js", "supabase-config.js");

function readLocalEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;

  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;

    const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match) return;

    const key = match[1];
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }

    if (!process.env[key]) process.env[key] = value;
  });
}

readLocalEnvFile(envPath);
readLocalEnvFile(exampleEnvPath);

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey =
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const defaultAppUrl = "https://pos-inventur.vercel.app";
const rawAppUrl =
  process.env.APP_URL ||
  process.env.SITE_URL ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.VERCEL_PROJECT_PRODUCTION_URL ||
  defaultAppUrl;

if (!url || !anonKey) {
  console.error("Missing Supabase env. Set SUPABASE_URL and SUPABASE_ANON_KEY.");
  process.exit(1);
}

if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) {
  console.error("SUPABASE_URL must look like https://your-project-ref.supabase.co");
  process.exit(1);
}

function normalizeAppUrl(value) {
  const withProtocol = /^https?:\/\//i.test(value) ? value : "https://" + value;
  return new URL(withProtocol).origin;
}

let appUrl;
try {
  appUrl = normalizeAppUrl(rawAppUrl);
} catch (error) {
  console.error("APP_URL must be a valid URL, for example https://pos-inventur.vercel.app");
  process.exit(1);
}

const contents = `(function () {
  "use strict";

  window.InventurSupabaseConfig = {
    url: ${JSON.stringify(url)},
    anonKey: ${JSON.stringify(anonKey)},
    siteUrl: ${JSON.stringify(appUrl)},
  };
})();
`;

fs.writeFileSync(outputPath, contents);
console.log("Wrote assets/js/supabase-config.js");
