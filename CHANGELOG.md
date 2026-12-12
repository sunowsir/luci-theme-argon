# 变更记录

本文件记录**本仓库相对上游基线**的改动。上游自身的发布说明在
`luci-theme-argon/RELEASE.md`、`luci-theme-argon/RELEASE_ZH.md`。

## [未发布] 基线 v3.2.1（上游 `18aebbe`）

分支 `feature/base-v3.2.1-port`，尚未合并进 `master`。

### 仓库结构

- `5cf0d3a` 仓库改为 OpenWrt feed 布局：主题树整体移入 `luci-theme-argon/`，包内相对路径零改动；
  根目录只保留 feed 入口与仓库级文档；四个工作流改为在包目录内执行。
  修复 `feeds update` 时 `feeds/argon.tmp/info/.files-packageinfo.mk:1: *** target pattern contains no '%'`。

### 修复

- `61f047b` `root/etc/uci-defaults/30_luci-theme-argon`：默认值列表里的 patch 标记注释被当成选项名
  喂给 `uci set`，每次安装或升级报两次 `uci: Parse error`；循环内跳过 `#` 开头的行。
- `be42910` 翻译目录同步：壁纸源由 `wallhaven` 换成 `pexels` / `picsum` 之后，
  `po/templates/argon-config.pot` 与 16 个语言目录没有跟上。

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
