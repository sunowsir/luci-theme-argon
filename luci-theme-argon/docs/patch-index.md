# Patch 标记索引

> 目的：下次升级上游基线时，能一眼找出全部二次开发改动，逐条重新落到新代码上。

## 一、标记约定

所有二次开发改动都带统一标记，注释定界符随宿主语言而定：

| 动作 | 写法 |
| --- | --- |
| 新增一段 | `patch: add by sun.wang begin` … `patch: add by sun.wang end` |
| 修改一段 | `patch: modify by sun.wang begin` … `patch: modify by sun.wang end` |
| 删除一条声明 | `patch: delete by sun.wang`（单行，留在被删声明的位置） |

| 文件类型 | 定界符 |
| --- | --- |
| LESS / CSS / JS / ucode 模板 | `/* patch: … */` |
| shell / Makefile / UCI 配置 / gettext 目录 | `# patch: …` |
| Markdown（README 等） | `<!-- patch: … -->` |

约定细则：

1. `begin` / `end` 必须成对，且各自独占一行，标记行内不写说明文字（说明另起注释行）。
2. 删除声明时保留 `patch: delete by sun.wang`，让删除点在 diff 里可见。
3. 标记随 LESS 编译进入 `htdocs/luci-static/argon/css/*.css`，产物里也能直接定位。
4. 不改动标记之外的任何上游代码。

一条命令列出全部标记位置：

```sh
grep -rn 'patch: .* by sun\.wang' less root ucode htdocs/luci-static/resources tests Makefile README.md README_ZH.md
```

## 二、标记位置一览

| 文件 | 动作 | 改动内容 |
| --- | --- | --- |
| `less/theme.less` | modify ×9 / add ×1 / delete ×1 | 页面底色与菜单底色改为半透明薄纱，浅色用 `rgba(244,245,247,α)`、深色用 `rgba(30,30,30,α)`；头部彻底去底色（`header-bg` 浅色深色都为透明，`--header-bg-primary-bg` 保留为透明，名字属配置 API 不动）；新增 `patch-control-text`、`patch-veil`、`patch-pane-bg`、`patch-accent-ink` 令牌（薄纱两种模式各一套，深色跟随上游壁纸配色 surface / raised；强调色墨值在浅色下加深、深色下提亮）；头部文字色由 `var(--text-on-accent)` 改为 `var(--text-strong)`（白字压浅壁纸读不清）；接口卡标题恢复表面；警示标题加浅琥珀底；侧栏文字 `menu-color` 由 `#5f6368` 加深到 `#3c4043`（半透明侧栏压壁纸时原色只有 2:1，改用加深的字色而不是文字阴影来提清晰度）；`text-strong` 深色改 `#ccc`；删除旧的 `--menu-bg-color` 覆盖 |
| `less/layout.less` | modify ×2 / add ×1 / delete | `.main-left` 用 `--menu-bg-color`、`.main-right` 用 `--patch-pane-bg`，并加 `backdrop-filter`；`#view > .spinning` 加载浮层去底色；侧栏当前项恢复主色胶囊（`background-color: var(--accent-fill) !important`）——通用控件规则会清掉按钮底色，Argon 本来的主色块被冲掉后只剩白字压在壁纸上 |
| `less/components/background.less` | modify ×4 / add ×2 | 去掉可读性下限；玻璃层改为「侧边栏 + 右栏用薄纱并模糊、内容面板与 `#maincontent` 透明不模糊」（与设备一致）；玻璃层收进 `.argon-admin-glass()`，浅色与深色两套选择器都挂上，暗色同样透出壁纸；暗色下把壁纸本身压暗（`brightness(0.45)`），否则亮壁纸配半透明面板会把浅色文字压没；`.main-right > header` 的注释同步（头部改为透明底，不再自称不透明） |
| `less/components/foundation.less` | modify / add | 控件文字色；控件底色 `transparent !important` |
| `less/components/sections.less` | delete ×2 / add | 卡片（含 `.native-page-card()`）去底色；`.cbi-section p` 加圆角 |
| `less/components/tables.less` | delete ×4 | 表头、标题行、`.cbi-section-table-row`、斑马纹去底色 |
| `less/components/forms.less` | delete ×5 | 行条纹、`.cbi-rowstyle-1/2`、`.tr[data-title]::before` 去底色 |
| `less/components/lists.less` | modify ×3 | `.cbi-dynlist` 三处文字色 |
| `less/components/outputs.less` | modify / delete | `.cbi-input-textarea` 透明与去 `min-height`；`#syslog` 透明 |
| `less/components/overlays.less` | modify | 进度条轨道底色改用 `--patch-veil`（两种模式都保留薄纱） |
| `less/components/network.less` | delete / modify | `.ifacebadge` 去底色；状态表徽标用 `--patch-veil` |
| `less/components/buttons.less` | modify ×4 | 中性 / 主色 / 浅蓝 / 危险四组底色加 `!important` |
| `less/components/tabs.less` | modify ×5 / delete ×2 / add | `.tabs` 与 `.cbi-tabmenu` 底色、滚动条、悬停改用 `--patch-veil`；`li#tool_label` 紧凑 |
| `less/normalize.less` | modify ×2 / delete ×2 / add ×2 | `h2` / `h3` 去底色；`pre`、`textarea` 透明；复选框底色 `!important`；`div[style*="width:100%"]` 规则 |
| `less/pages/crontab.less` | modify | 计划任务文本域透明 |
| `less/pages/diagnostics.less` | delete ×2 | 诊断页区块与单元格去底色 |
| `less/pages/openclash.less` | add | OpenClash `.oc` 一族透明；`--oc-surface` / `--oc-surface-muted` / `--oc-control-bg` 改为透明或薄纱（整页生效，覆盖 OpenClash 自带 CSS 的 `--bg-white` / `--bg-gray` / `--bg-light`）；浮动层例外：新手引导 `.oc.guide-tour`、主题面板、配置编辑器、下拉列表与气泡等恢复不透明表面与常规文字色（变量覆盖必须带 `!important`，否则被 `.oc` 作用域的 `!important` 压掉）；悬浮按钮恢复 `--primary-color` 底色（主题的通用按钮规则会清掉底色，白图标压在壁纸上等于看不见）；引导窗口的主按钮恢复 `--primary-button-bg` 底色（白字配透明底＝看不见）；公告横幅拉满整行宽，滚动文字始终压在渐变上，不需要阴影 |
| `less/admin.less` | add | 全局表格按钮紧凑化、CodeMirror 透明 |
| `less/responsive.less` | delete | 移动端 `::before` 去底色 |
| `root/etc/config/argon` | modify | `main_background` 默认开启 |
| `root/etc/uci-defaults/30_luci-theme-argon` | modify / add | 升级时补 `main_background` / `main_glass` 默认值；默认值列表带 patch 标记注释，循环里跳过注释行（否则每次安装报 `uci: Parse error`） |
| `root/usr/libexec/rpcd/luci.argon_wallpaper` | modify ×6 | 壁纸来源、分辨率、预缓存、返回本地路径、刷新周期、失败保留 |
| `ucode/template/themes/argon/login_background.ut` | modify | 在线壁纸直接使用路由器预缓存的本地图片 |
| `htdocs/luci-static/resources/view/argon-config.js` | modify | 壁纸源 `wallhaven` → `pexels` + `picsum` |
| `po/templates/argon-config.pot`、`po/*/argon-config.po`（16 种语言） | modify ×2 / delete | 词条同步：`Wallhaven` 删除，新增 `Pexels`、`Picsum`（专有名词不翻译） |
| `Makefile` | modify | `LUCI_DEPENDS` 追加 `+curl` |
| `less/pages/realtime.less` | modify | 折线图绘图区改透明（`!important` 覆盖 LuCI 视图内联的 `background:#fff`） |
| `less/pages/nftables.less` | delete ×6 | 链容器、链标题、表头、单元格、斑马行、规则徽标去底色 |
| `less/pages/logs.less` | delete | `#syslog` 文本域去底色 |
| `less/pages/repokeys.less` | delete | 仓库密钥文本域去底色 |
| `less/pages/package-manager.less` | delete | `.controls` 工具条去底色 |
| `less/pages/passwall.less` | delete | `.lv-dropdown-display` 下拉显示框去底色 |
| `tests/wallpaper-rpc.test.js` | modify | 按新脚本重写的用例 |
| `tests/theme-behavior.test.js` | modify | 取图失败时继续提供已缓存图片 |
| `tests/template-composition.test.js` | modify | 头部底色与文字色断言改为 patch 后的取值（`--header-bg` / `--header-bg-primary-bg` 为透明，`--header-color` 跟随 `--text-strong`），并断言深浅两种外观都不再声明头部底色 |
| `README.md`、`README_ZH.md` | add | 文件顶部加入二次开发声明，指向 `docs/FORK.md`、`docs/patch-index.md` 与仓库根 `README.md` |

## 三、下次升级的做法

1. `git fetch upstream && git diff <旧基线>..<新基线> --stat`，看上游动了哪些文件。
2. `grep -rn 'patch: .* by sun\.wang' …` 列出全部标记，逐条判断是否仍需保留：
   上游已实现的（本次有 4 条：`main` 背景属性、`::placeholder`、`.cbi-dropdown>.more`、本地媒体选择）直接删掉标记。
3. 上游重构导致选择器或令牌变化的，按 [`patch-port-v3.2.1.md`](patch-port-v3.2.1.md) 的映射思路重新落点。
4. 落完后跑 `lessc`（`sh tools/build-theme-assets.sh`）与 `node --test tests/`；
   再用只读方式取设备上的 CSS 核对 patch 声明的最终取值。
