import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const db = new PGlite();
await db.exec(`create role anon;create role authenticated; create schema auth;create table auth.users(id uuid,email text,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz);
create function auth.uid() returns uuid language sql as $$ select current_setting('app.uid')::uuid $$;`);
await db.exec(
  readFileSync("supabase/migrations/202612140001_forestshield.sql", "utf8")
    .replace(
      "REPLACE_WITH_SHA256",
      createHash("sha256").update("local-test").digest("hex"),
    )
    .replace("REPLACE_WITH_ADMIN_EMAIL", "admin@example.org"),
);
const ids = {};
for (const name of ["admin", "reporter", "officer", "another"]) {
  ids[name] = crypto.randomUUID();
  await db.query("insert into auth.users values ($1,$2,now(),null,null)", [
    ids[name],
    name + "@example.org",
  ]);
}
await db.exec("set role authenticated");
const fixture = createServer(async (req, res) => {
  try {
    const user = req.headers.authorization.slice(7);
    let raw = "";
    for await (const c of req) raw += c;
    const { act, payload, server_key } = JSON.parse(raw);
    await db.query("select set_config('app.uid',$1,false)", [ids[user]]);
    const r = await db.query("select public.forestshield_api($1,$2,$3) as r", [
      server_key,
      act,
      payload,
    ]);
    res.end(JSON.stringify(r.rows[0].r));
  } catch (e) {
    console.log(e.message);
    res.writeHead(400);
    res.end(JSON.stringify({ message: e.message }));
  }
}).listen(3581, "127.0.0.1");
async function run(user, action, args = [], i = {}, status = 200) {
  const r = await fetch("http://127.0.0.1:3580/api/forest", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + user,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action, id: i.id, version: i.version, args }),
  });
  const j = await r.json();
  if (r.status !== status) console.log(user, action, j);
  assert.equal(r.status, status);
  return j;
}
const app = spawn(process.execPath, [".output/server/index.mjs"], {
  env: {
    PATH: process.env.PATH,
    HOST: "127.0.0.1",
    PORT: "3580",
    NUXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:3581",
    NUXT_PUBLIC_SUPABASE_KEY: "test",
    NUXT_FOREST_KEY: "local-test",
  },
  stdio: "inherit",
});
try {
  await new Promise((resolve) => setTimeout(resolve, 1200));
  const a = await run("admin", "load");
  assert.ok(a.user.admin);
  await run("admin", "provision", [
    "Field",
    "FIELD_PERSONNEL",
    "officer@example.org",
  ]);
  const officer = (await run("officer", "load")).user;
  assert.equal(officer.role, "FIELD_PERSONNEL");
  const f = {
    title: "Creek",
    category: "WASTE_DUMPING",
    description: "Bags",
    answer: "Plastic",
    confirmed: true,
    latitude: 8.95,
    longitude: 125.54,
    municipality: "Butuan City",
    barangay: "Creek",
  };
  let i = (
    await run("reporter", "submit", [
      f,
      [{ name: "sample", url: "data:image/jpeg;base64,/9j/AA==" }],
    ])
  ).incidents[0];
  assert.equal((await run("another", "load")).incidents.length, 0);
  assert.ok((await run("reporter", "image", [i.photos[0].id], i)).url);
  await run("admin", "analyze", [], i, 503);
  const old = i;
  i = (await run("admin", "transition", ["ACCEPTED", "checked"], i))
    .incidents[0];
  await run("admin", "transition", ["ACCEPTED", "checked"], old, 409);
  i = (
    await run(
      "admin",
      "assign",
      [officer.id, "Inspect", "2026-10-01", "2026-10-02"],
      i,
    )
  ).incidents[0];
  for (const step of ["ACKNOWLEDGED", "ONGOING"])
    i = (await run("officer", "taskChange", [step], i)).incidents[0];
  assert.equal(i.status, "IN_PROGRESS");
  assert.equal(
    (await run("reporter", "load")).incidents[0].instructions,
    undefined,
  );
  console.log("PASS");
} finally {
  app.kill();
  fixture.close();
  await db.close();
}
