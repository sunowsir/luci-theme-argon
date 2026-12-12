# 升级上游基线

目的：把本仓库的二次开发改动重新落到上游的新版本上，同时守住「非审美以上游为主」。

当前基线：v3.2.1，上游 commit `18aebbe`。

## 准备

```
git remote add upstream https://github.com/jerrykuku/luci-theme-argon.git   # 已有则跳过
git fetch upstream --tags
```

## 步骤

1. **看上游动了什么**

   ```
   git diff <旧基线>..<新基线> --stat
   ```

   重点看 `less/`、`root/`、`ucode/`、`po/`、`Makefile`、`compat/`。

2. **建分支**

   ```
   git switch -c feature/base-<新版本>-port <新基线>
   ```

   旧分支上的 patch 逐条重放，不要整体 merge。

3. **逐条处理标记**

   ```
   grep -rn 'patch: .* by sun\.wang' luci-theme-argon/less luci-theme-argon/root \
     luci-theme-argon/ucode luci-theme-argon/htdocs/luci-static/resources \
     luci-theme-argon/tests luci-theme-argon/Makefile luci-theme-argon/README*.md
   ```

   - 上游已实现 → 删掉标记与对应代码。
   - 选择器或令牌变了 → 按 `luci-theme-argon/docs/patch-port-v3.2.1.md` 的映射思路重新落点。
   - 仍然需要 → 原样保留。

4. **同步目录**

   壁纸源、`po/templates/*.pot` 与各语言目录、`root/etc/config/argon` 的默认值一起核对。

5. **自检**

   ```
   cd luci-theme-argon
   sh tools/build-theme-assets.sh
   node --test tests/
   UCODE_BIN=/path/to/ucode sh .github/scripts/check_theme.sh
   ```

   浅色与深色各扫一遍主要页面。

6. **出包验证**

   SDK 或固件树构建 → 虚拟机升级安装 → 核对配置迁移、壁纸各来源、ubus 对象。

7. **更新文档**

   - `CHANGELOG.md` 增加新基线小节。
   - `luci-theme-argon/docs/patch-index.md` 更新标记位置。
   - 本文件开头的「当前基线」。

## 不要做的事

- 不要在 fork 里改 OpenWrt / LuCI 代码来绕过主题的限制。
- 不要顺手把上游文档、版本号、发布流程改成 fork 专属；版本号沿用上游，便于对照。
- 不要删掉 `compat/luci-app-argon-config/`：它与上游一致，旧插件升级依赖它。
