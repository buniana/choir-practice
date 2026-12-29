// A stand-in for Supabase to click through sharing without an account:
//   node tests/fake-supabase.js 5400
// The database and every rule in it are the real migrations. Only sign-in is
// pretended: any email works, the code is always 123456.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
const pg = new PGlite();
await pg.exec(`create role anon; create role authenticated; create schema auth; create schema storage;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);
 create table storage.objects(bucket_id text,name text);
 grant usage on schema auth,storage,public to anon,authenticated;
 alter default privileges in schema public grant all on tables to anon,authenticated;
 alter default privileges in schema public grant execute on functions to anon,authenticated;`);
for (const name of ["001_choir", "002_sharing", "003_versions", "004_link_passcodes", "005_binders", "006_delete_account", "007_own_scores", "008_feedback"])
  await pg.exec(readFileSync(new URL(`../supabase/migrations/${name}.sql`, import.meta.url), "utf8"));
const users = new Map();
const part = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
async function session(email) {
  if (!users.has(email)) {
    const id = crypto.randomUUID();
    users.set(email, id);
    await pg.exec("reset role");
    await pg.query("insert into auth.users values($1,$2,now())", [id, email]);
    // This one runs the site and can read the feedback.
    if (email === "owner@example.org") await pg.query("insert into choir_internal.site_owner values($1)", [id]);
  }
  const id = users.get(email),
    exp = Math.floor(Date.now() / 1000) + 3600;
  return {
    access_token: `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: id, email, exp, role: "authenticated" })}.x`,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: exp,
    refresh_token: "r",
    user: { id, email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
  };
}
let lastEmail = "";
let queue = Promise.resolve();
const answer = async (req, body) => {
  const url = new URL(req.url, "http://x"),
    path = url.pathname;
  if (path === "/auth/v1/settings") return [200, { external: { google: !!process.env.GOOGLE, email: true } }];
  if (path === "/auth/v1/otp") {
    lastEmail = body.email;
    return [200, {}];
  }
  if (path === "/auth/v1/token") return [200, await session(lastEmail)];
  if (path === "/auth/v1/verify")
    return body.token === "123456" ? [200, await session(body.email)] : [403, { code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" }];
  if (path === "/auth/v1/logout") return [204, null];
  const name = path.match(/^\/rest\/v1\/rpc\/(\w+)$/)?.[1];
  if (!name) return [404, { message: "not found" }];
  let uid = "";
  try {
    uid = JSON.parse(Buffer.from(req.headers.authorization.split(".")[1], "base64url")).sub || "";
  } catch {}
  await pg.exec(`reset role; set test.uid='${uid.replace(/[^\w-]/g, "")}'; set role ${uid ? "authenticated" : "anon"}`);
  const keys = Object.keys(body || {}).filter((k) => /^\w+$/.test(k));
  try {
    const { rows } = await pg.query(
      `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join()}) r`,
      keys.map((k) => body[k]),
    );
    if (name === "delete_choir_account") for (const [email, id] of users) if (id === uid) users.delete(email);
    return [200, rows[0].r === "" ? null : rows[0].r];
  } catch (error) {
    console.log(name, error.message);
    return [400, { message: error.message, code: error.code }];
  }
};
createServer((req, res) => {
  let text = "";
  req.on("data", (d) => (text += d));
  req.on("end", () => {
    queue = queue.then(async () => {
      let status = 200,
        out = null;
      if (req.method !== "OPTIONS") [status, out] = await answer(req, text ? JSON.parse(text) : {});
      res.writeHead(status, {
        "access-control-allow-origin": "*",
        "access-control-allow-headers": "*",
        "access-control-allow-methods": "*",
        "content-type": "application/json",
      });
      res.end(status === 204 ? undefined : JSON.stringify(out));
    });
  });
}).listen(Number(process.argv[2] || 5400), () => console.log("ready"));
