# 谱夹分享：怎么工作，怎么配置

网站在 Vercel 上，`main` 更新后自动部署。Supabase 负责登录，并存放已分享的乐谱。没有分享的乐谱只在自己的设备里。

## 规则

- 只有分享的人需要登录。团员凭链接和 4 位密码打开，没有账号，也不能修改。
- 每个账号可以有多个谱夹。每个谱夹一个链接，另外还可以有只含选中几首的链接。
- 乐谱只上传一份，每个谱夹各自记录团员能看到哪几首。删除谱夹会关闭它的链接，乐谱保留。
- 每个链接有自己的密码。分享新链接时要设置密码。更改密码只影响这一个链接。
- 谱夹正在分享时，新放进去的乐谱要由分享者确认才给团员看。确认之前不上传。
- 更新乐谱只替换文件，名称、可见范围、链接和密码不变，并记下更新日期给团员看。历史版本留在分享者的浏览器里，不上传。
- 删除已分享的乐谱、关闭分享、更改密码都立即生效。团员已经打开的页面不会被收回。
- 15 分钟内输错 15 个不同的密码，这个链接会暂停打开，直到这段时间过去。重复输同一个错误密码只算一次。
- 链接里没有密码。复制出来的消息里有，团员也可以把整段消息粘贴到密码框，会自动取出密码。输入一次后，这个浏览器会记住。
- 早期发出的链接把密码放在 # 后面，仍然能打开，会自动填好密码。
- 分享者可以在「我的」里删除账号：邮箱、已上传的乐谱、链接和密码都从服务器删除，链接立即失效，无法恢复。设备里的乐谱保留。
- 分享者在另一台设备登录后，已上传的乐谱会自动下载。没有上传过的仍只在原来的设备里。名称和新版本会同步；在一台设备上删除，不会删掉另一台设备里的那份。
- 单首上限 5 MB，每个账号最多 100 首，合计约 45 MB。
- 项目所有者能在 Supabase 后台看到所有上传的乐谱和密码。开放给其他团之前要告诉他们。

## 数据库

所有表都禁止直接读写，只能通过 `002_sharing.sql`、`003_versions.sql`、`004_link_passcodes.sql`、`005_binders.sql`、`006_delete_account.sql` 和 `007_own_scores.sql` 里的函数。`choir_binders` 是每个账号的第一个谱夹，也存放全部已上传的乐谱；其他谱夹在 `choir_groups`。`001_choir.sql` 是早期按邮箱名单授权单首乐谱的做法，页面已经不用，表还留着。

`npm test` 用 PGlite 运行真实的迁移脚本检查这些规则。`tests/fake-supabase.js` 用同一份脚本模拟整个服务，可以在浏览器里点完整流程：

```sh
node tests/fake-supabase.js 5400
```

## 配置现有项目 choir-practice

1. SQL Editor：运行 [002_sharing.sql](../supabase/migrations/002_sharing.sql) 一次。`001_choir.sql` 已经运行过，不要重复。然后运行 [003_versions.sql](../supabase/migrations/003_versions.sql)、[004_link_passcodes.sql](../supabase/migrations/004_link_passcodes.sql)、[005_binders.sql](../supabase/migrations/005_binders.sql)、[006_delete_account.sql](../supabase/migrations/006_delete_account.sql) 、[007_own_scores.sql](../supabase/migrations/007_own_scores.sql) 和 [008_feedback.sql](../supabase/migrations/008_feedback.sql) 各一次。每个文件都只运行一次，按编号顺序，先于合并对应的代码。
2. Authentication → URL Configuration：Site URL 填正式网址 `https://choir-practice-rouge.vercel.app`，Redirect URLs 加上 `https://choir-practice-rouge.vercel.app/**`。
3. Vercel → Settings → Environment Variables：添加 `SUPABASE_URL` 和 `SUPABASE_PUBLISHABLE_KEY`（以 `sb_publishable_` 开头），然后重新部署。不要填 secret 或 service_role 密钥。

## 登录

- Google：在 Supabase 的 Authentication → Sign In / Providers 里开启。网站目前只用这一种。
- 邮箱：只有 Google 没有开启时才会出现，供自己测试。默认的发信服务只发给 Supabase 组织成员，每小时最多两封。要给别人用，需要自己的域名和 SMTP，然后在 `src/sharing.js` 的 `showWelcome` 和 `signThen` 里把按钮加回来。
- 隐私政策：`/privacy.html` 和 `/privacy-en.html`，文字在 `src/privacy.js`。保存或发送的内容有变化时要一起改，并更新 `policyDate`，大家下次登录会重新勾选。网址填在 Google Cloud → Google Auth Platform → Branding 的 Privacy policy link。
- 问题反馈：运行 008 以后，再运行一次下面两行，把邮箱换成你登录网站用的 Google 邮箱。只有这个账号的「我的」里会出现「收到的反馈」。第二行的结果应该是 1；是 0 说明邮箱不对，或者还没有用它登录过。只运行第一行时，成功与否都显示「No rows returned」。

  ```sql
  insert into choir_internal.site_owner select id from auth.users where email='你的邮箱';
  select count(*) from choir_internal.site_owner;
  ```

  所有人合起来每小时最多 30 条，全部截图最多 100 MB，满了要先删掉一些。
- 微信里打开时，Google 会拒绝登录，所以那里只提示改用浏览器。团员练习不受影响。
