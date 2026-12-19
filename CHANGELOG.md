# 变更记录

本文件记录**本仓库相对上游基线**的改动。上游自身的发布说明在
`luci-theme-argon/RELEASE.md`、`luci-theme-argon/RELEASE_ZH.md`。

## [未发布] 基线 v3.2.1（上游 `18aebbe`）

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
