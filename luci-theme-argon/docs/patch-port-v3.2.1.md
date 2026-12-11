# Argon 二次开发基线更新报告（上游 v3.2.1 → 重新打 patch）

> 生成时间：2026-12-11
> 分支：`feature/base-v3.2.1-port`
> 原则：**非审美以上游为主；审美（管理页壁纸 + 半透明）以运行设备 `10.0.0.1` 的实际效果为准。**
> 设备只做了只读快照（`cat` / `ls` / SFTP 下载），**未做任何写入**。

---

## 一、基线与来源

| 项目 | 内容 |
| --- | --- |
| 上游仓库 | `jerrykuku/luci-theme-argon` @ `18aebbe`（v3.2.1 之后的修复提交） |
| 二次开发仓库 | `sunowsir/luci-theme-argon`，patch 来源提交 `a7d8c91`（回退后的内容） |
| 设备快照 | OpenWrt 25.12-SNAPSHOT x86/64，主题文件与 `a7d8c91` 完全一致 |
| 设备配置 | `mode light`、`online_wallpaper picsum`、`reso 2560x1440`、`get_timeout 30`、`transparency 0.5`、`blur 10` |
| 设备运行态 | `/www/luci-static/argon/img/bg.jpg`（本地缓存图）、`/var/run/argon_running_bg.url` |

**仓库结构**：包目录 `luci-theme-argon/` 内与上游一致——`Makefile` 在包目录根，`compat/luci-app-argon-config/` 为上游的空兼容包；
仓库根目录只做 feed 入口（feed 扫描器要求 Makefile 位于子目录）；
二次开发原有的 `luci-theme-argon/`、`luci-app-argon-config/`、`LICENSE.luci-*` 目录已删除，
自带截图移入 `Screenshots/`，自带说明移入 `docs/FORK.md`。

### patch 的定位方法

1. 两库历史在 `98478b7`(2024-12-22) 分叉；二次开发仓库 2025-01-15 改为 monorepo。
2. 以文件内容树逐提交比对上游历史，二次开发主题树与上游 `7aba78c`(2026-02-03) 差异最小，
   即**上游基线 ≈ 2026-02-03**；之后 2025-04 ~ 2026-04 的提交全部是自有改动。
3. 配置程序树与 `jerrykuku/luci-app-argon-config@2ddae59` 仅差 1 处（新增 pexels / picsum）。
4. 自有改动全部带 `/* patch: ... by sun.wang */` 标记，逐条迁移；最终以**设备上的编译产物**
   （`cascade.css` / `dark.css`）反向核对每一条声明的最终取值。

---

## 二、patch 条目 → 新基线落点

### A. 变量与配色（`less/theme.less`）

| 原 patch | 新基线落点 | 设备核对 |
| --- | --- | --- |
| `--background-color` → `rgba(244,245,247,var(--blur-opacity))` | 调色板 `background-color` | 一致 |
| `--menu-bg-color` → 同上 | 旧变量别名块 | 一致 |
| 新增 `--header-bg-primary-bg: rgba(255,255,255,0)`，头部用它 | 新增同名变量 + `header-bg: var(--header-bg-primary-bg), @neutral-900` | 浅色透明 / 深色 `#1e1e1e`，与设备一致 |
| （新增）控件文字 `black` | 新增调色板角色 `patch-control-text: #000, @neutral-350` | 浅色纯黑，与设备一致；深色取 `#ccc`，与设备 `dark.css` 一致 |
| 删除 `.ifacebox` / `.ifacebox-head` 底色 | `iface-body-bg` / `iface-head-bg` → `transparent` | 一致 |

### B. 布局与玻璃（`less/layout.less`、`less/components/background.less`）

| 原 patch | 新基线落点 | 说明 |
| --- | --- | --- |
| `.main` 背景图相关属性 | — | 上游已用固定定位壁纸层承载，**已被覆盖** |
| `.main-left` / `.main-right` 加 `backdrop-filter` + `--menu-bg-color` | `layout.less` 同名规则 | 与设备编译产物逐字一致 |
| 上游可读性下限 `--wallpaper-alpha-floor` | `--wallpaper-surface-alpha: var(--blur-opacity)` | 设备观感是 0.5 透明度 |
| 上游玻璃层含 `.modal` / `.alert-message` / `footer` | 仅保留侧边栏与内容面板 | 设备上弹窗、提示为不透明，页脚无底色 |
| 上游 `#maincontent` 令牌改写为玻璃色 | 去掉该改写 | 设备上未打 patch 的表面保持不透明 |

### C. 表单与控件

| 原 patch | 新基线落点 |
| --- | --- |
| `.btn, button, select, input, .cbi-dropdown`：`color: black` + `background-color: transparent !important` | `components/foundation.less`（颜色改用 `var(--patch-control-text)`） |
| `.cbi-input-textarea` 去 `min-height`、文字、边框、底色 | `components/outputs.less` |
| `textarea` 透明、去边框 | `normalize.less` |
| `input[type=checkbox]:checked` 底色 `!important` | `normalize.less`（`var(--accent-fill) !important`） |
| `pre` 透明 | `normalize.less` |
| `.cbi-dynlist` 三处文字 | `components/lists.less` |
| `.cbi-dropdown>.more / li[placeholder]` 文字 | — 新基线无此规则，且元素本身 `display:none`，**空操作** |
| `::placeholder` → `var(--gray)` | — 新基线 `--placeholder-color` 已等于 `--gray`，**空操作** |

### D. 卡片 / 表格 / 斑马纹

`.cbi-section`（含上游新增的 `.native-page-card()`）、`.table .table-titles th`、表格标题行、
`.cbi-section-table-row`、斑马纹、`.cbi-section[id] …:nth-of-type(4n+3)`、`.cbi-tabcontainer>.cbi-value:nth-of-type(2n)`、
`.tr[data-title]::before`、`.cbi-rowstyle-1/2`、`.cbi-section .cbi-section-remove:nth-of-type(2n)`（上游新增同族规则）、
移动端 `::before`、`.ifacebadge` —— 全部按原 patch 删除底色，落在
`components/sections.less`、`components/tables.less`、`components/forms.less`、`components/network.less`、`responsive.less`。

### E. 标签页 / 按钮 / 进度条

| 原 patch | 新基线落点 | 备注 |
| --- | --- | --- |
| `.tabs` 底色 → `var(--background-color)` | `components/tabs.less` | 一致 |
| `.tabs li[class~="active"]` / `.tabs li:hover` | **未改** | 设备上这两处仍是 `#e4e9ee`，原 patch 本就没动 |
| `.cbi-tabmenu` 去 padding、加圆角 + 底色 `!important`；`li` 去底色；滚动条改色；`li:hover`、`li[class~="cbi-tab"]` → `var(--background-color)` | `components/tabs.less` | 一致 |
| `li#tool_label.tool_label { padding: 0 !important; }` | `components/tabs.less` | dockerman 标签页 |
| `.cbi-progressbar` 底色 | `components/overlays.less`（上游轨道在 `&::before`） | 一致 |
| 按钮四组底色 `!important` | `components/buttons.less` | 保留上游 `--button-bg` / `--negative-bg` 语义 |

### F. 页面适配

| 原 patch | 新基线落点 | 备注 |
| --- | --- | --- |
| crontab textarea | `pages/crontab.less` | 原 `color: dark` 不是合法 CSS 关键字（浏览器忽略，实际继承 `#32325d`），现用 `--text-strong`，取值相同 |
| 网络诊断 `.cbi-section` / `.td` 底色 | `pages/diagnostics.less` | 一致 |
| OpenClash `.oc` 一族透明 | `pages/openclash.less` 末尾 | `.oc` 只存在于该页面，作用域化后观感一致 |
| CodeMirror 透明、`.td .cbi-button` 紧凑 | `less/admin.less` 末尾（全局） | 设备上是全局生效，故保持全局 |
| 删除 `.oc .core-main-controls` 居中 | — | 上游已无此规则，**空操作** |

### G. 壁纸（前后端）

| 原 patch | 新基线落点 |
| --- | --- |
| 在线壁纸改读本地缓存文件 | `ucode/template/themes/argon/login_background.ut`：返回本地路径时直接使用，远程地址仍按上游逻辑校验 |
| 本地图片/视频随机选择、视频控件 | — 上游 `login_background.ut` 已实现，**已被覆盖** |
| 壁纸脚本重写 | `root/usr/libexec/rpcd/luci.argon_wallpaper`：以上游脚本为骨架（POSIX sh、缓存/锁/RPC 语义），合入下述三项 |
| 壁纸来源 | 新增 `pexels`、`picsum`，去除 `wallhaven`；Bing/Unsplash 取图逻辑沿用二次开发脚本（含 `uhd=1`、分辨率改写、Unsplash 内置 client） |
| **预缓存** | 取到地址后先 `curl` 下载到 `/www/luci-static/argon/img/bg.jpg`，并把该地址记入 `/var/run/argon_running_bg.url`；`get_cached_url` 在本地副本存在时返回 `/luci-static/argon/img/bg.jpg` |
| 刷新周期 | 上游 12 小时 → 1 小时（与设备一致） |
| 取图失败 | 上游清空缓存；预缓存下保留旧地址与本地副本（与设备一致） |

### H. 配套改动

| 内容 | 原因 |
| --- | --- |
| `root/etc/config/argon`：`main_background '1'`；uci-defaults 默认值补 `main_background 1` / `main_glass 1` | 上游默认关闭管理页壁纸；升级保留旧 conffile 时新选项缺失会导致壁纸消失 |
| `Makefile`：`LUCI_DEPENDS` 追加 `+curl` | 脚本改用 curl 取图与下载 |
| `htdocs/luci-static/resources/view/argon-config.js`：壁纸源 `wallhaven` → `pexels` + `picsum` | 原 patch |
| 测试 | `tests/wallpaper-rpc.test.js` 按新脚本重写（7 例）；`theme-behavior` / `template-composition` 中与 patch 冲突的断言同步更新 |

---

## 三、语义适配说明

1. **深浅色**：旧基线是「浅色文件 + `dark.css`」两份；新基线是令牌双值。
   patch 里「浅色黑字 / 深色白字」落到 `--patch-control-text`（`#000` / `#ccc`），与设备两套样式取值一致。
2. **`color: dark`**：不是合法 CSS 关键字，浏览器直接忽略，实际继承 `--gray-dark`（`#32325d`），故改用等值的 `--text-strong`。
3. **卡片底色**：新基线统一到 `--surface-color`，且壁纸模式会自动玻璃化；patch 要求「完全透明」，因此按原 patch 删除该声明，
   同时去掉上游在 `#maincontent` 上的玻璃令牌改写，避免未打 patch 的表面（弹窗、提示、上下移按钮等）变成半透明。
4. **Bing 地址改写**：二次开发脚本的 `sed` 会把 `w=3840` 改成 `2560`（丢掉参数名），本次保留参数名（`w=2560&h=1440`），
   取图结果不变且参数合法。

---

## 四、验证

- `lessc 4.9.1` 编译 `base.less` / `admin.less` / `cascade.less` 通过，产物已回填 `htdocs/luci-static/argon/css/`。
- 与上游基线逐文件比对，差异仅限 patch 落点与编译产物。
- 壁纸脚本：`sh -n` 语法检查通过；本地 mock（uci / jsonfilter / curl）冒烟通过——
  冷启动、命中缓存、切换来源、失败保留、pexels、unsplash 六条路径均符合预期。
- 上游测试套件：102 例中 79 例通过；其余 23 例全部因本机缺少 `ucode` 解释器而无法运行（`spawnSync ucode ENOENT`），
  **无任何断言失败**。CI 环境具备 `ucode` 时可完整运行。
- 设备：只读快照比对——`.main-left` / `.main-right` / `.cbi-tabmenu` / `.cbi-input-textarea` / `#syslog` /
  `h2` / `pre` / 斑马纹 / 按钮组 / crontab / 诊断页等 patch 声明与设备编译产物逐条一致。

## 五、遗留

1. 设备上 `.cbi-rowstyle-2 .cbi-button-up/down` 为不透明白底（`#fff !important`）；新基线该规则用 `--surface-color`，
   已随「去掉玻璃令牌改写」恢复为不透明，取值一致。
2. 深色模式：patch 的通透规则同样生效，文字取 `--patch-control-text` 的深色值 `#ccc`；
   面板底色沿用上游的深色玻璃色（设备深色为浅灰薄纱 + 黑字，未复刻）。
3. 预缓存副本与来源的对应关系靠 `/var/run/argon_running_bg.url` 记录；切换来源后首次页面可能短暂显示旧图，
   后台刷新完成后即为新图（与设备行为一致）。

---

## 六、标记约定

全部改动按统一标记注释：`patch: <add|modify|delete> by sun.wang begin/end`，
删除单条声明时用单行 `patch: delete by sun.wang`；定界符随语言而定
（LESS / CSS / JS / ucode 用 `/* */`，shell / Makefile / UCI 配置用 `#`）。
标记位置一览与下次升级的做法见 [`patch-index.md`](patch-index.md)。
