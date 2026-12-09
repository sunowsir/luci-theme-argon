#!/bin/sh
# Compile the Argon stylesheets and fingerprint the JavaScript resources.
#
# The build produces three stylesheets:
#   base.css   palette, foundations, login page
#   admin.css  the administration interface
#   cascade.css an import of the two above, used as the single entry point
#
# The committed CSS files must stay identical to a fresh build. The CI job
# runs this script and compares the result with the files in the repository.
#
# Usage: tools/build-theme-assets.sh [output-directory]
set -eu

root=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
theme="$root/luci-theme-argon"
output=${1:-"$theme/htdocs/luci-static/argon"}
tmpdir=$(mktemp -d)
trap 'rm -rf "$tmpdir"' EXIT

mkdir -p "$tmpdir/css"

# Compile the two stylesheet bundles.
for sheet in base admin; do
	"${LESSC:-lessc}" "$theme/less/$sheet.less" "$tmpdir/css/$sheet.css"
done

# The entry point imports both bundles. The version query of every import is
# the checksum of the imported file, so a browser reloads the stylesheets when
# their content changed.
digest() { sha256sum "$1" | cut -c1-16; }

"${LESSC:-lessc}" \
	--modify-var="base-version='$(digest "$tmpdir/css/base.css")'" \
	--modify-var="admin-version='$(digest "$tmpdir/css/admin.css")'" \
	"$theme/less/cascade.less" "$tmpdir/css/cascade.css"

# LuCI derives the cache version of every dynamically loaded module from the
# luci.js URL. Hashing the JavaScript resources keeps that version in sync
# with the sources.
(
	cd "$theme/htdocs/luci-static/resources"
	find . -type f -name '*.js' | LC_ALL=C sort > "$tmpdir/js-files"
	while IFS= read -r file; do
		sha256sum "$file"
	done < "$tmpdir/js-files"
) > "$tmpdir/js-hashes"

digest "$tmpdir/js-hashes" > "$tmpdir/js-version"

mkdir -p "$output/css"
cp "$tmpdir"/css/*.css "$output/css/"
cp "$tmpdir/js-version" "$output/"

echo "argon: rebuilt stylesheets in $output/css"
