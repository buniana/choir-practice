# 合唱练习

给需要补排练、练自己声部或跟着全团唱的团员，做一个手机上就能用的读谱播放器。

[打开私人练习页](https://choir-practice-bw7m.aurora-elm-9056.chatgpt.site) · [原始 PRD](docs/PRD.md) · [交互与产品决策](docs/decisions.md) · [Supabase 分享设计和配置](docs/supabase.md)

[English preview](https://choir-practice-bw7m.aurora-elm-9056.chatgpt.site/?lang=en) · [中文界面](https://choir-practice-bw7m.aurora-elm-9056.chatgpt.site/?lang=zh)

Use the language switch on the home page or tap the song title in the player. The interface changes while imported titles, lyrics and score markings stay in the original language. Access to this hosted preview is restricted to the owner.

Run `node tools/build.js --portfolio` to create `dist/Choir-Practice-EN.html`. Open that file in a desktop browser for a self-contained demo with local score import. No cloud account is needed. Link sharing is hidden when opened as a local file.

## 第一次使用

1. 用 Safari 打开上面的链接，使用站点所有者的账号登录。电脑和手机可以在不同网络，电脑也可以关机。
2. 点「试听示例」直接试用。要用自己的谱，可从微信把 .mscz 或 MusicXML 文件存到 iPhone 的「文件」，回到首页点「选择乐谱」。电脑也支持拖入文件。
3. 选自己的声部。默认「突出我的」，可切到「听合唱」或「只听我的」。乐谱跟着播放，点音符能跳转，上下滑动翻页，右侧短线可拖动快速定位。
4. 点循环图标，拖过几个小节，点「开始循环」。点底部速度可调 BPM 或恢复原谱变速。节拍器只在播放时响。
5. 导入后首页就是谱夹，可以一次选多首，也可以点「＋」再加，点每首后面的「···」移除。下次用同一个浏览器打开还在，可以直接继续上次那首。声部是设备偏好，练习位置、速度和循环按曲目保存。点曲名可以换谱、清除本机乐谱或回首页。
6. 想改声部名字，点右上角的声部，再点列表底部的「修改声部名字」。只改这台设备上的显示，清空就恢复原名。中文界面会在标准声部名前加 S、A、T、B。

当前网站仅限所有者。个人版的分享链接带曲目版本标记、起始小节、可选循环终点和速度设置，不含歌词、原文件或个人声部。收件人需要站点访问权和相同的谱。链接本身不会授予权限。

### 在 iPhone 上留出更多读谱空间

在 Safari 打开站点首页，点「共享」→「添加到主屏幕」，如果有「作为网页 App 打开」选项请开启。以后从主屏幕进入，顶部系统状态栏可能仍会保留。首次打开可能需要重新登录或选谱，独立窗口仍需网络。详见 [Apple 使用指南](https://support.apple.com/zh-cn/guide/iphone/iphea86e5236/ios)。

## 文件如何处理

网页在浏览器里解压 .mscz 或 .mxl，读其中的乐谱 XML，也可直接读 .mscx 和 .musicxml。按节拍生成五线谱、歌词和钢琴风格的合成音。这个过程不调用 AI，不需要安装 MuseScore，也不用上传文件。

导入的谱连同原文件保存在当前浏览器里（IndexedDB）。换设备要重新导入，清除网站数据会丢失。请保留原文件。内置示例《晚风里的歌》使用独立编写的音符和歌词。真实测试谱、录音和部署配置不入库。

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
| 上传到团内曲库 | 数据库目前只收 .mscz 和 .mscx。MusicXML 可以在本机练，还不能上传 |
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

浏览器打开 [本地预览](http://127.0.0.1:4183)。修改后执行 `npm run build` 并刷新。部署时发布整个 `dist/` 目录，包括启动配置和图标，本地服务器仅监听回环地址。推送到 GitHub 不会自动更新网站。

构建出的 `dist/index.html` 也可以单独双击打开，用来快速试谱。这样打开时没有分享按钮。

### 设计系统（Storybook）

```sh
npm run storybook        # 本地打开 http://localhost:6006
npm run storybook:build  # 生成可以部署的 storybook-static/
```

组件的样式直接读取 `src/` 里的 CSS，结构由 `tools/story-fixtures.js` 从构建好的页面截取。改完页面后重新运行命令就会更新。「基础 / 待统一」记录了三处界面目前不一致的地方。

| 目录 | 内容 |
| --- | --- |
| src/home.* | 导入、示例和继续练习 |
| src/library.js、src/folder.* | 本机保存的多首乐谱和谱夹首页 |
| src/import.js | 文件解压、MuseScore 解析、标准乐谱和分行 |
| src/musicxml.js | MusicXML 解析 |
| src/notation.js、src/player.* | 分谱、播放、变速、节拍器和手势 |
| src/start.js、src/actions.js | 页面入口、本地存储和分享链接 |
| src/cloud.js、supabase/migrations | 可选的登录、私有曲库和成员权限 |
| tools、tests | 构建、预览、界面交互和数据库权限测试 |

本地默认构建不带 Supabase 客户端。线上私人站点已接入 Choir Practice 工作区的 choir-practice 免费项目，配置了私有存储、权限策略和登录返回地址。仅供所有者试用，尚未用真实邮件走完登录和跨设备取谱，也未在 iPhone 真机上验证。开放给团员前还要设置发信服务和站点访问权限。
