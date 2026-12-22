// Included only in builds configured with a project URL and publishable key.
const bucket = db.storage.from("choir-scores");
function checked(result) {
  if (result.error) throw Error(result.error.message);
  return result.data;
}
async function fetchProject(id) {
  const row = checked(
    await db
      .from("choir_scores")
      .select("id,owner_id,filename")
      .eq("id", id)
      .single(),
  );
  const blob = checked(await bucket.download(row.id));
  return { ...row, song: await readScore(new File([blob], row.filename)) };
}
async function upload(file) {
  const row = checked(
    await db
      .from("choir_scores")
      .insert({ filename: file.name })
      .select("id")
      .single(),
  );
  try {
    checked(
      await bucket.upload(row.id, file, {
        cacheControl: "0",
        contentType: "application/octet-stream",
      }),
    );
    return row.id;
  } catch (error) {
    await db.from("choir_scores").delete().eq("id", row.id);
    throw error;
  }
}
async function cloudPanel({
  shared,
  song,
  action,
  info,
  field,
  practiceURL,
  home,
  share,
  choices,
  pending,
}) {
  const marker = info("正在检查团内权限…");
  try {
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!marker.isConnected) return;
    if (!user) {
      marker.textContent = "团内乐谱 · 用邮箱验证码登录";
      const email = field("邮箱地址", "email");
      email.autocomplete = "email";
      email.required = true;
      action("发送验证码", async () => {
        if (!email.reportValidity()) return;
        const address = email.value.trim().toLowerCase();
        checked(await db.auth.signInWithOtp({ email: address }));
        email.readOnly = true;
        const code = field("邮件中的验证码");
        code.autocomplete = "one-time-code";
        code.inputMode = "numeric";
        action(
          "登录",
          async () => {
            checked(
              await db.auth.verifyOtp({
                email: address,
                token: code.value.trim(),
                type: "email",
              }),
            );
            if (pending) location.reload();
            else share();
          },
          true,
        );
        code.focus();
      });
      return;
    }
    marker.textContent = "已登录 · " + user.email;
    if (shared?.owner_id === user.id) {
      const email = field("允许访问的团员邮箱", "email");
      email.required = true;
      action("添加到名单", async () => {
        if (!email.reportValidity()) return;
        checked(
          await db
            .from("choir_access")
            .insert({
              score_id: shared.id,
              email: email.value.trim().toLowerCase(),
            }),
        );
        share();
      });
      info("添加后请自行发送链接。移除成员会阻止再次下载，无法收回已有副本。");
      const list = checked(
        await db.from("choir_access").select("email").eq("score_id", shared.id),
      );
      if (!marker.isConnected) return;
      for (const row of list)
        action("移除 " + row.email, async () => {
          checked(
            await db
              .from("choir_access")
              .delete()
              .eq("score_id", shared.id)
              .eq("email", row.email),
          );
          share();
        });
    } else if (!pending && !shared && !song.demo) {
      if (activeFile) {
        info(
          "上传会把完整原文件（含歌词和元数据）存入 Supabase 私有曲库。初始仅你能查看，随后可添加团员。",
        );
        action("上传原谱到私有曲库", async () => {
          const sid = await upload(activeFile);
          location.assign(practiceURL(sid));
        });
      } else info("如需上传，请从首页重新选择原文件。");
    }
    if (!pending && !shared) {
      const list = checked(
        await db
          .from("choir_scores")
          .select("id,filename")
          .order("created_at", { ascending: false }),
      );
      if (!marker.isConnected) return;
      if (list.length) info("团内曲库");
      for (const row of list)
        action(row.filename, () => {
          location.hash = "project=" + row.id;
        });
    }
    action("退出登录", async () => {
      checked(await db.auth.signOut({ scope: "local" }));
      home();
    });
  } catch (e) {
    if (marker.isConnected)
      marker.textContent = "暂时无法读取团内曲库，请检查网络和项目配置。";
  }
}
