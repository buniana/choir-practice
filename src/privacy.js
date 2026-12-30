// The privacy policy, in both languages. What it says has to stay true: change it
// together with anything that stores or sends something new.
export const policyDate = "2026-12-29";
const mail = "1245816034lina@gmail.com",
  contact = `<a href="mailto:${mail}">${mail}</a>`,
  list = (...items) => `<ul>${items.map((t) => `<li>${t}</li>`).join("")}</ul>`;
export const policy = {
  zh: `<h1>隐私政策</h1><small>2026 年 12 月 29 日生效</small>
<h2>不登录时</h2><p>你导入的乐谱、练习位置和设置只保存在这台设备的浏览器里，不会上传。清除浏览器数据后会丢失。</p>
<h2>登录和分享时</h2><p>以下内容会保存到服务器：</p>${list(
    "Google 提供的邮箱、姓名、头像地址和账号编号。邮箱用来识别你的账号，姓名和头像目前没有使用",
    "你选择分享的乐谱文件和名称",
    "谱夹的名称和封面，分享链接和密码",
  )}
<h2>发送反馈时</h2><p>你写的内容、添加的截图、设备类型（例如 iPhone）、浏览器和窗口大小会保存到服务器，只有网站的管理者能看到。没有登录时，联系方式可以不填；登录后会附上登录邮箱，方便联系你。这些只用来回复和改进网站。删除账号不会删除反馈，想删除请写信到下面的邮箱。</p>
<h2>谁能看到</h2>${list(
    "有链接和密码的人，可以看到你分享的谱夹名称和乐谱，看不到你的邮箱",
    "网站的管理者为了维护网站，能看到服务器上的内容，包括乐谱和分享密码",
    "为网站提供服务的公司：Supabase 保存数据，Vercel 运行网站，Google 提供登录。它们可能会记录 IP 地址等日志，用来保证安全",
  )}<p>我们不出售你的信息，不投放广告，也不用你的乐谱训练 AI。数据可能保存在你所在国家或地区以外。</p>
<h2>访问统计</h2><p>我们用 Vercel Web Analytics 了解有多少人访问，包括大致的国家或地区、来源网站、浏览器和设备类型。不使用 Cookie，不记录曲名、密码或邮箱，也不会在其他网站跟踪你，所以浏览器的「请勿跟踪」设置不会改变什么。</p>
<h2>删除</h2><p>在「我的」里可以关闭任何一个分享，也可以删除账号。删除账号后，邮箱、已上传的乐谱、链接和密码会立即从服务器删除，备份里的内容会在一段时间后清除。设备里的乐谱不受影响。</p>
<h2>儿童</h2><p>请不要在未满 13 岁时注册账号。团员练习不需要账号。</p>
<h2>更新和联系</h2><p>政策有变化时，会更新这一页和上面的日期。有问题，或想查看、更正、删除你的信息，请写信到 ${contact}。</p>`,
  en: `<h1>Privacy policy</h1><small>In effect from 29 December 2026</small>
<h2>Without signing in</h2><p>The scores you import, your place in them and your settings stay in the browser on this device. Nothing is uploaded. Clearing the browser data removes them.</p>
<h2>When you sign in and share</h2><p>This is kept on our server:</p>${list(
    "Your email address, name, picture address and account number from Google. The email address identifies your account. The name and picture are not used at present",
    "The score files you choose to share, and their titles",
    "The names and covers of your binders, your links and their passcodes",
  )}
<h2>When you send feedback</h2><p>What you write, the screenshots you add and the type of your device (such as iPhone), your browser and the window size are kept on our server, where only the person who runs this site can see them. Without signing in, a way to reach you is optional. When you are signed in your email address is included, so that we can write to you. This is only used to answer you and to improve the site. Deleting your account does not delete feedback; write to the address below for that.</p>
<h2>Who can see it</h2>${list(
    "Anyone with a link and its passcode sees the binder name and the scores you shared, but not your email address",
    "The person who runs this site can see what is on the server, including scores and passcodes, in order to maintain it",
    "Companies that provide the service: Supabase stores the data, Vercel runs the site and Google handles sign-in. They may keep logs, such as IP addresses, for security",
  )}<p>We do not sell your information, show ads or train AI on your scores. Data may be stored outside your country.</p>
<h2>Visit statistics</h2><p>We use Vercel Web Analytics to see how many people visit, with their approximate country, the site they came from, and the kind of browser and device. It uses no cookies and records no titles, passcodes or email addresses. We do not track you on other sites, so a browser's Do Not Track setting changes nothing.</p>
<h2>Deleting</h2><p>Under Me you can stop any link or delete your account. Deleting it removes your email address, uploaded scores, links and passcodes from the server at once. Backups are cleared after some time. Scores on your device stay.</p>
<h2>Children</h2><p>Please do not create an account if you are under 13. Singers do not need one to practise.</p>
<h2>Changes and contact</h2><p>If this policy changes, this page and the date above will change too. For questions, or to see, correct or delete your information, write to ${contact}.</p>`,
};
