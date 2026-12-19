<div align="center">

# luci-theme-argon

**把管理页铺上壁纸的 OpenWrt LuCI 主题**

[![license](https://img.shields.io/badge/license-Apache--2.0-blue?style=flat-square)](LICENSE)
[![upstream](https://img.shields.io/badge/upstream-v3.2.1-lightgrey?style=flat-square)](https://github.com/jerrykuku/luci-theme-argon)
[![target](https://img.shields.io/badge/target-OpenWrt%2025.12%20%2F%20LuCI-orange?style=flat-square)](https://openwrt.org)
[![fork](https://img.shields.io/badge/fork-of-luci--theme--argon-blue?style=flat-square)](https://github.com/jerrykuku/luci-theme-argon)

`jerrykuku/luci-theme-argon` 的二次开发版 · 基线 v3.2.1

</div>

![网络管理页](docs/screenshots/network-light.png)

## 这是什么

Argon 是 jerrykuku 写的 OpenWrt LuCI 主题，风格干净、留白多，登录页可以放图片或视频。

这个仓库是它的二次开发版，基线锁定在上游 v3.2.1。在上游代码之上只做了两件事：

1. **管理页有壁纸。** 不只是登录页，登录之后的每个页面都能铺一张自己的图，默认开启。
2. **界面是通透的。** 侧栏与内容区铺一层薄纱加背景模糊，内容卡片不再是一块块白色玻璃，壁纸能一直透到文字底下。

除此之外——配置页、更新机制、品牌资源、构建脚本、测试——都保持上游原样。对上游文件的每一处改动都打了 `patch:` 标记，可以逐条比对，也可以逐条回退。

## 界面

<table>
<tr>
<td width="50%"><img src="docs/screenshots/network-light.png" alt="浅色模式的网络管理页"></td>
<td width="50%"><img src="docs/screenshots/network-dark.png" alt="深色模式的网络管理页"></td>
</tr>
<tr>
<td align="center">浅色</td>
<td align="center">深色</td>
</tr>
<tr>
<td colspan="2"><img src="docs/screenshots/openclash-light.png" alt="OpenClash 页面"></td>
</tr>
<tr>
<td colspan="2" align="center">插件页面同样保持通透，浮层自带底色</td>
</tr>
</table>

## 特性

### 上游带来的

- 两套登录界面：经典侧栏与居中卡片，可切换
- 浅色 / 深色模式自动跟随系统或手动指定
- 主色、毛玻璃模糊程度与透明度可调
- 登录页支持本地图片、视频与在线壁纸
- 对大多数第三方 LuCI 应用做了布局、表单与表格适配
- 桌面与手机两套响应式布局

### 这个 fork 加的

- **管理页壁纸**：登录页之外也能铺图，默认开启
- **通透的内容区**：侧栏与内容区改用薄纱 + 背景模糊，卡片不再是白块；亮色用浅色薄纱，暗色用深色薄纱，两种模式都是同一套观感
- **壁纸本地缓存**：路由器预取图片存到 `/www/luci-static/argon/img/bg.jpg`，浏览器直读本地，取图失败保留旧图，每小时刷新一次
- **壁纸源调整**：Bing / Unsplash / Pexels / Picsum
- **插件页浮层可读性**：OpenClash 等页面的浮层恢复不透明表面，按钮恢复自己的底色，文字不再压在壁纸上

## 兼容性

- 目标环境是 OpenWrt 25.12 的 LuCI，与上游 v3.2.1 同一批环境
- 包名与版本号沿用上游（`luci-theme-argon 3.2.1`），方便和上游对照升级
- 只改主题包，不动 OpenWrt / LuCI 核心代码
- 深色模式同样是薄纱 + 壁纸透出，切换不重载页面

## 安装

### 从 Release 装包

发布流程沿用上游，产物在仓库的 Release 页面：`luci-theme-argon` 与语言包 `luci-i18n-argon-config-<语言>`。

```bash
# apk —— OpenWrt 25.12
apk add --allow-untrusted ./luci-theme-argon-3.2.1-r20261208.apk

# ipk —— OpenWrt 23.05 / 24.10
opkg install ./luci-theme-argon_3.2.1-r20261208_all.ipk
```

`luci-app-argon-config` 是上游保留的空兼容包，只有从旧版独立配置插件升级的机器需要装。

### 作为 feed 源

```bash
echo 'src-git argon https://github.com/sunowsir/luci-theme-argon.git;master' >> feeds.conf.default
./scripts/feeds update argon
./scripts/feeds install luci-theme-argon
```

v3.2.1 的移植目前还在 `feature/base-v3.2.1-port` 分支上，合并进 `master` 之前，feed 行请把分支名写清楚：

```
src-git argon https://github.com/sunowsir/luci-theme-argon.git;feature/base-v3.2.1-port
```

### 从源码编译

```bash
cd openwrt
./scripts/feeds update argon
./scripts/feeds install luci-theme-argon
make menuconfig   # LuCI → Themes → luci-theme-argon
make -j$(nproc)
```

## 仓库结构

| 路径 | 内容 |
| --- | --- |
| `luci-theme-argon/` | 主题包本体，目录结构与上游一致；构建脚本、测试、CI 配置都在里面 |
| `luci-theme-argon/compat/luci-app-argon-config/` | 上游的空兼容包，未改动 |
| `docs/` | 仓库级文档与本 fork 的界面截图 |
| `.github/workflows/` | CI 工作流，脚本在 `luci-theme-argon/` 内执行 |

主题树放在 `luci-theme-argon/` 子目录而不是仓库根目录，是因为 OpenWrt 的 feed 扫描器要求包的 `Makefile` 位于 feed 根目录的子目录里；否则生成的 `.files-packageinfo.mk` 首行会带上冒号，make 直接报错。

## 文档

| 文档 | 内容 |
| --- | --- |
| [`luci-theme-argon/README.md`](luci-theme-argon/README.md) / [`README_ZH.md`](luci-theme-argon/README_ZH.md) | 上游主题说明 |
| [`luci-theme-argon/docs/FORK.md`](luci-theme-argon/docs/FORK.md) | 二次开发改动说明 |
| [`luci-theme-argon/docs/patch-index.md`](luci-theme-argon/docs/patch-index.md) | patch 标记索引，可逐条核对 |
| [`luci-theme-argon/docs/patch-port-v3.2.1.md`](luci-theme-argon/docs/patch-port-v3.2.1.md) | v3.2.1 基线移植映射 |
| [`luci-theme-argon/docs/DEVELOPMENT.md`](luci-theme-argon/docs/DEVELOPMENT.md) | 上游开发文档（构建、发布、更新源） |
| [`CHANGELOG.md`](CHANGELOG.md) | 相对上游基线的变更记录 |
| [`docs/UPGRADE.md`](docs/UPGRADE.md) | 升级上游基线的流程 |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | 改动范围、patch 标记约定与提交前自检 |
| [`NOTICE`](NOTICE) | 上游署名与修改说明 |

## 开发

```bash
cd luci-theme-argon
sh tools/build-theme-assets.sh                              # 重新编译 LESS
node --test tests/                                          # Node 用例
UCODE_BIN=/path/to/ucode sh .github/scripts/check_theme.sh  # 与 CI 一致的完整检查
```

改了外观的提交需要在浅色与深色下各看一遍主要页面，确认没有新出现的白色块。

## 许可与致谢

- 许可为 Apache License 2.0，与上游一致，[`LICENSE`](LICENSE) 与上游逐字节相同。
- 上游项目：[jerrykuku/luci-theme-argon](https://github.com/jerrykuku/luci-theme-argon)，版权归原作者所有，上游的版权声明与许可条款完整保留。
- 本仓库的二次开发改动由 sunowsir 完成，同样以 Apache License 2.0 授权，说明见 [`NOTICE`](NOTICE)。

## 已知问题

- 「状态 → 概览」在部分环境下加载失败，原因是 LuCI 核心的 `protocol/wwan.js` 404，上游同样存在，本仓库不处理。
- 上游的主题文档仍提到 Wallhaven，本仓库未改动上游文档。
- 主题内容面板圆角为 12px，参考实机为 0；面板已透明，看不出差别。
