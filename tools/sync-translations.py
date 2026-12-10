#!/usr/bin/env python3
"""Rebuild the Argon translation catalogues.

The catalogues of the upstream project cover most of the strings of the
theme. This script merges them with the strings of this fork and adds the
fork specific entries with their translations.

Usage: tools/sync-translations.py
"""
import os
import subprocess as _sp
import re
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PKG = os.path.join(ROOT, "luci-app-argon-config")
PO_DIR = os.path.join(PKG, "po")
UPSTREAM_PO = "/tmp/argon-upstream/po"

# Sources that hold translatable strings. Both are discovered from the tree, so
# adding or removing a resource cannot leave this list stale.
RESOURCE_DIRS = [
    "luci-app-argon-config/htdocs/luci-static/resources",
    "luci-theme-argon/htdocs/luci-static/resources",
]

def discovered_js_sources():
    sources = []
    for directory in RESOURCE_DIRS:
        base = os.path.join(ROOT, directory)
        for _root, _dirs, files in os.walk(base):
            for name in sorted(files):
                if name.endswith(".js"):
                    sources.append(os.path.join(directory, _root[len(base) + 1:], name)
                                   if _root != base else os.path.join(directory, name))
    return sorted(sources)


JS_SOURCES = discovered_js_sources()
UT_SOURCES = [
    "luci-theme-argon/ucode/template/themes/argon/" + name
    for name in sorted(os.listdir(os.path.join(ROOT, "luci-theme-argon/ucode/template/themes/argon")))
    if name.endswith(".ut")
]

# Strings of this fork that the upstream catalogue does not know.
FORK_STRINGS = {
    "zh_Hans": {
        "Wallpaper source": "壁纸来源",
        "The picture is downloaded by the router and shown to every visitor.":
            "图片由路由器下载并展示给每一位访客。",
        "Wallpaper API access key": "壁纸 API 访问密钥",
        "Required by Unsplash and Pexels. The key is only used to download the picture.":
            "Unsplash 和 Pexels 需要填写。密钥仅用于下载图片。",
        "Wallpaper width": "壁纸宽度",
        "Minimum width of the downloaded picture, in pixels.":
            "下载图片的最小宽度，单位为像素。",
        "Wallpaper height": "壁纸高度",
        "Minimum height of the downloaded picture, in pixels.":
            "下载图片的最小高度，单位为像素。",
        "Wallpaper request timeout": "壁纸请求超时时间",
        "Time in seconds a wallpaper request may take before it is aborted.":
            "壁纸请求允许的最长耗时，单位为秒，超时后中止。",
        "Pexels": "Pexels",
        "Picsum": "Picsum",
        "A HEX color (default: #483d8b).": "十六进制颜色值（默认：#483d8b）。",
        "Dark mode primary color": "暗色模式主色调",
        "Show the wallpaper on the administration pages as well.":
            "在管理页面同样显示壁纸。",
        "Frost the administration pages over the wallpaper.":
            "让管理页面在壁纸上呈现毛玻璃效果。",
        "Failed to read available space: %s.": "读取可用空间失败：%s。",
        "Failed to list background files: %s.": "列出背景文件失败：%s。",
        "Failed to upload file: %s.": "上传文件失败：%s。",
        "Failed to delete file: %s.": "删除文件失败：%s。",
    },
    "zh_Hant": {
        "Wallpaper source": "桌布來源",
        "The picture is downloaded by the router and shown to every visitor.":
            "圖片由路由器下載並顯示給每一位訪客。",
        "Wallpaper API access key": "桌布 API 存取金鑰",
        "Required by Unsplash and Pexels. The key is only used to download the picture.":
            "Unsplash 與 Pexels 需要填寫。金鑰僅用於下載圖片。",
        "Wallpaper width": "桌布寬度",
        "Minimum width of the downloaded picture, in pixels.":
            "下載圖片的最小寬度，單位為像素。",
        "Wallpaper height": "桌布高度",
        "Minimum height of the downloaded picture, in pixels.":
            "下載圖片的最小高度，單位為像素。",
        "Wallpaper request timeout": "桌布請求逾時時間",
        "Time in seconds a wallpaper request may take before it is aborted.":
            "桌布請求允許的最長耗時，單位為秒，逾時後中止。",
        "Pexels": "Pexels",
        "Picsum": "Picsum",
        "A HEX color (default: #483d8b).": "十六進位色碼值（預設：#483d8b）。",
        "Dark mode primary color": "暗色模式主色調",
        "Show the wallpaper on the administration pages as well.":
            "在管理頁面同樣顯示桌布。",
        "Frost the administration pages over the wallpaper.":
            "讓管理頁面在桌布上呈現毛玻璃效果。",
        "Failed to read available space: %s.": "讀取可用空間失敗：%s。",
        "Failed to list background files: %s.": "列出背景檔案失敗：%s。",
        "Failed to upload file: %s.": "上傳檔案失敗：%s。",
        "Failed to delete file: %s.": "刪除檔案失敗：%s。",
    },
}

# The strings that every language needs, translated by the fork.
FALLBACK_STRINGS = {
    "Wallpaper source": "Wallpaper source",
    "The picture is downloaded by the router and shown to every visitor.":
        "The picture is downloaded by the router and shown to every visitor.",
    "Wallpaper API access key": "Wallpaper API access key",
    "Required by Unsplash and Pexels. The key is only used to download the picture.":
        "Required by Unsplash and Pexels. The key is only used to download the picture.",
    "Wallpaper width": "Wallpaper width",
    "Minimum width of the downloaded picture, in pixels.":
        "Minimum width of the downloaded picture, in pixels.",
    "Wallpaper height": "Wallpaper height",
    "Minimum height of the downloaded picture, in pixels.":
        "Minimum height of the downloaded picture, in pixels.",
    "Wallpaper request timeout": "Wallpaper request timeout",
    "Time in seconds a wallpaper request may take before it is aborted.":
        "Time in seconds a wallpaper request may take before it is aborted.",
    "Pexels": "Pexels",
    "Picsum": "Picsum",
    "Show the wallpaper on the administration pages as well.":
        "Show the wallpaper on the administration pages as well.",
    "Frost the administration pages over the wallpaper.":
        "Frost the administration pages over the wallpaper.",
    "Failed to read available space: %s.": "Failed to read available space: %s.",
    "Failed to list background files: %s.": "Failed to list background files: %s.",
    "Failed to upload file: %s.": "Failed to upload file: %s.",
    "Failed to delete file: %s.": "Failed to delete file: %s.",
}

UT_STRING = re.compile(r"_\(\s*'((?:[^'\\]|\\.)*)'\s*\)")


def run(*args):
    result = subprocess.run(args, capture_output=True, text=True)
    if result.returncode != 0:
        print(" ".join(args), file=sys.stderr)
        print(result.stderr, file=sys.stderr)
        raise SystemExit(1)
    return result.stdout


def collect_template_strings():
    """Collect the translatable strings of the sources of this fork."""
    strings = {}

    pot = run("xgettext", "--language=JavaScript", "--keyword=_", "--from-code=UTF-8",
              "-o", "-", *JS_SOURCES)
    for block in pot.split("\n\n"):
        match = re.search(r'msgid ((?:"[^"]*"\s*)+)', block)
        if not match:
            continue
        value = "".join(re.findall(r'"([^"]*)"', match.group(1)))
        if value:
            strings[value] = None

    for path in UT_SOURCES:
        with open(os.path.join(ROOT, path), encoding="utf-8") as handle:
            content = handle.read()
        for match in UT_STRING.finditer(content):
            strings[match.group(1)] = None

    return strings


def write_template(strings):
    """Write the message template of the theme."""
    path = os.path.join(PO_DIR, "templates", "argon-config.pot")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as handle:
        handle.write('msgid ""\nmsgstr ""\n"Content-Type: text/plain; charset=UTF-8\\n"\n\n')
        for value in sorted(strings):
            escaped = value.replace("\\", "\\\\").replace('"', '\\"')
            handle.write('msgid "%s"\nmsgstr ""\n\n' % escaped)


def merge_language(language, template):
    """Merge the upstream catalogue of a language with the template."""
    upstream = os.path.join(UPSTREAM_PO, language, "argon-config.po")
    target = os.path.join(PO_DIR, language, "argon-config.po")
    if not os.path.exists(upstream):
        return None

    os.makedirs(os.path.dirname(target), exist_ok=True)
    # Start from the catalogue of the upstream project, then update it with
    # the strings of this fork.
    shutil.copyfile(upstream, target)
    run("msgmerge", "--quiet", "--no-wrap", "--update", "--backup=none",
        target, template)
    return target


def parse_catalogue(text):
    """Split a po file into blocks of raw text with their message id.

    Every entry is a tuple of the raw block and the message id. The header
    has an empty message id.
    """
    entries = []
    block = []
    msgid = None
    target = None

    def flush():
        if block:
            entries.append(("\n".join(block), msgid))

    for line in text.split("\n"):
        stripped = line.strip()
        if not stripped:
            flush()
            block = []
            msgid = None
            target = None
            continue
        if stripped.startswith("#"):
            if msgid is not None and target == "str":
                flush()
                block = []
                msgid = None
                target = None
            block.append(line)
            continue
        if stripped.startswith("msgid "):
            if msgid is not None and target == "str":
                flush()
                block = []
            msgid = unquote(stripped[len("msgid "):])
            target = "id"
            block.append(line)
            continue
        if stripped.startswith("msgstr "):
            target = "str"
            block.append(line)
            continue
        if stripped.startswith('"') and target == "id":
            msgid += unquote(stripped)
            block.append(line)
            continue
        block.append(line)
    flush()

    return entries


def unquote(text):
    """Decode a quoted po string into its value."""
    parts = re.findall(r'"((?:[^"\\]|\\.)*)"', text)
    return "".join(parts).replace('\\"', '"').replace("\\\\", "\\")


def quote(value):
    """Encode a value as a po string."""
    escaped = value.replace("\\", "\\\\").replace('"', '\\"')
    return '"%s"' % escaped


def apply_fork_strings(language, path):
    """Add the strings of this fork with their translations."""
    translations = FORK_STRINGS.get(language, FALLBACK_STRINGS)
    if not translations:
        return

    with open(path, encoding="utf-8") as handle:
        entries = parse_catalogue(handle.read())

    known = set()
    output = []
    for raw, msgid in entries:
        lines = raw.split("\n")
        index = next((i for i, line in enumerate(lines) if line.strip().startswith("msgstr ")), None)
        if index is None:
            output.append(raw)
            known.add(msgid)
            continue

        translation = translations.get(msgid)
        if translation is not None:
            # A reviewed translation replaces the fuzzy marker of the entry.
            lines[index] = "msgstr %s" % quote(translation)
            lines = [line for line in lines
                     if not (line.strip().startswith("#,") and "fuzzy" in line)]
            raw = "\n".join(lines)
        elif not unquote(lines[index].strip()[len("msgstr "):]):
            # An entry without a translation is of no use. Drop its fuzzy
            # marker so the next run starts from a clean state.
            lines = [line for line in lines
                     if not (line.strip().startswith("#,") and "fuzzy" in line)]
            raw = "\n".join(lines)
        known.add(msgid)
        output.append(raw)

    for value, translation in sorted(translations.items()):
        if value in known:
            continue
        output.append("msgid %s\nmsgstr %s" % (quote(value), quote(translation)))

    with open(path, "w", encoding="utf-8") as handle:
        handle.write("\n\n".join(output).rstrip("\n") + "\n")


def main():
    strings = collect_template_strings()
    write_template(strings)
    template = os.path.join(PO_DIR, "templates", "argon-config.pot")

    languages = sorted(
        name for name in os.listdir(UPSTREAM_PO)
        if os.path.isdir(os.path.join(UPSTREAM_PO, name)) and name != "templates"
    )
    for language in languages:
        path = merge_language(language, template)
        if path:
            apply_fork_strings(language, path)
            print("merged", language)

    # Remove catalogues of languages that no longer exist.
    for name in sorted(os.listdir(PO_DIR)):
        directory = os.path.join(PO_DIR, name)
        if os.path.isdir(directory) and name not in languages and name != "templates":
            for entry in os.listdir(directory):
                os.remove(os.path.join(directory, entry))
            os.rmdir(directory)
            print("removed", name)


if __name__ == "__main__":
    main()
