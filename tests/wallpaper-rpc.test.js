'use strict';

/* patch: modify by sun.wang begin */
// The patched wallpaper fetcher replaces the upstream wget implementation:
// it adds Pexels and Picsum, requests the configured resolution and
// pre-caches the picture on the router. The suite is rewritten against it.
/* patch: modify by sun.wang end */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const test = require('node:test');
const { setTimeout: delay } = require('node:timers/promises');

const LOCAL_URL = '/luci-static/argon/img/bg.jpg';
const PICSUM_URL = 'https://fastly.picsum.photos/id/349/2560/1440.jpg?hmac=fixture';

function fixture(t) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'argon-wallpaper-'));
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
	const bin = path.join(dir, 'bin');
	fs.mkdirSync(bin);
	const cacheDir = dir;
	const mirror = path.join(dir, 'mirror.url');
	const picture = path.join(dir, 'bg.jpg');
	const requests = path.join(dir, 'requests');

	fs.writeFileSync(path.join(bin, 'uci'), `#!/bin/sh
case "$*" in
	*online_wallpaper) printf '%s\\n' "$WALLPAPER_SOURCE" ;;
	*get_timeout) printf '5\\n' ;;
	*reso_x) printf '2560\\n' ;;
	*reso_y) printf '1440\\n' ;;
	*api_key) printf '%s\\n' "$WALLPAPER_KEY" ;;
esac
`, { mode: 0o755 });

	fs.writeFileSync(path.join(bin, 'jsonfilter'), `#!/usr/bin/env python3
import json,re,sys
try:
    value=json.load(sys.stdin)
    for key in re.findall(r'[a-zA-Z_]+|[0-9]+',sys.argv[-1]):
        value=value[int(key)] if isinstance(value,list) else value[key]
    print(value)
except (ValueError,KeyError,IndexError,TypeError):
    sys.exit(1)
`, { mode: 0o755 });

	fs.writeFileSync(path.join(bin, 'curl'), `#!/bin/sh
printf '%s\\n' "$0 $*" >> "$REQUESTS"
out=''; headers=0; url=''
while [ $# -gt 0 ]; do
	case "$1" in
		-o) out="$2"; shift 2 ;;
		-D) headers=1; shift 2 ;;
		--url) url="$2"; shift 2 ;;
		-H|--header|-A|--max-time) shift 2 ;;
		-*) shift ;;
		*) url="$1"; shift ;;
	esac
done
[ "$FETCH_MODE" != failure ] || exit 1
case "$url" in
	*picsum.photos*)
		[ "$headers" = 1 ] && printf 'HTTP/2 302\\nlocation: ${PICSUM_URL}\\n\\n' ;;
	*bing.com/HPImageArchive*)
		printf '{"images":[{"url":"/th?id=Fixture_UHD.jpg&w=3840&h=2160&rs=1"}]}\\n' ;;
	*api.pexels.com*|*api.unsplash.com*) printf '%s' "$FETCH_PAYLOAD" ;;
esac
[ -z "$out" ] || printf 'JPEG %s\\n' "$url" > "$out"
`, { mode: 0o755 });

	const stub = `
json_init() { json_url=''; }
json_add_object() { :; }
json_close_object() { :; }
json_add_string() { json_url="$2"; }
json_dump() { printf '{"url":"%s"}\\n' "$json_url"; }
json_cleanup() { :; }
`;

	const script = path.join(dir, 'rpc.sh');
	const source = fs.readFileSync(path.join(__dirname, '../root/usr/libexec/rpcd/luci.argon_wallpaper'), 'utf8')
		.replace('. /lib/functions.sh\n. /usr/share/libubox/jshn.sh', stub)
		.replace("BACKGROUND_IMG_FPATH='/www/luci-static/argon/img/bg.jpg'", `BACKGROUND_IMG_FPATH='${picture}'`)
		.replace("MIRROR_URL='/var/run/argon_running_bg.url'", `MIRROR_URL='${mirror}'`)
		.replace('CACHE="/var/run/argon_${WEB_PIC_SRC}.url"', `CACHE="${cacheDir}/argon_\${WEB_PIC_SRC}.url"`)
		.replace('WRLOCK="/var/lock/argon_${WEB_PIC_SRC}.lock"', `WRLOCK="${cacheDir}/argon_\${WEB_PIC_SRC}.lock"`);
	fs.writeFileSync(script, source);

	return {
		cache: source => path.join(cacheDir, `argon_${source}.url`), mirror, picture,
		requests: () => fs.existsSync(requests) ? fs.readFileSync(requests, 'utf8').trim().split('\n').filter(Boolean) : [],
		call(source = 'picsum', body = '', mode = '', method = 'get_url', key = '') {
			return JSON.parse(execFileSync('sh', [script, 'call', method], {
				input: '{}\n', encoding: 'utf8', timeout: 5000,
				env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH,
					REQUESTS: requests, WALLPAPER_SOURCE: source, WALLPAPER_KEY: key,
					FETCH_PAYLOAD: body, FETCH_MODE: mode, PICSUM_URL: PICSUM_URL }
			}));
		}
	};
}

async function until(predicate) {
	for (let i = 0; i < 100; i++) {
		if (predicate()) return;
		await delay(30);
	}
	assert.fail('wallpaper worker did not reach the expected state');
}

test('a cold fetch pre-caches the picture and serves it from the router', t => {
	const f = fixture(t);
	assert.deepEqual(f.call(), { url: LOCAL_URL });
	assert.equal(fs.readFileSync(f.cache('picsum'), 'utf8').trim(), PICSUM_URL);
	assert.equal(fs.readFileSync(f.mirror, 'utf8').trim(), PICSUM_URL);
	assert.ok(fs.statSync(f.picture).size > 0);
	assert.equal(f.requests().length, 2);
});

test('a warm request answers from the router without touching the source', t => {
	const f = fixture(t);
	f.call();
	const first = f.requests();
	assert.deepEqual(f.call('picsum', '', '', 'get_cached_url'), { url: LOCAL_URL });
	assert.deepEqual(f.requests(), first);
});

test('page renders answer immediately on a cold cache while the worker pre-caches', async t => {
	const f = fixture(t);
	assert.deepEqual(f.call('picsum', '', '', 'get_cached_url'), { url: '' });
	// The worker publishes the cache last, so waiting for it also covers the copy.
	await until(() => fs.existsSync(f.cache('picsum')) && fs.existsSync(f.picture));
	assert.equal(fs.readFileSync(f.cache('picsum'), 'utf8').trim(), PICSUM_URL);
	assert.deepEqual(f.call('picsum', '', '', 'get_cached_url'), { url: LOCAL_URL });
});

test('switching the source refreshes the stored picture', t => {
	const f = fixture(t);
	f.call();
	assert.deepEqual(f.call('bing'), { url: LOCAL_URL });
	const bing = 'https://www.bing.com/th?id=Fixture_UHD.jpg&w=2560&h=1440&rs=1';
	assert.equal(fs.readFileSync(f.mirror, 'utf8').trim(), bing);
});

test('a failed refresh keeps serving the stored picture', t => {
	const f = fixture(t);
	f.call();
	const before = f.requests().length;
	const stale = new Date(Date.now() - 7200000);
	fs.utimesSync(f.cache('picsum'), stale, stale);
	assert.deepEqual(f.call('picsum', '', 'failure'), { url: LOCAL_URL });
	assert.equal(fs.readFileSync(f.cache('picsum'), 'utf8').trim(), PICSUM_URL);
	assert.equal(f.requests().length, before + 1);
	// The refreshed cache file resets the retry window.
	assert.deepEqual(f.call('picsum', '', 'failure'), { url: LOCAL_URL });
	assert.equal(f.requests().length, before + 1);
});

test('Pexels needs a key and keeps the configured resolution and aspect', t => {
	const f = fixture(t);
	const body = JSON.stringify({
		per_page: 1,
		photos: [{ width: 4000, height: 3000, src: { original: 'https://images.pexels.com/photos/1/fixture.jpeg' } }]
	});
	assert.deepEqual(f.call('pexels', body), { url: '' });
	assert.deepEqual(f.call('pexels', body, '', 'get_url', 'fixture-key'), { url: LOCAL_URL });
	assert.equal(fs.readFileSync(f.mirror, 'utf8').trim(), 'https://images.pexels.com/photos/1/fixture.jpeg');
	const api = f.requests().at(-2).split(' ').at(-1);
	assert.ok(api.startsWith('https://api.pexels.com/v1/curated'));
});

test('Unsplash falls back to the bundled client when no key is configured', t => {
	const f = fixture(t);
	assert.deepEqual(f.call('unsplash', JSON.stringify([{ urls: { regular: 'https://images.unsplash.com/fixture.jpg' } }])),
		{ url: LOCAL_URL });
	const request = f.requests()[0];
	assert.ok(request.includes('Authorization: Client-ID'));
	assert.equal(fs.readFileSync(f.mirror, 'utf8').trim(), 'https://images.unsplash.com/fixture.jpg');
});
