import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
test("私有乐谱只允许上传者和已验证的指定邮箱访问，撤销后禁止再次读取", async () => {
  const pg = new PGlite();
  try {
    await pg.exec(`
 create role anon; create role authenticated;
 create schema auth;create schema storage;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid')::uuid $$;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);
 create table storage.objects(bucket_id text,name text);
 alter table storage.objects enable row level security;
 grant usage on schema auth,storage to authenticated;
 grant select,delete,insert on storage.objects to authenticated;
 `);
    await pg.exec(readFileSync("supabase/migrations/001_choir.sql", "utf8"));
    const ids = Array.from({ length: 4 }, () => crypto.randomUUID());
    for (const [i, id] of ids.entries())
      await pg.query("insert into auth.users values($1,$2,$3)", [
        id,
        "s" + i + "@example.org",
        i === 3 ? null : new Date(),
      ]);
    const act = (i) =>
      pg.exec("set role authenticated; set test.uid='" + ids[i] + "'");
    const count = async (table) =>
      (await pg.query("select * from " + table)).rows.length;
    await act(0);
    const id = (
      await pg.query(
        "insert into choir_scores(filename) values('sample.mscz') returning id",
      )
    ).rows[0].id;
    const put = () =>
      pg.query("insert into storage.objects values('choir-scores',$1)", [id]);
    await put();
    await pg.query(
      "insert into choir_access values ($1,'s1@example.org'),($1,'s3@example.org')",
      [id],
    );
    assert.equal(await count("storage.objects"), 1);
    await act(1);
    assert.equal(await count("storage.objects"), 1);
    assert.equal(await count("choir_access"), 0);
    await assert.rejects(put(), /row-level security/);
    await assert.rejects(
      pg.query("insert into choir_access values ($1,'s2@example.org')", [id]),
      /row-level security/,
    );
    await pg.query("delete from storage.objects");
    assert.equal(await count("storage.objects"), 1);
    for (const i of [2, 3]) {
      await act(i);
      assert.equal(await count("choir_scores"), 0);
      assert.equal(await count("storage.objects"), 0);
    }
    await act(0);
    await pg.query("delete from choir_access");
    await act(1);
    assert.equal(await count("storage.objects"), 0);
  } finally {
    await pg.close();
  }
});
