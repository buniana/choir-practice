async function finishLogin(code) {
  history.replaceState(null, "", location.pathname);
  try {
    checked(await db.auth.exchangeCodeForSession(code));
    const dest = localStorage.getItem("choir:pending");
    localStorage.removeItem("choir:pending");
    if (
      dest?.startsWith("#") &&
      new URLSearchParams(dest.slice(1)).has("project")
    ) {
      history.replaceState(null, "", location.pathname + dest);
      location.reload();
      return;
    }
    showDesk();
    find(".feedback").textContent = uiText(
      "已登录曲库。可以回到原来的标签页继续，也可以在这里选择原谱。",
    );
  } catch {
    showDesk();
    find(".feedback").textContent = uiText(
      "链接已失效或打开的浏览器不同，请在原浏览器重新登录。",
    );
  }
}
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
  validateEmail,
  practiceURL,
  home,
  share,
  choices,
  pending,
}) {
  const marker = info(uiText("正在检查团内权限…"));
  try {
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!marker.isConnected) return;
    if (!user) {
      marker.textContent = uiText("团内曲库 · 通过邮件链接登录");
      info(
        uiText(
          "目前仅供项目所有者测试。请用同一台设备上的同一浏览器打开邮件链接。",
        ),
      );
      const email = field(uiText("邮箱地址"), "email");
      email.autocomplete = "email";
      email.required = true;
      const send = action(uiText("发送登录链接"), async () => {
        if (!validateEmail(email)) return;
        const address = email.value.trim().toLowerCase();
        localStorage.setItem("choir:pending", pending ? location.hash : "");
        checked(await db.auth.signInWithOtp({ email: address }));
        email.readOnly = true;
        send.remove();
        info(
          uiText(
            "请查看邮件并点登录链接。若邮件打开了新标签，可回到这里继续上传。",
          ),
        );
        const update = action(uiText("我已登录，继续"), async () => {
          const {
            data: { user: current },
          } = await db.auth.getUser();
          if (!current) {
            update.textContent = uiText("还未检测到登录，再试一次");
            return;
          }
          if (pending) location.reload();
          else share();
        });
      });
      return;
    }
    marker.textContent = uiText("已登录 · ") + user.email;
    if (shared?.owner_id === user.id) {
      const email = field(uiText("允许访问的团员邮箱"), "email");
      email.required = true;
      action(uiText("添加到名单"), async () => {
        if (!validateEmail(email)) return;
        checked(
          await db.from("choir_access").insert({
            score_id: shared.id,
            email: email.value.trim().toLowerCase(),
          }),
        );
        share();
      });
      info(
        uiText(
          "添加后请自行发送链接。移除成员会阻止再次下载，无法收回已有副本。",
        ),
      );
      const list = checked(
        await db.from("choir_access").select("email").eq("score_id", shared.id),
      );
      if (!marker.isConnected) return;
      for (const row of list)
        action(uiText("移除 ") + row.email, async () => {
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
          uiText(
            "上传会把完整原文件（含歌词和元数据）存入 Supabase 私有曲库。初始仅你能查看，随后可添加团员。",
          ),
        );
        action(uiText("上传原谱到私有曲库"), async () => {
          const sid = await upload(activeFile);
          location.assign(practiceURL(sid));
        });
      } else info(uiText("如需上传，请从首页重新选择原文件。"));
    }
    if (!pending && !shared) {
      const list = checked(
        await db
          .from("choir_scores")
          .select("id,filename")
          .order("created_at", { ascending: false }),
      );
      if (!marker.isConnected) return;
      if (list.length) info(uiText("团内曲库"));
      for (const row of list)
        action(row.filename, () => {
          location.hash = "project=" + row.id;
        });
    }
    action(uiText("退出登录"), async () => {
      checked(await db.auth.signOut({ scope: "local" }));
      home();
    });
  } catch (e) {
    if (marker.isConnected)
      marker.textContent = uiText(
        "暂时无法读取团内曲库，请检查网络和项目配置。",
      );
  }
}
