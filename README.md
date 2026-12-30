# 合唱练习

![合唱练习：左边是唱片，右边是手机上的练习页，正在循环第 5 到 8 小节](docs/images/cover.webp)

给需要补排练、练自己声部或跟着全团唱的团员，做一个手机上就能用的读谱播放器。

[打开合唱练习](https://choir-practice-rouge.vercel.app) · [设计系统](https://choir-practice-storybook.vercel.app/?path=/story/%E5%9F%BA%E7%A1%80--%E9%A2%9C%E8%89%B2)（Storybook） · [English README](README.en.md) · [原始 PRD](docs/PRD.md) · [交互与产品决策](docs/decisions.md) · [分享、登录和数据库配置](docs/supabase.md)

A phone-first practice player for choir singers. Import a MuseScore or MusicXML file, pick a voice part and loop the hard bars. A leader shares a binder with a link and a 4-digit passcode; singers need no account. Imported titles, lyrics and score markings stay in the original language.

![四个画面：谱夹，循环几小节，分享谱夹，团员输入密码](docs/images/screens.webp)

## 第一次使用

1. 打开网站，点「试听示例」直接试用，或选择自己的 .mscz、MusicXML 文件。微信里的文件先存到 iPhone 的「文件」。电脑也支持拖入。
2. 导入的乐谱放在谱夹里。首页点「＋」可以新建谱夹、选封面，或导入乐谱。同一首可以放进几个谱夹，在「⋯」的「放入谱夹」里改。每首的「⋯」里还有分享、版本管理、重命名和删除。底部的「全部乐谱」列出所有乐谱，「最近练习」按日期排。删除谱夹不会删除里面的乐谱。
3. 第一次打开乐谱时选自己的声部，之后的谱会自动沿用。默认「突出我的」，点左下角的图标可切到「只听我的」或「听合唱」，长按可以直接选。点音符能跳转，上下滑动翻页，右侧短线可拖动快速定位。
4. 点循环图标，拖过几个小节，点「开始循环」。段落跨很多页时，点「选择小节」直接输入起止小节号。循环时点范围外的音不会退出，点范围旁边的叉或循环图标才会退出。点底部速度可调 BPM 或恢复原谱变速。节拍器只在播放时响。
5. 想改声部名字，点右上角的声部，再点列表底部的「修改声部名字」。还可以把图标换成领唱、小组或 B-box。只改这台设备上的显示，清空就恢复原名。

### 分享给团员

- 在谱夹的「⋯」里选「分享」，分享整个谱夹。只分享其中几首时，打开谱夹，点最上面的分享图标，再勾选乐谱。每个谱夹有自己的链接、密码和封面，同一首在一个谱夹里给团员看，在另一个里可以仅自己可见。第一次要登录、给谱夹起名、设 4 位密码，然后复制链接和密码发到群里。每个链接有自己的密码，链接里不含密码。之前的链接在同一处的「管理分享」里。
- 团员不用登录，打开链接就能练，不能修改。在微信里打开也可以练；要登录和分享，请改用浏览器打开。
- 整个谱夹正在分享时，新导入的乐谱会先问要不要给团员看。每首都可以在「⋯」里改成仅自己可见。

### 换设备

点首页或导入页右上角的人像，登录同一个账号，分享过的谱夹和乐谱会自动下载到新设备，名称、封面和新版本也会同步。没有分享过的乐谱只在原来的设备里，需要重新导入。在一台设备上删除乐谱，不会删掉另一台设备里的那份。语言、正在分享的链接、退出登录和删除账号也在「我的」里，登录后它在底部导航。

### 乐谱改了怎么办

在「⋯」→「版本管理」里选新文件，或直接导入同名文件再选「更新已有乐谱」。名称、链接和密码都不变，团员下次打开就是新版。每首最多留 10 个版本，可以查看和恢复。历史版本只在分享者自己的浏览器里，团员只看得到当前版本。

### 添加到主屏幕

在 Safari 点「共享」→「添加到主屏幕」，读谱空间更大。从主屏幕打开时如果无法登录，请在 Safari 里登录和分享。

## 文件如何处理

网页在浏览器里解压 .mscz 或 .mxl，读其中的乐谱 XML，也可直接读 .mscx 和 .musicxml。按节拍生成五线谱、歌词和钢琴风格的合成音。这个过程不调用 AI，不需要安装 MuseScore，也不用上传文件。只有主动分享的乐谱才会上传到 Supabase。

导入的谱连同原文件保存在当前浏览器里（IndexedDB）。清除网站数据会丢失。分享过的乐谱登录后可以重新下载，其他的要重新导入，请保留原文件。内置示例《晚风里的歌》使用独立编写的音符和歌词。真实测试谱、录音和部署配置不入库。

网站用 Vercel Web Analytics 统计访问量，不用 Cookie。发送前会去掉分享链接的编号和登录信息，只区分「谱夹」（`/`）和「团员打开的分享链接」（`/shared`），不记录曲名、密码或邮箱。

### 支持的谱子

| 内容 | 现在的处理 |
| --- | --- |
| 文件 | MuseScore 3 和 4 的 .mscz、.mscx，以及 MusicXML（.musicxml、.mxl）。1–1000 小节，文件与解压后的主谱各最多 12 MiB |
| 调号、拍号、节奏 | 按谱子读取，包括转调、变拍、弱起和连音组 |
| 声部名单 | 和原谱一致，不拆分也不合并。带歌词或以声部命名的行算人声，其余算伴奏 |
| 一行写两个声部 | 画在同一行，一起发声，暂不能单独听其中一条 |
| 歌词 | 最多显示两行。简谱数字用小字放在歌词上方 |
| 打击乐 | 人声打击（VP、beatbox）算一个声部，其他只发声 |
| 八度记号（8va、8vb） | 播放实际音高，人声行直接画在实际位置 |
| 反复记号 | 暂时从头到尾只放一遍，打开时提示 |
| 装饰音 | 暂时略过，打开时提示 |
| 强弱、渐强渐弱、渐慢 | 暂不显示，也不影响播放 |
| 分享 | 上面的格式都可以，单首最多 5 MB |
| PDF、图片、MuseScore 2 或更早的文件 | 不支持 |

判断规则都写在代码里，新谱子不需要人工处理。少见的写法仍可能显示不全，分享前请先试听核对一遍。

所有格式先整理成同一种标准乐谱（见 src/import.js 开头的说明），再交给播放器。新增格式时只需写一个读取函数，不用改界面。

## 本地开发

建议使用 Node.js 24.15 或更新的 24.x 版本。在仓库目录执行以下命令。

```sh
npm ci
npm test
npm start
```

浏览器打开 [本地预览](http://127.0.0.1:4183)。修改后执行 `npm run build` 并刷新。合并到 `main` 后，Vercel 会自动构建并更新网站。本地服务器仅监听回环地址。

运行 `node tools/build.js --portfolio` 会生成 `dist/Choir-Practice-EN.html`，一个不含账号和分享的英文单文件演示。构建出的 `dist/index.html` 也可以单独双击打开，用来快速试谱。这样打开时没有分享按钮。

### 设计系统（Storybook）

在线查看：[choir-practice-storybook.vercel.app](https://choir-practice-storybook.vercel.app/?path=/story/%E5%9F%BA%E7%A1%80--%E9%A2%9C%E8%89%B2)，合并到 `main` 后会自动更新。也可以在本地运行：

```sh
npm run storybook        # 本地打开 http://localhost:6006
npm run storybook:build  # 生成可以部署的 storybook-static/
```

组件的样式直接读取 `src/` 里的 CSS，结构由 `tools/story-fixtures.js` 从构建好的页面截取。改完页面后重新运行命令就会更新。颜色、字体和圆角的变量写在 `src/binders.html` 开头，「基础」里的数值也从那里读取。「原型 · 琴房」是最初的设计稿，其中「别人分享的谱夹」还没有做进网站。

字体（Noto Sans SC 和 Instrument Sans）在构建时复制到 `dist/fonts/`，由我们自己的网站提供，手机只下载页面用到的那几份。

| 目录 | 内容 |
| --- | --- |
| src/home.* | 导入、示例和继续练习 |
| src/library.js、src/folder.* | 本机保存的多首乐谱和谱夹首页 |
| src/shelves.js | 多个谱夹：哪首在哪个谱夹、封面、最近练习 |
| src/covers、src/covers.js | 谱夹封面的插画和分类 |
| src/versions.js | 历史版本，更新和恢复 |
| src/sheets.js | 谱夹弹窗的按钮和报错 |
| src/import.js | 文件解压、MuseScore 解析、标准乐谱和分行 |
| src/musicxml.js | MusicXML 解析 |
| src/notation.js、src/player.* | 分谱、播放、变速、节拍器和手势 |
| src/start.js、src/actions.js | 页面入口、本地存储和分享链接 |
| src/sharing.js、supabase/migrations | 登录、谱夹分享链接和密码，团员打开链接的页面 |
| src/welcome.css、src/privacy.js、src/privacy.css | 登录页的样式，隐私政策的文字和样式 |
| src/feedback.js、src/feedback.css | 问题反馈的表格，网站管理者看反馈的页面 |
| src/sync.js | 登录后把已上传的乐谱下载到这台设备 |
| src/loading.*、src/loading | 下载画面：唱片、五线谱和指挥棒 |
| src/analytics.js | 访问统计，只在 Vercel 上启用 |
| tools、tests | 构建、预览、界面交互和数据库权限测试 |

本地默认构建不带 Supabase 客户端，也没有分享按钮。设置 SUPABASE_URL 和 SUPABASE_PUBLISHABLE_KEY 后构建才会启用，见 docs/supabase.md。想不用账号试完整流程，可以运行 `node tests/fake-supabase.js`。

## 许可

代码、设计和插画公开供阅读和参考，保留所有权利，见 [LICENSE](LICENSE)。字体和第三方代码按各自的许可使用，见 [THIRD-PARTY.md](THIRD-PARTY.md)。
