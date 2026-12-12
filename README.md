# luci-theme-argon（sunowsir 二次开发版）

> fork 自 [jerrykuku/luci-theme-argon](https://github.com/jerrykuku/luci-theme-argon)，基线 **v3.2.1（`18aebbe`）**。
> 许可与署名见 [LICENSE](LICENSE) 与 [NOTICE](NOTICE)。

在上游最新代码之上只保留两件事：**管理页壁纸**与**半透明观感**。
配置页、更新、品牌、构建与测试一律以上游为准；逐条改动见
[`luci-theme-argon/docs/patch-index.md`](luci-theme-argon/docs/patch-index.md)。

## 快速使用（OpenWrt feed）

写进 `feeds.conf.default`：

```
src-git argon https://github.com/sunowsir/luci-theme-argon.git;master
```

```
./scripts/feeds update argon
./scripts/feeds install luci-theme-argon luci-app-argon-config
```

- 全新安装只需要 `luci-theme-argon`；`luci-app-argon-config` 是上游的空兼容包，给装了旧独立配置插件的机器升级用。
- 当前基线移植在分支 `feature/base-v3.2.1-port`，尚未合并进 `master`。合并前请把 feed 行的分支写成 `feature/base-v3.2.1-port`。
- 包版本沿用上游：`luci-theme-argon 3.2.1`（`PKG_RELEASE 20261208`），不改版本号，便于和上游对照。

## 仓库结构

| 路径 | 内容 |
| --- | --- |
| `luci-theme-argon/` | 主题包本体，目录内即上游布局（`Makefile` 在包目录根），测试、构建工具、CI 脚本与文档都在里面 |
| `luci-theme-argon/compat/luci-app-argon-config/` | 上游的空兼容包，未改动 |
| `.github/workflows/` | CI 工作流，步骤在 `luci-theme-argon/` 内执行 |
| `docs/UPGRADE.md` | 升级上游基线的流程 |
| `README.md` / `NOTICE` / `CHANGELOG.md` / `CONTRIBUTING.md` / `LICENSE` | 仓库级说明、署名、变更记录、贡献约定、许可 |

## 为什么主题不放在仓库根目录

OpenWrt 的 feed 扫描器（`include/scan.mk`）用 `sed 's#/Makefile:.*##'` 去掉 Makefile 路径后缀，
包的 `Makefile` 必须位于 feed 根目录的**子目录**里。仓库根目录直接放 `Makefile` 时这一行剥不掉，
生成的 `feeds/<name>.tmp/info/.files-packageinfo.mk` 第一行会带上冒号，make 报：

```
feeds/argon.tmp/info/.files-packageinfo.mk:1: *** target pattern contains no '%'.  Stop.
```

包名取自包目录名，所以目录名必须是 `luci-theme-argon`。包内相对路径与上游一致，上游的构建脚本和测试不需要改。

## 与上游的差异（摘要）

| 方面 | 上游 | 本仓库 |
| --- | --- | --- |
| 管理页壁纸 | 默认关闭 | `main_background` 默认开启，管理页与登录页共用一张图 |
| 壁纸来源 | Bing / Unsplash / Wallhaven | Bing / Unsplash / Pexels / Picsum（去掉 Wallhaven） |
| 壁纸取图 | 浏览器直接访问远程地址 | 路由器预缓存到 `/www/luci-static/argon/img/bg.jpg`，浏览器读本地；失败保留旧图，每小时刷新 |
| 新增配置项 | — | `get_timeout`、`reso_x`、`reso_y`（仅脚本读取，配置页未暴露） |
| 浅色观感 | 右栏透明、内容面板白色玻璃 | 侧栏与右栏用薄纱并模糊，内容面板与 `#maincontent` 透明不模糊（与参考实机一致） |
| 深色取值 | 上游默认 | `--background-color` `#1e1e1e`、`text-strong` `#ccc`，新增 `patch-veil` / `patch-pane-bg` / `menu-bg-color` 令牌 |
| 不透明表面 | 部分页面仍是白底 | OpenClash、nftables、logs、repokeys、package-manager、passwall、实时信息折线图等改为透明或薄纱 |
| 翻译目录 | 含 `Wallhaven` | 同步为 `Pexels` / `Picsum`（`pot` 与 16 个语言目录） |
| uci-defaults | — | 修掉 patch 标记注释被当成选项名导致的 `uci: Parse error` |
| 仓库布局 | `Makefile` 在仓库根 | 主题树移入 `luci-theme-argon/`，根目录只做 feed 入口 |

完整清单：[`luci-theme-argon/docs/FORK.md`](luci-theme-argon/docs/FORK.md)、
[`luci-theme-argon/docs/patch-index.md`](luci-theme-argon/docs/patch-index.md)、
[`luci-theme-argon/docs/patch-port-v3.2.1.md`](luci-theme-argon/docs/patch-port-v3.2.1.md)。

## 升级上游基线

流程见 [`docs/UPGRADE.md`](docs/UPGRADE.md)。原则只有一条：只重放带 `patch: … by sun.wang` 标记的改动，
上游已经实现的就删掉标记，不在 fork 里堆叠重复实现。

## 开发与测试

```
cd luci-theme-argon
sh tools/build-theme-assets.sh                              # 重新编译 LESS
node --test tests/                                          # Node 用例
UCODE_BIN=/path/to/ucode sh .github/scripts/check_theme.sh  # 与 CI 一致的完整检查
```

构建包：在 SDK 或固件树里 `make package/luci-theme-argon/compile V=s`。
上游的开发文档（构建、发布、更新源）见
[`luci-theme-argon/docs/DEVELOPMENT.md`](luci-theme-argon/docs/DEVELOPMENT.md)、
[`DEVELOPMENT_ZH.md`](luci-theme-argon/docs/DEVELOPMENT_ZH.md)。

## 文档索引

仓库级：

- [`README.md`](README.md)：本文件
- [`NOTICE`](NOTICE)：上游署名与修改说明
- [`CHANGELOG.md`](CHANGELOG.md)：相对上游基线的变更记录
- [`CONTRIBUTING.md`](CONTRIBUTING.md)：范围、patch 标记、提交前自检
- [`docs/UPGRADE.md`](docs/UPGRADE.md)：升级上游基线

包内：

- [`luci-theme-argon/README.md`](luci-theme-argon/README.md)、[`README_ZH.md`](luci-theme-argon/README_ZH.md)：上游主题说明
- [`luci-theme-argon/docs/FORK.md`](luci-theme-argon/docs/FORK.md)：二次开发说明
- [`luci-theme-argon/docs/patch-index.md`](luci-theme-argon/docs/patch-index.md)：patch 标记索引
- [`luci-theme-argon/docs/patch-port-v3.2.1.md`](luci-theme-argon/docs/patch-port-v3.2.1.md)：基线移植映射

## 许可与署名

- 许可：Apache License 2.0，与上游一致；[`LICENSE`](LICENSE) 与上游逐字节相同。
- 上游的版权声明与许可条款全部保留；本仓库的修改由 sunowsir 完成，详见 [`NOTICE`](NOTICE)。
- 对上游文件的每一处改动都带 `patch: … by sun.wang` 标记，再次升级时可以逐条核对。

## 已知问题与范围边界

- 只改主题包，不改 OpenWrt / LuCI 代码；确实需要时在 OpenWrt 侧单独打 patch，不进本仓库。
- 「状态 → 概览」视图加载失败来自 LuCI 核心 `protocol/wwan.js` 404，上游同样存在，本仓库不处理。
- 主题 README 里仍提到 Wallhaven，属上游文档未改。
- 内容面板圆角为 12px（参考实机为 0）；面板已透明，没有可见影响。
