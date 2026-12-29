# 字体、图形和代码的来源

| 内容 | 来源 | 许可 | 用在哪里 |
| --- | --- | --- | --- |
| Noto Sans SC（思源黑体） | [google/fonts](https://github.com/google/fonts)，经 Fontsource | SIL OFL 1.1 | 界面的中文 |
| Instrument Sans | [Instrument/instrument-sans](https://github.com/Instrument/instrument-sans)，经 Fontsource | SIL OFL 1.1 | 界面的英文和数字 |
| Noto Music | [notofonts/music](https://github.com/notofonts/music) | SIL OFL 1.1 | 标志、封面和下载画面里高音谱号的形状，已画进图片，没有附带字体文件 |
| Ma Shan Zheng（马善政毛笔楷书） | [googlefonts/mashanzheng](https://github.com/googlefonts/mashanzheng) | SIL OFL 1.1 | 春节封面的「福」字，已画进图片，没有附带字体文件 |
| Google 的「G」标志 | [Google 登录品牌规范](https://developers.google.com/identity/branding-guidelines) | Google 的商标，只能按规范用在登录按钮上 | 「用 Google 继续」按钮 |
| supabase-js 和它的依赖 | [supabase/supabase-js](https://github.com/supabase/supabase-js) | MIT 等 | 登录和分享 |

SIL OFL 允许免费使用，也包括商用。条件是字体不能单独出售，附带字体文件时要一起附上许可。

完整的许可文字在构建时从各个包里复制到 `dist/licenses.txt`，和网站一起发布。

## 自己画的

- 练习页乐谱里的谱号、音符和线条由 `src/staff.js` 画出。升降号和拍号用设备自带的字体显示，没有附带。
- 图标在 `src/folder.js` 和 `src/player.html`。
- 标志、谱夹封面和下载画面由 Claude 在这个项目里用代码绘制，没有使用图库或别人的图片。
- 钢琴、节拍器和鼓的声音由 `src/player.js` 实时合成，没有使用录音。
- 示例乐谱和歌词是为这个项目写的。下载画面 12 月的彩蛋是《平安夜》（Franz Xaver Gruber，1818 年），已进入公有领域。
