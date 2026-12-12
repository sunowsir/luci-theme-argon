# 贡献约定

本仓库是 [jerrykuku/luci-theme-argon](https://github.com/jerrykuku/luci-theme-argon) 的二次开发 fork。
提交前先读 [`luci-theme-argon/docs/patch-index.md`](luci-theme-argon/docs/patch-index.md)。

## 范围

- 只改主题包（`luci-theme-argon/`）与仓库级文档。
- 不改 OpenWrt / LuCI 代码。确实需要时，在 OpenWrt 侧单独打 patch，不进本仓库。
- 非审美问题以上游为准；保留的只有「管理页壁纸」与「半透明观感」两类改动。

## patch 标记

对上游文件的每一处改动都要带标记，注释定界符随宿主语言而定：

| 文件类型 | 定界符 |
| --- | --- |
| LESS / CSS / JS / ucode 模板 | `/* patch: … */` |
| shell / Makefile / UCI 配置 / gettext 目录 | `# patch: …` |
| Markdown | `<!-- patch: … -->` |

| 动作 | 写法 |
| --- | --- |
| 新增一段 | `patch: add by sun.wang begin` … `patch: add by sun.wang end` |
| 修改一段 | `patch: modify by sun.wang begin` … `patch: modify by sun.wang end` |
| 删除一条声明 | `patch: delete by sun.wang`（单行，留在被删声明的位置） |

细则：`begin` / `end` 成对且各自独占一行；标记行内不写说明文字；标记之外的上游代码不动；
改完把条目补进 `luci-theme-argon/docs/patch-index.md`。

## 提交前自检

```
cd luci-theme-argon
sh tools/build-theme-assets.sh                              # 重新编译 LESS
node --test tests/                                          # Node 用例
UCODE_BIN=/path/to/ucode sh .github/scripts/check_theme.sh  # 与 CI 一致的完整检查
```

- 改了壁纸源或 `po/`：同步 `po/templates/argon-config.pot` 与全部语言目录，并跑翻译检查。
- 改了观感：浅色与深色各扫一遍主要页面，确认没有新出现的纯白块。
- 改了包结构或依赖：用 SDK 或固件树实际构建一次，必要时在虚拟机上做升级安装。

## 提交信息

- 一条提交只做一件事；标题用英文祈使句，与现有提交保持一致。
- 正文写清动机与验证方式；涉及上游文件的改动，注明对应的 patch 标记位置。

## 与上游同步

升级基线的流程见 [`docs/UPGRADE.md`](docs/UPGRADE.md)。上游已经实现的 patch 直接删掉标记，
不要在 fork 里留重复实现。

## 问题反馈

- 主题自身的问题（壁纸、半透明、配置页）：提在本仓库。
- 与二次开发无关的上游问题：提到上游仓库，避免在 fork 里堆叠补丁。
