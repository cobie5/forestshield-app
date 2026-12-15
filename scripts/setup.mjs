import { randomBytes, createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const [url, pub, email] = process.argv.slice(2);
if (
  !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url || "") ||
  !pub?.startsWith("sb_publishable_") ||
  !/^[-.\w+]+@[-.\w]+\.\w+$/.test(email || "")
)
  throw Error(
    "Use npm run setup -- https://PROJECT.supabase.co sb_publishable_... admin@example.org",
  );
if (existsSync(".env") || existsSync("install.sql"))
  throw Error(
    "Existing setup found. Preserve your existing key and configuration.",
  );
const key = randomBytes(32).toString("hex");
const hash = createHash("sha256").update(key).digest("hex");
const sql = readFileSync(
  "supabase/migrations/202612140001_forestshield.sql",
  "utf8",
)
  .replace("REPLACE_WITH_SHA256", hash)
  .replace("REPLACE_WITH_ADMIN_EMAIL", email);
writeFileSync(
  ".env",
  "NUXT_PUBLIC_SUPABASE_URL=" +
    url +
    "\nNUXT_PUBLIC_SUPABASE_KEY=" +
    pub +
    "\nNUXT_FOREST_KEY=" +
    key +
    "\n",
  { mode: 0o600, flag: "wx" },
);
const profileSql = [
  "supabase/migrations/202612150001_profile_name.sql",
  "supabase/migrations/202612150002_profile_picture.sql",
]
  .map((path) => readFileSync(path, "utf8"))
  .join("\n");
writeFileSync("install.sql", sql + "\n" + profileSql, { flag: "wx" });
console.log(
  "Run install.sql once in the Supabase SQL editor. Keep .env private.",
);
