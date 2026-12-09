#!/bin/sh
# Check the sources of the theme.
#
# The script verifies the syntax of every JavaScript and shell file, rebuilds
# the stylesheets and compares them with the committed ones, and validates the
# translation catalogues. It is used by the CI job and can be run locally.
#
# Usage: tools/check-theme.sh
set -eu

root=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
tmpdir=$(mktemp -d)
trap 'rm -rf "$tmpdir"' EXIT

status=0

report() {
	printf '%-58s %s\n' "$1" "$2"
}

# --- JavaScript -------------------------------------------------------------

count=0
for file in $(find "$root/luci-theme-argon/htdocs/luci-static/resources" \
	"$root/luci-app-argon-config/htdocs/luci-static/resources" \
	-type f -name '*.js' | sort); do
	count=$(( count + 1 ))
	if ! node --check "$file" >/dev/null 2>&1; then
		report "javascript: ${file#"$root"/}" "FAILED"
		node --check "$file" || true
		status=1
	fi
done
report "javascript files" "$count checked"

# --- Shell ------------------------------------------------------------------

count=0
for file in $(find "$root/luci-theme-argon/root" "$root/luci-app-argon-config/root" \
	-type f \( -path '*/uci-defaults/*' -o -path '*/rpcd/*' \) ! -name '*.json' | sort); do
	count=$(( count + 1 ))
	if ! sh -n "$file" >/dev/null 2>&1; then
		report "shell: ${file#"$root"/}" "FAILED"
		sh -n "$file" || true
		status=1
	fi
done
report "shell files" "$count checked"

# --- JSON -------------------------------------------------------------------

count=0
for file in $(find "$root/luci-theme-argon/root" "$root/luci-app-argon-config/root" \
	-type f -name '*.json' | sort); do
	count=$(( count + 1 ))
	if ! node -e 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))' "$file" >/dev/null 2>&1; then
		report "json: ${file#"$root"/}" "FAILED"
		status=1
	fi
done
report "json files" "$count checked"

# --- Stylesheets ------------------------------------------------------------

sh "$root/tools/build-theme-assets.sh" "$tmpdir/argon" >/dev/null
for asset in css/base.css css/admin.css css/cascade.css js-version; do
	if cmp -s "$root/luci-theme-argon/htdocs/luci-static/argon/$asset" \
		"$tmpdir/argon/$asset"; then
		report "stylesheet: $asset" "up to date"
	else
		report "stylesheet: $asset" "OUT OF DATE, run tools/build-theme-assets.sh"
		status=1
	fi
done

# --- Translations -----------------------------------------------------------

if command -v msgfmt >/dev/null 2>&1; then
	count=0
	for file in $(find "$root/luci-app-argon-config/po" -name '*.po' | sort); do
		count=$(( count + 1 ))
		if ! msgfmt --check -o /dev/null "$file" 2>/dev/null; then
			report "translation: ${file#"$root"/}" "FAILED"
			status=1
		fi
	done
	report "translation catalogues" "$count checked"
else
	report "translation catalogues" "skipped, msgfmt is missing"
fi

if [ "$status" -eq 0 ]; then
	printf '\nall checks passed\n'
else
	printf '\nsome checks failed\n'
fi

exit "$status"
