# luci-theme-argon

> 尊重开源，尊重原作，forked from [jerrykuku/luci-theme-argon](https://github.com/jerrykuku/luci-theme-argon)

OpenWrt LuCI 的 Argon 主题二次开发版。适配 **OpenWrt 25.12** 主线版本。

本仓库在上游 v3.x 重新设计的基础上，保留并强化了二次开发分支的特色：壁纸由路由器下载、更多壁纸来源、可配置的分辨率与超时。

## 与上游版本的差异

### 界面

* **毛玻璃与圆角**：管理界面与登录页共用**同一层**「单片磨砂玻璃」——侧栏、内容面板、卡片都使用登录面板相同的颜色与透明度（由 `transparency` / `transparency_dark` 控制），卡片自身透明，靠圆角与柔和阴影分隔。这样管理界面的透明度与登录页完全一致，不会出现多层叠加后泛白的问题。
* **质感细节**：玻璃表面带有发丝级描边与顶部高光，壁纸之上有一层极淡的暗角，模拟商用系统的层次感。
* **外观切换**：顶部工具栏新增明暗模式切换按钮（跟随系统 / 亮色 / 暗色），切换后立即生效并写入配置，无需刷新页面。
* **暗色调色板**：暗色模式的颜色由主色调自动推导（Oklab 色彩空间），保证对比度达标，不再使用简单的亮度滤镜。
* **登录页布局**：可选「经典侧栏」与「居中卡片」两种布局，登录面板为悬浮的圆角玻璃卡片。

### 壁纸

* 壁纸由**路由器下载**并缓存到本地，浏览器直接从路由器读取，不访问外部图床，也不会把访客地址泄露给第三方。
* 壁纸来源：`bing`、`unsplash`、`pexels`、`picsum`，或使用后台目录中自带的图片与视频。
* 下载失败时保留上一张壁纸，不会出现半截图片；并写入 `/var/log/luci.argon_wallpaper.log` 便于排查。
* 壁纸来源、分辨率、超时、API 密钥均可在配置页调整。

### 新增配置项

| 选项 | 说明 | 默认值 |
| --- | --- | --- |
| `get_timeout` | 壁纸请求超时时间，单位秒 | `30` |
| `reso_x` | 下载图片的最小宽度，单位像素 | `2560` |
| `reso_y` | 下载图片的最小高度，单位像素 | `1440` |
| `use_api_key` | Unsplash / Pexels 的 API 密钥 | 空 |
| `main_background` | 管理页面是否显示壁纸 | `0` |
| `main_glass` | 管理页面是否使用毛玻璃效果 | `1` |
| `login_style` | 登录页布局：`classic` / `centered` | `classic` |
| `dark_primary_mode` | 暗色配色来源：`auto` / `custom` | `auto` |
| `dark_glass_mode` | 暗色毛玻璃参数：`inherit` / `custom` | `inherit` |

以上配置位于 `/etc/config/argon`，也可以在「系统 → Argon Config」中调整。

## 目录结构

```
luci-theme-argon/          主题本体
├── less/                  LESS 源码
│   ├── theme.less         设计令牌（颜色、圆角、阴影、玻璃）
│   ├── shape.less         圆角尺度
│   ├── spacing.less       间距尺度
│   ├── components/        通用组件样式
│   ├── pages/             页面与插件适配样式
│   ├── base.less          基础与登录页入口
│   └── admin.less         管理界面入口
├── htdocs/                静态资源与 ucode 模板
└── root/                  rpcd 服务、UCI 默认值

luci-app-argon-config/     主题配置页面与翻译
tools/                     构建与检查脚本
```

## 本地构建与检查

```bash
# 重新编译样式表（提交到仓库的 CSS 必须与构建结果一致）
sh tools/build-theme-assets.sh

# 检查语法、样式表一致性与翻译文件
sh tools/check-theme.sh

# 同步上游翻译，并补齐本分支新增字符串
python3 tools/sync-translations.py
```

`tools/check-theme.sh` 同时用于 CI（`.github/workflows/check.yml`）：它会校验 JavaScript 与 Shell 语法、JSON 格式、翻译文件，并重新编译样式表与仓库中的版本逐字节比对。

## 截图

| 登录页 | 管理界面（亮色 + 毛玻璃） | 管理界面（暗色 + 毛玻璃） |
| --- | --- | --- |
| ![登录页](./screenshot.png) | ![管理界面亮色](./screenshot1.png) | ![管理界面暗色](./screenshot2.png) |

| 主题配置页 | 移动端 |
| --- | --- |
| ![主题配置](./screenshot3.png) | ![移动端](./screenshot4.png) |

截图中的壁纸由 `picsum` 来源下载，管理界面的「毛玻璃」为开启状态。

## 许可

主题代码遵循 Apache License 2.0，详见 [LICENSE](./LICENSE)。
上游项目为 [jerrykuku/luci-theme-argon](https://github.com/jerrykuku/luci-theme-argon)，同样采用 Apache License 2.0。
