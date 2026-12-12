# luci-theme-argon（sunowsir 二次开发）

> 尊重开源，尊重原作，forked from jerrykuku/luci-theme-argon

主题包目录 `luci-theme-argon/` 内与上游保持**同一目录结构**（`Makefile` 在包目录根，配置页已并入主题包，
独立的 `luci-app-argon-config` 插件已删除）。仓库根目录只做 feed 入口：OpenWrt 的 feed 扫描器要求包的
`Makefile` 位于子目录，根目录直接放 `Makefile` 会报 `target pattern contains no '%'`。
在上游最新代码之上只保留两件事：**管理页壁纸**与**半透明观感**。
其余（配置页、更新、品牌、构建、测试）一律以上游为准。

## 与上游的差异

1. **管理页与登录页同一张壁纸**：`main_background` 默认开启，壁纸层复用上游的 `login_background.ut`。
2. **半透明观感**：面板、卡片、输入框、标签页等在壁纸之上保持通透，逐条映射见
   [`docs/patch-port-v3.2.1.md`](patch-port-v3.2.1.md)。
3. **壁纸来源**：去除 Wallhaven，新增 Pexels、Picsum。
4. **壁纸预缓存**：路由器先把图片下载到 `/www/luci-static/argon/img/bg.jpg`，
   浏览器从路由器读取，不再每次向远程源拉取（上游是直接把远程地址交给浏览器）。
5. **新增配置项**（仅脚本读取，配置页未暴露，与原二次开发一致）：
   - `get_timeout`：curl 超时秒数，默认 30
   - `reso_x` / `reso_y`：图片分辨率，默认 2560x1440
   - Pexels / Unsplash 密钥沿用 `use_api_key`；上游升级会把它迁移为 `legacy_wallpaper_api_key`，脚本兼容读取
6. **浮动层例外**：OpenClash 的新手引导气泡、配置编辑器面板、下拉列表等浮层保持不透明底色，
   页面本身的半透明观感不变（详见 [`docs/patch-index.md`](docs/patch-index.md)）。

## 截图

| | |
| --- | --- |
| ![](../Screenshots/screenshot.png) | ![](../Screenshots/screenshot1.png) |
| ![](../Screenshots/screenshot2.png) | ![](../Screenshots/screenshot3.png) |
| ![](../Screenshots/screenshot4.png) | |

## 仓库级文档

仓库根目录另有：

- `README.md`：feed 用法、仓库结构、与上游的差异摘要
- `NOTICE`：上游署名与修改说明
- `CHANGELOG.md`：相对上游基线的变更记录
- `CONTRIBUTING.md`：范围、patch 标记、提交前自检
- `docs/UPGRADE.md`：升级上游基线的流程
