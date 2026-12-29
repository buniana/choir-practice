import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
// The real migrations on a real Postgres, with only Supabase's own schemas faked.
async function database(last = "008") {
  const pg = new PGlite();
  await pg.exec(`
 create role anon; create role authenticated;
 create schema auth;create schema storage;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);
 create table storage.objects(bucket_id text,name text);
 grant usage on schema auth,storage,public to anon,authenticated;
 -- Supabase opens whatever is created later to both roles.
 alter default privileges in schema public grant all on tables to anon,authenticated;
 alter default privileges in schema public grant execute on functions to anon,authenticated;`);
  for (const name of ["001_choir", "002_sharing", "003_versions", "004_link_passcodes", "005_binders", "006_delete_account", "007_own_scores", "008_feedback"].filter((n) => n.slice(0, 3) <= last))
    await pg.exec(readFileSync(`supabase/migrations/${name}.sql`, "utf8"));
  const users = [crypto.randomUUID(), crypto.randomUUID()];
  for (const id of users) await pg.query("insert into auth.users values($1,$2,now())", [id, id + "@example.org"]);
  const as = (who) =>
    pg.exec(
      who === "admin"
        ? "reset role"
        : who === "singer"
          ? "reset role; set test.uid=''; set role anon"
          : `reset role; set test.uid='${users[who]}'; set role authenticated`,
    );
  const call = async (name, ...args) =>
    (await pg.query(`select public.${name}(${args.map((_, i) => "$" + (i + 1)).join()}) r`, args)).rows[0].r;
  // The clock in here only moves every few milliseconds, and scores are listed in
  // the order they were added, so two must not share a moment.
  const add = async (id, listed = true) => {
    await new Promise((next) => setTimeout(next, 20));
    return call("add_choir_score", id, id, id + ".mscz", 8, 4, btoa(id), listed);
  };
  return { pg, as, call, add, users };
}
test("团员凭链接和密码只能看到分享的乐谱，关闭或删除后立即失效", async () => {
  const { pg, as, call, add } = await database();
  await as(0);
  assert.equal(await call("my_choir_binder"), null);
  await assert.rejects(add("a"), /no binder/);
  await call("save_choir_binder", "冬季音乐会", "2468");
  for (const id of ["a", "b", "c"]) await add(id);
  const whole = await call("share_choir_scores", null),
    some = await call("share_choir_scores", ["b", "a"]);
  assert.equal(await call("share_choir_scores", ["a", "b"]), some);
  assert.equal(await call("share_choir_scores", null), whole);
  await assert.rejects(call("share_choir_scores", ["a", "nope"]), /unknown score/);
  const mine = await call("my_choir_binder"),
    token = (id) => mine.shares.find((s) => s.id === id).token;
  await as("singer");
  const locked = await call("open_choir_share", token(some), null);
  assert.deepEqual(locked, { state: "passcode", whole: false, title: "冬季音乐会", cover: null, first: "a", count: 2 });
  assert.equal((await call("open_choir_share", token(some), "0000")).scores, undefined);
  const open = await call("open_choir_share", token(some), "2468");
  assert.deepEqual(open.scores.map((s) => s.title), ["a", "b"]);
  const all = await call("open_choir_share", token(whole), "2468"),
    c = all.scores[2].id;
  assert.equal((await call("open_choir_score", token(whole), c, "2468")).content, btoa("c"));
  // Not part of the other link, and never without the passcode.
  assert.deepEqual(await call("open_choir_score", token(some), c, "2468"), { state: "missing" });
  assert.deepEqual(await call("open_choir_score", token(whole), c, "1111"), { state: "wrong" });
  assert.deepEqual(await call("open_choir_share", "guess", "2468"), { state: "missing" });
  await as(0);
  await add("d");
  await call("rename_choir_score", "a", "新名字");
  await call("remove_choir_score", "b");
  await as("singer");
  assert.deepEqual((await call("open_choir_share", token(whole), "2468")).scores.map((s) => s.title), ["新名字", "c", "d"]);
  assert.deepEqual((await call("open_choir_share", token(some), "2468")).scores.map((s) => s.title), ["新名字"]);
  await as(0);
  await call("remove_choir_score", "a");
  await call("stop_choir_share", whole);
  await as("singer");
  for (const id of [whole, some]) assert.deepEqual(await call("open_choir_share", token(id), "2468"), { state: "missing" });
  await pg.close();
});
test("数据表谁都不能直接读写，其他用户碰不到别人的谱夹", async () => {
  const { pg, as, call, add } = await database();
  await as(0);
  await call("save_choir_binder", "甲", "2468");
  await add("a");
  const share = await call("share_choir_scores", null);
  for (const who of ["singer", 1, 0]) {
    await as(who);
    for (const table of ["choir_groups", "choir_group_scores", "choir_binders", "choir_binder_scores", "choir_shares", "choir_share_scores"]) {
      await assert.rejects(pg.query("select * from public." + table), /permission denied/);
      await assert.rejects(pg.query("delete from public." + table), /permission denied/);
    }
    await assert.rejects(pg.query("select choir_internal.check_share('x','y')"), /permission denied/);
    await assert.rejects(pg.query("select choir_internal.shared_scores($1)", [share]), /permission denied/);
  }
  await as("singer");
  for (const attempt of [
    ["my_choir_binder"],
    ["save_choir_binder", "x", "1234"],
    ["add_choir_score", "a", "a", "a.mscz", 1, 1, "YQ==", true],
    ["rename_choir_score", "a", "x"],
    ["remove_choir_score", "a"],
    ["list_choir_score", "a", false],
    ["stop_choir_share", share],
    ["create_choir_share", null, "1234"],
    ["set_choir_passcode", share, "1234"],
    ["my_choir_binders"],
    ["save_choir_cover", "01"],
    ["save_choir_group", "b1", "x", "01", ["a"]],
    ["remove_choir_group", "b1"],
    ["share_choir_group", "b1", "1234"],
  ])
    await assert.rejects(call(...attempt), /permission denied/, attempt[0]);
  await as(1);
  assert.equal(await call("my_choir_binder"), null);
  await call("save_choir_binder", "乙", "1357");
  await call("remove_choir_score", "a");
  await call("list_choir_score", "a", false);
  await call("rename_choir_score", "a", "x");
  await call("stop_choir_share", share);
  await assert.rejects(call("share_choir_scores", ["a"]), /unknown score/);
  await assert.rejects(call("set_choir_passcode", share, "9999"), /unknown link/);
  await as(0);
  const mine = await call("my_choir_binder");
  assert.deepEqual(mine.scores, [{ local_id: "a", title: "a", listed: true }]);
  assert.equal(mine.shares.length, 1);
  for (const code of ["123", "12345", "abcd", ""]) await assert.rejects(call("save_choir_binder", "甲", code), /check/);
  await assert.rejects(call("add_choir_score", "z", "z", "z.html", 1, 1, "YQ==", true), /check/);
  await pg.close();
});
test("连续试错会暂停，旧密码重复打开只算一次，过后恢复", async () => {
  const { pg, as, call, add } = await database();
  await as(0);
  await call("save_choir_binder", "甲", "2468");
  await add("a");
  await call("share_choir_scores", null);
  const { token } = (await call("my_choir_binder")).shares[0];
  const state = async (code) => (await call("open_choir_share", token, code)).state;
  await as("singer");
  for (let i = 0; i < 40; i++) assert.equal(await state("9999"), "wrong");
  assert.equal(await state("2468"), "open");
  // A right answer in between does not start the count again.
  for (let i = 0; i < 14; i++) assert.equal(await state(String(1000 + i)), "wrong");
  assert.equal(await state("2468"), "paused");
  assert.equal(await state(null), "paused");
  await as("admin");
  await pg.exec("update public.choir_shares set tried_from=now()-interval '16 minutes'");
  await as("singer");
  assert.equal(await state("2468"), "open");
  for (let i = 0; i < 15; i++) await state(String(3000 + i));
  assert.equal(await state("2468"), "paused");
  // A new passcode is a fresh start; the old one stops working.
  await as(0);
  await call("save_choir_binder", "甲", "1357");
  await as("singer");
  assert.equal(await state("2468"), "wrong");
  assert.equal(await state("1357"), "open");
  await pg.close();
});
test("仅自己可见的乐谱不会出现在整个谱夹里，单独分享它也不会", async () => {
  const { pg, as, call, add } = await database();
  await as(0);
  await call("save_choir_binder", "甲", "2468");
  await add("a");
  await add("b", false);
  await call("share_choir_scores", null);
  await call("share_choir_scores", ["b"]);
  const [whole, one] = (await call("my_choir_binder")).shares.map((s) => s.token);
  const titles = async (token) => (await call("open_choir_share", token, "2468")).scores.map((s) => s.title);
  await as("singer");
  const [{ id: b }] = (await call("open_choir_share", one, "2468")).scores;
  assert.deepEqual(await titles(whole), ["a"]);
  assert.equal((await call("open_choir_score", whole, b, "2468")).state, "missing");
  assert.equal((await call("open_choir_score", one, b, "2468")).state, "open");
  await as(0);
  await call("list_choir_score", "b", true);
  await add("b", false);
  await as("singer");
  assert.deepEqual(await titles(whole), ["a", "b"]);
  await as(0);
  await call("list_choir_score", "a", false);
  await as("singer");
  assert.deepEqual(await titles(whole), ["b"]);
  await pg.close();
});
test("换成新版后链接、名称和可见范围不变，团员看到新文件", async () => {
  const { pg, as, call, add } = await database();
  await as(0);
  await call("save_choir_binder", "冬季音乐会", "2468");
  await add("a");
  await add("b", false);
  await call("rename_choir_score", "a", "归途");
  const one = await call("share_choir_scores", ["a"]),
    whole = await call("share_choir_scores", null);
  const mine = await call("my_choir_binder"),
    token = (id) => mine.shares.find((s) => s.id === id).token;
  await as("singer");
  const before = (await call("open_choir_share", token(one), "2468")).scores[0];
  assert.equal(before.updated, null);
  await as(0);
  const swap = () => call("replace_choir_score", "a", "a2", "归途 新.mscz", 12, 5, btoa("new"));
  await swap();
  await swap(); // The answer got lost and it is sent again.
  await assert.rejects(call("replace_choir_score", "a2", "b", "b.mscz", 1, 1, btoa("x")), /version exists/);
  await assert.rejects(call("replace_choir_score", "gone", "z", "b.mscz", 1, 1, btoa("x")), /unknown score/);
  await as("singer");
  const after = (await call("open_choir_share", token(one), "2468")).scores[0];
  assert.deepEqual([after.id, after.title, after.bars, after.parts], [before.id, "归途", 12, 5]);
  assert.ok(after.updated);
  assert.equal((await call("open_choir_score", token(whole), after.id, "2468")).content, btoa("new"));
  assert.equal((await call("open_choir_share", token(whole), "2468")).count, 1);
  await assert.rejects(swap(), /permission denied/);
  await as(1);
  await call("save_choir_binder", "别人的", "1111");
  await assert.rejects(call("replace_choir_score", "a2", "x", "x.mscz", 1, 1, btoa("x")), /unknown score/);
});
test("每个链接有自己的密码，更改和试错都只影响这一个", async () => {
  const { pg, as, call, add } = await database();
  await as(0);
  await call("save_choir_binder", "甲", "2468");
  for (const id of ["a", "b"]) await add(id);
  const whole = await call("create_choir_share", null, "2468"),
    one = await call("create_choir_share", ["a"], "1357");
  let mine = await call("my_choir_binder");
  const share = (id) => mine.shares.find((s) => s.id === id);
  assert.deepEqual([share(whole).passcode, share(one).passcode, mine.passcode], ["2468", "1357", "1357"]);
  // The same scores again: the link in use keeps its passcode.
  assert.equal(await call("create_choir_share", ["a"], "7777"), one);
  mine = await call("my_choir_binder");
  assert.deepEqual([share(one).passcode, mine.passcode], ["1357", "1357"]);
  for (const code of ["123", "abcd", ""]) {
    await assert.rejects(call("create_choir_share", ["b"], code), /check/);
    await assert.rejects(call("set_choir_passcode", one, code), /check/);
  }
  const state = async (id, code) => (await call("open_choir_share", share(id).token, code)).state;
  await as("singer");
  assert.equal(await state(whole, "2468"), "open");
  assert.equal(await state(whole, "1357"), "wrong");
  assert.equal(await state(one, "2468"), "wrong");
  for (let i = 0; i < 15; i++) await state(one, String(3000 + i));
  assert.equal(await state(one, "1357"), "paused");
  assert.equal(await state(whole, "2468"), "open");
  await as(0);
  mine = await call("set_choir_passcode", one, "8642");
  assert.deepEqual([share(whole).passcode, share(one).passcode, mine.passcode], ["2468", "8642", "8642"]);
  await as("singer");
  assert.equal(await state(one, "1357"), "wrong");
  assert.equal(await state(one, "8642"), "open");
  assert.equal(await state(whole, "2468"), "open");
  await pg.close();
});
test("升级后，已经发出的链接照常打开，升级前的页面也能继续使用", async () => {
  const { pg, as, call, add } = await database("003");
  await as(0);
  await call("save_choir_binder", "甲", "2468");
  for (const id of ["a", "b"]) await add(id);
  await call("share_choir_scores", null);
  await call("share_choir_scores", ["a"]);
  const before = (await call("my_choir_binder")).shares;
  await as("admin");
  await pg.exec(readFileSync("supabase/migrations/004_link_passcodes.sql", "utf8"));
  await as(0);
  const after = await call("my_choir_binder");
  assert.deepEqual(after.shares, before.map((s) => ({ ...s, passcode: "2468" })));
  const states = async (code) => {
    await as("singer");
    const all = [];
    for (const s of before) all.push((await call("open_choir_share", s.token, code)).state);
    await as(0);
    return all;
  };
  assert.deepEqual(await states("2468"), ["open", "open"]);
  // An old page shows one passcode for all, so what it changes has to hold for all.
  await call("save_choir_binder", "甲", "1357");
  assert.deepEqual(await states("1357"), ["open", "open"]);
  const made = await call("share_choir_scores", ["b"]);
  assert.equal((await call("my_choir_binder")).shares.find((s) => s.id === made).passcode, "1357");
  await pg.close();
});
test("每个谱夹有自己的链接、名称、封面和密码，互不影响", async () => {
  const { pg, as, call, add } = await database();
  await as(0);
  await call("save_choir_binder", "冬季", "1111");
  for (const id of ["a", "b", "c"]) await add(id, id !== "c");
  await call("save_choir_group", "b1", "春天", "20", ["b", "c"]);
  const main = await call("create_choir_share", null, "1111"),
    group = await call("share_choir_group", "b1", "2222");
  // Again is the same link, and the first binder does not mistake it for its own.
  assert.equal(await call("share_choir_group", "b1", "9999"), group);
  assert.equal(await call("create_choir_share", null, "9999"), main);
  await assert.rejects(call("share_choir_group", "nope", "1111"), /unknown binder/);
  await assert.rejects(call("save_choir_group", "b1", "春天", "20", ["b", "gone"]), /unknown score/);
  await assert.rejects(call("save_choir_group", "main", "x", "20", []), /check/);
  await assert.rejects(call("save_choir_group", "b2", "x", "../x", []), /check/);
  await call("save_choir_cover", "23");
  let mine = await call("my_choir_binders");
  const token = (id) => mine.shares.find((s) => s.id === id).token;
  assert.deepEqual(mine.binders, [{ local_id: "b1", title: "春天", cover: "20", scores: ["b", "c"] }]);
  assert.deepEqual(mine.shares.map((s) => [s.binder ?? "main", s.passcode]), [["main", "1111"], ["b1", "2222"]]);
  // A page from before knows nothing of the second binder.
  assert.deepEqual((await call("my_choir_binder")).shares.map((s) => s.id), [main]);
  const see = async (id, code) => {
    await as("singer");
    const d = await call("open_choir_share", token(id), code);
    await as(0);
    return [d.state, d.title, d.cover, (d.scores || []).map((s) => s.title).join("")];
  };
  assert.deepEqual(await see(main, "1111"), ["open", "冬季", "23", "ab"]);
  assert.deepEqual(await see(group, "2222"), ["open", "春天", "20", "bc"]);
  assert.deepEqual(await see(group, "1111"), ["wrong", "春天", "20", ""]);
  // A score outside the binder cannot be fetched with its link.
  await as("singer");
  const [a] = (await call("open_choir_share", token(main), "1111")).scores;
  assert.equal((await call("open_choir_score", token(group), a.id, "2222")).state, "missing");
  await as(0);
  await call("save_choir_group", "b1", "春天来了", "20", ["c"]);
  assert.deepEqual(await see(group, "2222"), ["open", "春天来了", "20", "c"]);
  assert.equal((await see(main, "1111"))[3], "ab");
  // Replacing and removing a score reaches every binder it is in.
  await call("replace_choir_score", "c", "c2", "c2.mscz", 9, 4, btoa("new"));
  mine = await call("my_choir_binders");
  assert.deepEqual(mine.binders[0].scores, ["c2"]);
  await call("set_choir_passcode", group, "3333");
  assert.equal((await see(group, "3333"))[0], "open");
  assert.equal((await see(main, "1111"))[0], "open");
  // Nobody else reaches it.
  await as(1);
  await call("save_choir_binder", "别人的", "5555");
  await call("remove_choir_group", "b1");
  await assert.rejects(call("share_choir_group", "b1", "5555"), /unknown binder/);
  await assert.rejects(call("save_choir_group", "b1", "x", "01", ["a"]), /unknown score/);
  await as(0);
  assert.equal((await see(group, "3333"))[0], "open");
  await call("remove_choir_group", "b1");
  assert.equal((await see(group, "3333"))[0], "missing");
  assert.equal((await call("my_choir_binders")).scores.length, 3);
  await pg.close();
});
test("运行 005 后，已经发出的链接、密码和旧页面都照常", async () => {
  const { pg, as, call, add } = await database("004");
  await as(0);
  await call("save_choir_binder", "甲", "2468");
  for (const id of ["a", "b"]) await add(id);
  await call("create_choir_share", null, "2468");
  await call("create_choir_share", ["a"], "1357");
  const before = await call("my_choir_binder");
  const open = async () => {
    await as("singer");
    const all = [];
    for (const s of before.shares) all.push(await call("open_choir_share", s.token, s.passcode));
    await as(0);
    return all.map(({ cover, ...d }) => d);
  };
  const seen = await open();
  await as("admin");
  await pg.exec(readFileSync("supabase/migrations/005_binders.sql", "utf8"));
  await as(0);
  assert.deepEqual(await call("my_choir_binder"), before);
  assert.deepEqual(await open(), seen);
  assert.deepEqual((await call("my_choir_binders")).shares, before.shares);
  await pg.close();
});
test("删除账号会清掉服务器上的全部内容，链接失效，别人的不受影响", async () => {
  const { pg, as, call, add } = await database();
  const tokens = [];
  for (const who of [0, 1]) {
    await as(who);
    await call("save_choir_binder", "谱夹" + who, "2468");
    await add("a");
    await add("b");
    await call("save_choir_group", "g", "第二个", "13", ["b"]);
    await call("create_choir_share", null, "2468");
    await call("create_choir_share", ["a"], "1357");
    await call("share_choir_group", "g", "1111");
    tokens.push((await call("my_choir_binders")).shares.map((s) => s.token));
  }
  assert.deepEqual(tokens.map((t) => t.length), [3, 3]);
  await as("singer");
  await assert.rejects(call("delete_choir_account"), /permission denied/);
  await as(0);
  await call("delete_choir_account");
  assert.equal(await call("my_choir_binders"), null);
  // The browser may still hold a sign-in for a while: it opens nothing new.
  await assert.rejects(call("save_choir_binder", "又来", "2468"), /foreign key/);
  await as("singer");
  for (const token of tokens[0]) assert.deepEqual(await call("open_choir_share", token), { state: "missing" });
  for (const token of tokens[1]) assert.equal((await call("open_choir_share", token)).state, "passcode");
  await as("admin");
  const count = async (table) => (await pg.query(`select count(*)::int n from ${table}`)).rows[0].n;
  assert.equal(await count("auth.users"), 1);
  assert.equal(await count("public.choir_binders"), 1);
  assert.equal(await count("public.choir_binder_scores"), 2);
  assert.equal(await count("public.choir_groups"), 1);
  assert.equal(await count("public.choir_shares"), 3);
  await pg.close();
});
test("自己的乐谱可以在另一台设备上取回，别人取不到", async () => {
  const { pg, as, call, add } = await database();
  await as(0);
  assert.deepEqual(await call("my_choir_scores"), []);
  await call("save_choir_binder", "谱夹", "2468");
  await add("a");
  // Hidden from singers, but still the owner's.
  await add("b", false);
  const list = await call("my_choir_scores"),
    [{ key }] = list;
  assert.deepEqual(list.map((s) => s.local_id), ["a", "b"]);
  assert.deepEqual(await call("my_choir_score", key), { local_id: "a", title: "a", filename: "a.mscz", content: btoa("a") });
  // A new version keeps its key.
  await call("replace_choir_score", "a", "a2", "a2.mscz", 8, 4, btoa("a2"));
  assert.equal((await call("my_choir_scores")).find((s) => s.key === key).local_id, "a2");
  await as(1);
  assert.deepEqual(await call("my_choir_scores"), []);
  assert.equal(await call("my_choir_score", key), null);
  await as("singer");
  await assert.rejects(call("my_choir_scores"), /permission denied/);
  await assert.rejects(call("my_choir_score", key), /permission denied/);
  await pg.close();
});
test("谁都能发反馈，只有网站的管理者能看和删，图片和次数有限制", async () => {
  const { pg, as, call, users } = await database(),
    picture = "/9j/" + "A".repeat(100);
  await as("admin");
  await pg.query("insert into choir_internal.site_owner values($1)", [users[0]]);
  await as("singer");
  await call("send_choir_feedback", " 节拍器会停 ", null, "iPhone · 微信", [picture, picture]);
  await as(1);
  await call("send_choir_feedback", "歌词太小", "mia@example.org", "", null);
  for (const [message, shots] of [["", []], ["  ", []], ["x".repeat(2001), []], ["图", [picture, picture, picture, picture]], ["图", ["<svg onload=1>"]], ["图", [null]], ["图", ["/9j/" + "A".repeat(800000)]]])
    await assert.rejects(call("send_choir_feedback", message, "", "", shots), undefined, message);
  // Writing is all that others can do.
  assert.equal(await call("my_choir_feedback"), null);
  await as(0);
  const list = await call("my_choir_feedback"),
    first = list.find((f) => f.shots === 2);
  assert.equal(list.length, 2);
  assert.equal(first.message, "节拍器会停");
  assert.deepEqual(await call("choir_feedback_screenshots", first.id), [picture, picture]);
  await as(1);
  assert.equal(await call("choir_feedback_screenshots", first.id), null);
  await call("delete_choir_feedback", first.id);
  await as("singer");
  for (const name of ["my_choir_feedback", "choir_feedback_screenshots", "delete_choir_feedback"])
    await assert.rejects(call(name, ...(name[0] === "m" ? [] : [first.id])), /permission denied/);
  for (const who of ["singer", 0, 1]) {
    await as(who);
    await assert.rejects(pg.query("select * from public.choir_feedback"), /permission denied/);
    await assert.rejects(pg.query("select * from choir_internal.site_owner"), /permission denied/);
    await assert.rejects(pg.query("insert into choir_internal.site_owner values(gen_random_uuid())"), /permission denied/);
  }
  await as(0);
  assert.equal((await call("my_choir_feedback")).length, 2);
  await call("delete_choir_feedback", first.id);
  assert.deepEqual((await call("my_choir_feedback")).map((f) => f.message), ["歌词太小"]);
  // Thirty an hour, whoever they are from.
  await as("singer");
  for (let i = 0; i < 29; i++) await call("send_choir_feedback", "再来", "", "", []);
  await assert.rejects(call("send_choir_feedback", "再来", "", "", []), /feedback busy/);
  await as("admin");
  await pg.exec("update public.choir_feedback set created_at = now() - interval '2 hours'; update public.choir_feedback set size = 100000000 where message = '歌词太小'");
  await as("singer");
  await assert.rejects(call("send_choir_feedback", "再来", "", "", []), /feedback full/);
  await pg.close();
});
