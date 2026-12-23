# 变更记录

本文件记录**本仓库相对上游基线**的改动。上游自身的发布说明在
`luci-theme-argon/RELEASE.md`、`luci-theme-argon/RELEASE_ZH.md`。

## [未发布] 基线 v3.2.1（上游 `18aebbe`）

### 壁纸服务

壁纸脚本整体重做，行为更稳、也更省。

- **下载校验**：校验 `Content-Type`、大小上下限与文件头，证书校验开启
  （`curl` 不再带 `-k`）。校验不过就保留旧图，不覆盖。
- **日志模块**：独立 `argon-wallpaper` 日志标签，日志级别可配
  （`quiet`/`error`/`warn`/`info`/`debug`），默认 `quiet`，避免刷屏。
- **密钥分槽**：Unsplash 与 Pexels 各自独立字段，均为可选，未配置时
  Unsplash 回落到内置 client id，Pexels 无 key 则明确失败。
- **缓存一致性**：新增 `MIRROR_URL`，与 `CACHE` 同步落盘；下载失败不再让
  两者指向不同 URL。刷新时以缓存 URL 为准，失败保留旧图。
- **锁**：改用 `flock`，并暴露锁状态，避免并发刷新互相覆盖。
- **Bing**：改用 `cn.bing.com`，当日可取多张；「换一张」时在多张里挑。
- **本地随机**：本地壁纸随机改用 `/dev/urandom`，避开 `awk` 按秒播种的
  同种子问题。

### 刷新按钮与交互

配置页新增两个按钮与一行状态提示，并配套加了服务方法。

- `luci.argon_wallpaper` 新增 `next` / `redownload` / `status` 三个方法，
  均为后台执行、立即返回，页面轮询状态直到结束。
- 页面手动刷新时忽略间隔、强制重新下载；换一张在 Bing 的当日多张里挑选。
- 限频：手动刷新间隔可配（默认 20 秒），拒绝时返回下次可尝试的时刻。
- 按钮按路由器**已保存**的配置决定可用性：内置壁纸时禁用；来源缺已保存
  的 key 时禁用并提示先保存；改了来源未保存时提示先保存。轮询有次数上限，
  页面隐藏时停止等待。

### 高级设置

- 新增独立 UCI 段 `argon.wallpaper`，承载很少需要改动的设置
  （下载超时、宽高、刷新冷却、日志级别、壁纸投递方式、在线视频）。
  旧值若手工写在 `argon.@global[0]` 仍然生效。
- 配置页折叠展示，不影响主表单。
- **修掉了一个真问题**：原先用第二个 TypedSection 承载高级项时，LuCI 把
  主区块的 scope 解析成了 `wallpaper`，保存时两个 scope 的值整个互换
  （主区块的 `mode`、`primary` 等被写进了壁纸段，而壁纸段自己的值没落地）。
  现在高级项回到主区块，折叠改用 CSS（`:has()` + 标记）实现，
  **不再新建 UCI 段**，保存路径与上游完全一致。
- 高级项的值因此落在 `argon.@global[0]`，脚本的 `setting()` 也改为**先读主段**，
  模板读视频源同样走主段——两处必须一致，否则设置写了却读不到。
  `argon.wallpaper` 段不再由 uci-defaults 创建，但手工放在那里的值仍然被认。
- **保存链路已复核**：先前「保存不生效」的结论是**环境造成的误判**——本项目的
  无头 Chromium 里，LuCI 的保存对**未经改动的上游页面同样不生效**（弹窗为空、
  `uci changes` 为空）。在**真实浏览器**里复测：弹窗显示
  `Applying configuration changes…`，改动确实落盘
  （`argon.@global[0].get_timeout` 写入成功）。结构层面同样已确认：
  主区块的选项 id 重新归属 `argon.@global[0]`（`cbid.argon.cfgXXXXXX.*`），
  不再被解析到壁纸段。

### 自动投递的判定

- 判定所用的存储设备可以显式指定（`ARGON_STORAGE_DEVICE`），便于在挂载表
  不可信时调试，也让判定逻辑能脱离真机验证。
- 已补用例：裸 flash 与 UBI 走 `browser`，磁盘、loop 设备与未知设备走
  `router`（未知设备按稳妥处理，留在路由器）。

### 翻译

- 新增的 48 条文案已补进全部 15 个语言（`ar`、`de`、`es`、`fr`、`it`、
  `ja`、`ko`、`nl`、`pl`、`pt_BR`、`ru`、`tr`、`uk`、`vi`、`zh_Hans`、
  `zh_Hant`），每个语言的目录覆盖率为 186/186，无缺失。
- `po/templates/argon-config.pot` 与配置页实际用到的文案严格一致。
- **已知限制**：当前 LuCI（25.12-SNAPSHOT）的**前端没有 i18n 机制**——
  翻译函数原样返回原文，页面也不会去取任何目录文件；上游自带的译文在
  这套 LuCI 上同样译不出来。Lua 侧的语言包是好的（`lang=zh-cn` 时登录页
  显示「用户名 / 密码」）。因此这些译文要等前端 i18n 回来的 LuCI 才生效，
  文案本身（格式、覆盖、编译）已逐条校验。

### 壁纸投递方式

新增 `wallpaper_delivery`：`router`（路由器存储并提供，默认）/ `browser`
（浏览器直接向来源获取，路由器零写入）/ `auto`（按 overlay 底层设备判断，
裸 flash、UBI 与 NAND 走 browser，其余走 router）。
- 判定结果会随状态一起报给页面（`delivery`），在配置页的状态行里直接可见，
  真机上不必翻日志就能看出选了哪条；没有可写层时改看根挂载点。

### 在线视频背景

- 新增独立于图片的在线视频：`video_source`、`video_query`、`video_refresh`
  （默认一天）。路由器取回并保存，浏览器走局域网取。
- 只取**最小的合适变体**（16MB 上限），因为同一镜头源站提供多个尺寸，
  大变体会让浏览器每次访问都下载几十兆。
- 回复非视频（按文件头判断）一律拒绝。

### 部署注意

- **改 ACL 后必须重启 `rpcd`**：访问列表在 rpcd 启动时读取。
- **改 ucode 模板后必须重启 `rpcd`**：模板同样在启动时读取并缓存。



分支 `feature/base-v3.2.1-port`，尚未合并进 `master`。

### 暗色模式

暗色原先沿用上游的实心深色面，壁纸整个被盖住，和亮色的通透观感是两套皮肤。
现在暗色走与亮色同一套 patch：玻璃层挂到暗色选择器上，薄纱换成深色版本。

- `less/components/background.less`：`.argon-admin-glass()` 同时挂
  `:root[data-argon-mode="dark"]` 与 `prefers-color-scheme: dark` 两组选择器。
- `less/theme.less`：`background-color` 深色改为 `rgba(30, 30, 30, α)`；
  `patch-veil` 深色 `rgba(37, 37, 38, α)`（surface）；
  `menu-bg-color` 深色 `rgba(51, 51, 51, α)`（raised）；
  `patch-pane-bg` 深色 `rgba(37, 37, 38, α)`。

实机实测（VM，透明度 0.5）：暗色侧栏 `rgba(51,51,51,0.5)` + `blur(10px)`、
右栏 `rgba(37,37,38,0.5)`、`#maincontent` 透明、正文 `#ccc` 对比度 5.1–8.6；
引导气泡 `#252526`、主按钮 `#5a6cc5`、悬浮钮同色；OpenClash 子卡走暗色薄纱、主卡透明。
亮色一侧的数值与改动前一致。

参考设备（10.0.0.1）的亮色头部同样是透明底，本仓库保持与之一致，未做改动。

### 管理页头部去底色

管理页最上面那条实心底色（浅色是主色紫、深色是 `#1e1e1e`）已去掉，壁纸一直透到页面顶端。
头部文字不再用白色压在壁纸上，改用内容区的墨色。

- `less/theme.less`：`header-bg` 浅色深色都改为 `transparent`；
  `--header-bg-primary-bg` 保持 `transparent`（名字属配置 API，不动）；
  `header-color` 由 `var(--text-on-accent)` 改为 `var(--text-strong)`。
- `less/components/background.less`：`.main-right > header` 的注释同步。
- `tests/template-composition.test.js`：头部底色与文字色断言同步。

实测（VM，1440px 与 420px、亮暗两套）：头部与 `header::after` 底色均为 `rgba(0,0,0,0)`；
品牌字对比度亮色 7.7–8.2:1、深色 6.6–7.2:1，侧栏折叠按钮 6.8:1 起；
右上角外观切换图标最差 3.5:1（图形元素，过 3:1 线）；状态胶囊自带底色，不受影响。

### 可读性复检

在 VM 上逐页逐元素跑渲染像素对比度（明暗两套、30+ 页面、插件子页面与弹窗），修掉一批
"白字压在壁纸上"的问题：

- 暗色：把壁纸压暗 `brightness(0.45)`。半透明面板压在亮壁纸上会把浅色文字压到 2.4:1，
  压暗图片比加厚面板更省，也保住了通透感。
- 头部文字改用内容区墨色（`--text-strong`），头部底色随后整体去掉，详见上一节。
- 通用控件规则清掉了 LuCI 按钮与徽章的底色，白字因此浮在壁纸上：
  按钮、neutral 按钮、`.label`、页脚链接各自恢复底色或墨色。
- 品牌字与页脚链接改用 `patch-accent-ink`（浅色下加深、深色下提亮）。
- 接口卡标题恢复表面；警示标题加浅琥珀底。
- OpenClash：日志台保留深色终端底（级别标签与时间戳是按深色终端配色设计的），
  说明文字用墨色强调蓝，模式切换芯片恢复自己的底。
- 侧栏品牌字再压深一档（2.7:1 → 3.6:1）；深色下 neutral 按钮的标签跟随底色
  （2.98:1 → 4.79:1）。

### 仓库结构

- `5cf0d3a` 仓库改为 OpenWrt feed 布局：主题树整体移入 `luci-theme-argon/`，包内相对路径零改动；
  根目录只保留 feed 入口与仓库级文档；四个工作流改为在包目录内执行。
  修复 `feeds update` 时 `feeds/argon.tmp/info/.files-packageinfo.mk:1: *** target pattern contains no '%'`。

### 文档

- 重写仓库根 `README.md`：从运维手册改成项目说明书——先讲这是什么、界面长什么样、
  特性、兼容性，再给安装、结构、文档索引；补上徽章与目录，原来那张大差异表和升级流程改为指向专门文档。
- 新增 `docs/screenshots/`：本 fork 的实机界面截图（浅色 / 深色 / OpenClash / 新手引导）。
  上游 `Screenshots/` 里是上游的样子，不能代表本 fork 的观感。
- `luci-theme-argon/docs/FORK.md`：截图换成实机截图，仓库级文档索引收敛为指向根 README。
- 修掉三处失效的相对链接（`FORK.md` 的 patch-index、`DEVELOPMENT.md` 与 `DEVELOPMENT_ZH.md` 的 CI 工作流链接，
  后两处在上游文件内，带 patch 标记修改）。94 条相对链接全部可解析，patch 标记成对。

### 修复

- `61f047b` `root/etc/uci-defaults/30_luci-theme-argon`：默认值列表里的 patch 标记注释被当成选项名
  喂给 `uci set`，每次安装或升级报两次 `uci: Parse error`；循环内跳过 `#` 开头的行。
- `be42910` 翻译目录同步：壁纸源由 `wallhaven` 换成 `pexels` / `picsum` 之后，
  `po/templates/argon-config.pot` 与 16 个语言目录没有跟上。
- OpenClash 浮动层可读性：主题把 OpenClash 的 `--bg-white` / `--bg-gray` 整页改成透明之后，
  新手引导气泡、配置编辑器面板等浮层直接压在壁纸上，文字几乎读不出来。
  浮动层恢复不透明表面（浅色 `#fff`、深色 `#252526`）与常规文字色，页面本身的半透明观感不变。
  实机实测：浅色气泡底 `rgb(255, 255, 255)`、深色 `rgb(37, 37, 38)`，
  正文对比度浅色 6.4:1、深色 9.4:1（修复前底色为全透明）。
- 可读性专项排查（浅色 + 深色全站像素实测）：清晰度不靠文字阴影，改用「字本身更清楚」和
  「该有底色的地方给底色」两条路——侧栏菜单字 `#5f6368` → `#3c4043`，浮层恢复不透明表面，
  被通用按钮规则清掉底色的按钮恢复自己的底色。全站不引入任何 `text-shadow`，
  免得满屏文字像掉了层影子。
- OpenClash 悬浮按钮恢复 `--primary-color` 底色（通用按钮规则会清掉底色，白图标等于看不见）。
- 公告横幅拉满整行宽，滚动白字始终有渐变垫底，不再靠阴影救可读性。
- 侧栏菜单文字由 `#5f6368` 加深到 `#3c4043`：半透明侧栏压在壁纸深色块上时，
  原色对比度只有 2.1:1，加深后同一批菜单文字没有一段低于 2.5:1（中位 3.1）。
- 修正上一轮浮层修复的失效点：`.oc` 作用域用 `!important` 设了 `--bg-white` 等令牌，
  浮层上的覆盖没有 `!important` 时会被压掉，配置编辑器与下拉面板其实一直是透明的；
  补上 `!important` 后，配置编辑器浅色 `#fff`、深色 `#252526`，下拉面板同理。
- 引导窗口按钮字看不清：通用控件规则 `button { background-color: transparent !important }`
  把插件自己的按钮底色一起清掉了，主按钮只剩白字压在白卡片上。
  引导主按钮恢复 `--primary-button-bg` 底色（浅色 `#596cd9`），其余按钮恢复 `--bg-white` 底色。
- 侧栏当前项（`Network` / `Services`）恢复 Argon 本来的主色胶囊：
  它也是 `<button>`，底色被通用规则清掉后只剩白字，实测背景只有壁纸色。
- 实测（VM，浅色 / 深色）：引导气泡 `rgb(255,255,255)` / `rgb(37,37,38)`；
  引导主按钮 `rgb(89,108,217)` + 白字；侧栏当前项 `rgb(89,108,217)` + 白字；
  配置编辑器与下拉面板同上；悬浮按钮 `rgb(94,114,228)` / `rgb(90,108,197)`；
  页面卡片仍为透明、`sub-card` 仍是 50% 薄纱，壁纸照旧可见。
- JS 用例 102/102 通过；SDK 重新出包并替换安装，VM 上的 `admin.css` 与本地一致。

### 观感

- `be42910` 浅色结构与深色取值对齐参考实机：侧栏与右栏用薄纱并模糊，内容面板与 `#maincontent`
  透明不模糊；深色 `--background-color` 为 `#1e1e1e`、`text-strong` 为 `#ccc`；
  新增 `patch-veil` / `patch-pane-bg` / `menu-bg-color` 令牌。
- `61f047b` 剩余不透明表面适配：OpenClash（`--oc-surface` 一族整页透明或薄纱）、nftables、logs、
  repokeys、package-manager、passwall、`#view > .spinning`；实时信息折线图用 `!important`
  覆盖 LuCI 视图内联的 `background:#fff`。全站约 90 个页面扫描，纯白块 386 → 0，浅色与深色均为 0。

### 基线

- `c4aafd1` 以上游 `18aebbe` 为基线重新移植二次开发 patch。此前 fork 的旧提交（`6324904` 及更早）
  不再作为基线依据。

### 验证

- JS 测试 102/102 通过。
- Python 测试 84 例：翻译词条不一致一项已修；`update_rpc` 计时用例（3.9s > 3s）在上游 `18aebbe`
  上同样失败，属 2 核机器性能，非本仓库引入。
- SDK 构建出 `luci-theme-argon 3.2.1-r20261208`、`luci-app-argon-config 3.2.1-r20261208`。
- 虚拟机 2.4.3 → 3.2.1 升级成功：配置迁移正确（`use_api_key` → `legacy_wallpaper_api_key`，
  补 `main_background` / `main_glass`），5 个 ubus 对象正常，壁纸四来源行为符合预期。
- `feeds update argon` 正常扫到两个包，`feeds install luci-theme-argon luci-app-argon-config` 成功。
