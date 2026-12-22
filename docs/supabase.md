# 怎样让不同地点的团员打开同一份谱

网站负责把练习页面送到手机。GitHub 保存代码、产品说明和改动记录。Supabase 可以当后端，负责核实身份、存放原谱和检查成员名单。练习页自己负责读谱和发声。电脑关机不影响已托管的网站。

## 「能打开网站」与「能读某份谱」

现有个人站点只有所有者能打开。团内试用时，先给指定团员网站访问权，随后还要在应用内为每份谱设置名单。授权其中一项不会自动授权另一项。团员无需 GitHub 账号。若以后希望只有一次登录，可以将播放器单独托管，让 Supabase 在每次读谱时验证授权。当前没有开放站点或邀请成员。

| 操作 | 对应服务 | 数据 |
| --- | --- | --- |
| 点击邮箱登录链接 | Supabase Auth | 已核实的邮箱和用户 ID |
| 主动上传 | Storage 私有桶 choir-scores | 原始文件，包括其中的元数据 |
| 给团员授权 | Postgres | choir_scores 记文件名、所有者，choir_access 记曲目和获准邮箱 |
| 团员打开链接 | 行级安全策略 RLS | 每次读文件时检查曲目和身份，名单只有上传者能看 |
| 指定练习范围 | 链接的 # 部分 | 曲目 ID、小节和速度，不带身份凭证 |
| 记住声部和进度 | 浏览器本地存储 | 个人的选择和练习位置 |

链接可以转发，名单外的人无法靠链接获取私有谱。撤销权限只影响后续读取，已经加载的页面或保存的副本无法远程收回。请只分享有权分发的文件。当前的权限单位是单首曲目，任何已登录用户都能建立自己拥有的曲目，尚无全团统一的管理员角色。

## 开发者配置

现有工作区 Choir Practice 里已经有一个项目 choir-practice，数据库和存储已初始化，请勿重复建表。默认本地构建不带 Supabase，以下是需要另外部署时的配置。先用全新测试项目和自编练习谱验证，避免旧权限策略或真实资料干扰。

1. 在新项目的 SQL Editor 执行 [001_choir.sql](../supabase/migrations/001_choir.sql) 一次。它创建表、私有存储桶和成员访问规则，不写入任何示例账号或乐谱。项目须启用 Data API，并保留 Storage 自带的 RLS。不要把 choir_internal 加入公开 schema。
2. 在 Authentication 的 URL Configuration 里把 Site URL 设成练习站点的完整 HTTPS 地址，保留默认登录链接模板。请用发起登录的同一台设备和同一个浏览器打开邮件，登录后可以回到原标签页继续。默认邮件服务仅适合项目团队测试，邀请普通团员前需配置自有 SMTP。参见 [邮件链接登录](https://supabase.com/docs/guides/auth/auth-email-passwordless) 和 [邮件服务限制](https://supabase.com/docs/guides/auth/auth-smtp)。
3. 从 Connect 获取项目 URL 和公开密钥。在本机被 Git 忽略的 .env.local 文件里填入下面两行。前端只能使用 [publishable key](https://supabase.com/docs/guides/getting-started/api-keys)。不要放入管理员密钥、数据库密码或用户令牌。

```dotenv
SUPABASE_URL=https://PROJECT_REF.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_REPLACE_ME
```

4. 执行 `node --env-file=.env.local tools/preview.js` 可以本地检查页面。测试邮件登录时应打开与 Site URL 一致的站点。从首页导入测试谱，点右上角分享图标，验证邮箱，再点「上传原谱到私有曲库」。重新打开最近练习时只保留了解析结果，如要上传原件需从首页再选一次文件。
5. 上传成功后打开分享菜单，添加测试团员的邮箱。添加操作不会自动发邀请。换浏览器打开复制的链接，验证团员能读取、无权限邮箱不能读取。移除该成员后，刷新确认无法再次加载。
6. 正式构建使用 `node --env-file=.env.local tools/build.js`。部署时仅发布 dist 目录。私人站点还须单独授予访问权。上线前检查托管平台允许访问项目域名、登录后保留链接片段，并用两台设备验证。

## 测试范围

`npm test` 使用本地 PostgreSQL 引擎 PGlite 模拟 auth 和 storage 表，检验实际迁移脚本的权限策略。它没有调用在线邮件、登录或 Storage API。在线项目已另行核对表的行级安全、私有存储桶和访问策略。真实网络、发送限额、组织配置和手机浏览器兼容性需要在连接项目后验证。参见 [私有存储桶](https://supabase.com/docs/guides/storage/buckets/fundamentals) 和 [行级安全](https://supabase.com/docs/guides/database/postgres/row-level-security)。
