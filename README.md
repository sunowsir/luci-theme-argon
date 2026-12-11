# luci-theme-argon（sunowsir 二次开发，OpenWrt feed 仓库）

本仓库按 OpenWrt feed 的约定组织，可以直接写进 `feeds.conf.default`：

```
src-git argon https://github.com/sunowsir/luci-theme-argon.git;master
```

```
./scripts/feeds update argon
./scripts/feeds install luci-theme-argon luci-app-argon-config
```

## 目录

| 路径 | 内容 |
| --- | --- |
| `luci-theme-argon/` | 主题包本体，目录内即上游布局（`Makefile` 在包目录根），测试、构建工具、CI 脚本与文档都在里面 |
| `luci-theme-argon/compat/luci-app-argon-config/` | 上游的空兼容包 |
| `.github/workflows/` | CI 工作流，步骤在 `luci-theme-argon/` 内执行 |

## 为什么主题不放在仓库根目录

OpenWrt 的 feed 扫描器（`include/scan.mk`）用 `sed 's#/Makefile:.*##'` 去掉 Makefile 路径后缀，
包的 `Makefile` 必须位于 feed 根目录的**子目录**里。仓库根目录直接放 `Makefile` 时这一行剥不掉，
生成的 `feeds/<name>.tmp/info/.files-packageinfo.mk` 第一行会带上冒号，make 报：

```
feeds/argon.tmp/info/.files-packageinfo.mk:1: *** target pattern contains no '%'.  Stop.
```

包名取自包目录名，所以目录名必须是 `luci-theme-argon`。

## 文档

- 主题说明：[`luci-theme-argon/README.md`](luci-theme-argon/README.md)、[`luci-theme-argon/README_ZH.md`](luci-theme-argon/README_ZH.md)
- 二次开发说明：[`luci-theme-argon/docs/FORK.md`](luci-theme-argon/docs/FORK.md)
- patch 标记索引：[`luci-theme-argon/docs/patch-index.md`](luci-theme-argon/docs/patch-index.md)
