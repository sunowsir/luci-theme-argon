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
const { execFileSync, spawnSync } = require('node:child_process');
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
	const counter = path.join(dir, 'counter');
	/* patch: modify by sun.wang begin */
	const state = path.join(dir, 'state');
	const rate = path.join(dir, 'rate');
	/* patch: modify by sun.wang end */

	fs.writeFileSync(path.join(bin, 'uci'), `#!/bin/sh
case "$*" in
	*online_wallpaper) printf '%s\\n' "$WALLPAPER_SOURCE" ;;
	*get_timeout) printf '5\\n' ;;
	*reso_x) printf '2560\\n' ;;
	*reso_y) printf '1440\\n' ;;
	# patch: modify by sun.wang begin
	# The two providers keep separate keys, so the stub tells them apart.
	*pexels_api_key) printf '%s\\n' "$PEXELS_KEY" ;;
	*unsplash_api_key) printf '%s\\n' "$UNSPLASH_KEY" ;;
	*use_api_key|*legacy_wallpaper_api_key) : ;;
	# patch: modify by sun.wang begin
	# A long cooldown keeps the refusal deterministic for the suite.
	*refresh_cooldown) printf '3600\\n' ;;
	*wallpaper_delivery) printf '%s\n' "$WALLPAPER_DELIVERY" ;;
	# patch: modify by sun.wang end
	# The suite must not write to the host syslog while it runs.
	*log_level) printf 'quiet\\n' ;;
	# patch: modify by sun.wang end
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
out=''; headers=0; url=''; write_out=''
while [ $# -gt 0 ]; do
	case "$1" in
		-o) out="$2"; shift 2 ;;
		-D) headers=1; shift 2 ;;
		--url) url="$2"; shift 2 ;;
		-w) write_out="$2"; shift 2 ;;
		-H|--header|-A|--max-time) shift 2 ;;
		-*) shift ;;
		*) url="$1"; shift ;;
	esac
done
[ "$FETCH_MODE" != failure ] || exit 1
# patch: add by sun.wang begin
# Fail only the transfer that writes a file, so the URL lookup still answers
# and a download failure can be told apart from a source failure.
[ "$FETCH_MODE" != download-failure ] || { [ -z "$out" ] || [ "$out" = /dev/null ]; } || exit 1
# patch: add by sun.wang end
case "$url" in
	*picsum.photos*)
		[ "$headers" = 1 ] && printf 'HTTP/2 302\\nlocation: ${PICSUM_URL}\\n\\n' ;;
	*bing.com/HPImageArchive*)
		# patch: modify by sun.wang begin
		# The daily archive answers with several pictures when more are asked
		# for, so the stub serves three in that case.
		case "$*" in
		*n=8*) printf '{"images":[{"url":"/th?id=Fixture_1_UHD.jpg&w=3840&h=2160&rs=1"},{"url":"/th?id=Fixture_2_UHD.jpg&w=3840&h=2160&rs=1"},{"url":"/th?id=Fixture_3_UHD.jpg&w=3840&h=2160&rs=1"}]}\\n' ;;
		*) printf '{"images":[{"url":"/th?id=Fixture_UHD.jpg&w=3840&h=2160&rs=1"}]}\\n' ;;
		esac ;;
		# patch: modify by sun.wang end
	*api.pexels.com*|*api.unsplash.com*) printf '%s' "$FETCH_PAYLOAD" ;;
esac
# patch: modify by sun.wang begin
# A real JPEG header and a plausible size, so the download verification in the
# script accepts the fixture the way it accepts a genuine picture. The tiny and
# bogus modes answer with an error page that still claims to be an image.
# Every transfer carries a fresh counter, so a test can tell a rejected reply
# apart from one that merely produced identical bytes.
if [ -n "$out" ]; then
	n=$(( $(cat "$COUNTER" 2>/dev/null || echo 0) + 1 ))
	echo "$n" > "$COUNTER"
	case "$FETCH_MODE" in
	tiny) printf '\\377\\330\\377' > "$out" ;;
	bogus) { printf '<html>'; head -c 12000 /dev/zero; } > "$out" ;;
	*) { printf '\\377\\330\\377'; head -c 12000 /dev/zero; printf '%s' "$n"; } > "$out" ;;
	esac
fi
[ -z "$write_out" ] || printf '%s %s' "\${FETCH_TYPE:-image/jpeg}" "$(wc -c < "$out" 2>/dev/null || echo 0)"
# patch: modify by sun.wang end
`, { mode: 0o755 });

	const stub = `
json_init() { json_fields=''; }
json_add_object() { :; }
json_close_object() { :; }
# patch: modify by sun.wang begin
# Every key the service reports has to reach the caller, not just the URL.
json_add_string() { json_fields="$json_fields\\"$1\\":\\"$2\\","; }
json_add_int() { json_fields="$json_fields\\"$1\\":$2,"; }
json_dump() { printf '{%s}\\n' "\${json_fields%,}"; }
json_cleanup() { json_fields=''; }
# patch: modify by sun.wang end
`;

	const script = path.join(dir, 'rpc.sh');
	const source = fs.readFileSync(path.join(__dirname, '../root/usr/libexec/rpcd/luci.argon_wallpaper'), 'utf8')
		.replace('. /lib/functions.sh\n. /usr/share/libubox/jshn.sh', stub)
		.replace("BACKGROUND_IMG_FPATH='/www/luci-static/argon/img/bg.jpg'", `BACKGROUND_IMG_FPATH='${picture}'`)
		.replace("MIRROR_URL='/var/run/argon_running_bg.url'", `MIRROR_URL='${mirror}'`)
		.replace('CACHE="/var/run/argon_${WEB_PIC_SRC}.url"', `CACHE="${cacheDir}/argon_\${WEB_PIC_SRC}.url"`)
		.replace('WRLOCK="/var/lock/argon_${WEB_PIC_SRC}.lock"', `WRLOCK="${cacheDir}/argon_\${WEB_PIC_SRC}.lock"`)
		/* patch: modify by sun.wang begin */
		.replace("STATE_FILE='/var/run/argon_wallpaper.state'", `STATE_FILE='${state}'`)
		.replace("RATE_FILE='/var/run/argon_wallpaper.ratelimit'", `RATE_FILE='${rate}'`);
	/* patch: modify by sun.wang end */
	fs.writeFileSync(script, source);

	return {
		cache: source => path.join(cacheDir, `argon_${source}.url`), mirror, picture,
		requests: () => fs.existsSync(requests) ? fs.readFileSync(requests, 'utf8').trim().split('\n').filter(Boolean) : [],
		call(source = 'picsum', body = '', mode = '', method = 'get_url', key = '', type = '', pexelsKey = '', delivery = '', device = '') {
			return JSON.parse(execFileSync('sh', [script, 'call', method], {
				input: '{}\n', encoding: 'utf8', timeout: 5000,
				env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH,
					REQUESTS: requests, WALLPAPER_SOURCE: source, UNSPLASH_KEY: key, PEXELS_KEY: pexelsKey,
					FETCH_PAYLOAD: body, FETCH_MODE: mode, FETCH_TYPE: type, WALLPAPER_DELIVERY: delivery,
					ARGON_STORAGE_DEVICE: device,
					COUNTER: counter, PICSUM_URL: PICSUM_URL }
			}));
		},
		/* patch: add by sun.wang begin */
		delivery(device) {
			return JSON.parse(execFileSync('sh', [script, 'call', 'status'], {
				env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH,
					ARGON_STORAGE_DEVICE: device, WALLPAPER_DELIVERY: 'auto' },
				encoding: 'utf-8',
			})).delivery;
		},

		status() {
			return JSON.parse(execFileSync('sh', [script, 'call', 'status'], {
				input: '{}\n', encoding: 'utf8', timeout: 5000,
				env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH,
					WALLPAPER_SOURCE: 'picsum' }
			}));
		}
		/* patch: add by sun.wang end */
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
	/* patch: modify by sun.wang begin */
	// The theme asks the Chinese endpoint, which answers from a domestic
	// address and serves the Chinese edition of the daily picture.
	const bing = 'https://cn.bing.com/th?id=Fixture_UHD.jpg&w=2560&h=1440&rs=1';
	/* patch: modify by sun.wang end */
	assert.equal(fs.readFileSync(f.mirror, 'utf8').trim(), bing);
});

/* patch: add by sun.wang begin */
test('a manual refresh starts in the background and reports its end', async t => {
	const f = fixture(t);
	f.call();
	assert.deepEqual(f.call('picsum', '', '', 'next'), { result: 0, state: 'running', retry_at: 0 });
	await until(() => f.status().state === 'done');
	assert.equal(f.status().state, 'done');
});

test('a second manual refresh is refused while the cooldown lasts', async t => {
	const f = fixture(t);
	f.call();
	f.call('picsum', '', '', 'next');
	await until(() => f.status().state === 'done');
	const refused = f.call('picsum', '', '', 'next');
	assert.equal(refused.result, 3);
	assert.ok(refused.retry_at > 0);
});

test('the status of a service that never ran is idle', t => {
	const f = fixture(t);
	const state = f.status();
	assert.equal(state.state, 'idle');
	// The page shows the source in use and how long the automatic refresh
	// still has to wait, so both travel with the status.
	assert.equal(state.source, 'picsum');
	assert.equal(typeof state.next_refresh, 'number');
	// The page asks whether the source it is about to choose can answer, and
	// only the saved key reaches the router, so the router reports it.
	assert.equal(state.key_ready, 1);
});
/* patch: add by sun.wang end */

/* patch: add by sun.wang begin */
test('the automatic delivery follows the storage the router keeps', t => {
	const f = fixture(t);

	// Raw flash wears out under a write every hour, so the picture goes
	// straight to the browser there.
	assert.equal(f.delivery('/dev/mtd0'), 'browser');
	assert.equal(f.delivery('/dev/mtdblock5'), 'browser');
	assert.equal(f.delivery('/dev/ubiblock0'), 'browser');

	// A disk does not, so the router keeps the picture.
	assert.equal(f.delivery('/dev/mmcblk0'), 'router');
	assert.equal(f.delivery('/dev/sda1'), 'router');
	assert.equal(f.delivery('/dev/loop0'), 'router');

	// An unknown device is treated with care and kept on the router.
	assert.equal(f.delivery('/dev/whatever'), 'router');
	assert.equal(f.delivery(''), 'router');
});
/* patch: add by sun.wang end */

/* patch: add by sun.wang begin */
test('the router delivery stores the picture and serves it from the router', t => {
	const f = fixture(t);
	assert.deepEqual(f.call('picsum', '', '', 'get_url', '', '', '', 'router'), { url: LOCAL_URL });
	assert.ok(fs.statSync(f.picture).size > 0);
});

test('the browser delivery leaves the picture on the source and writes nothing', t => {
	const f = fixture(t);
	assert.deepEqual(f.call('picsum', '', '', 'get_url', '', '', '', 'browser'), { url: PICSUM_URL });
	assert.ok(!fs.existsSync(f.picture));
});
/* patch: add by sun.wang end */

/* patch: add by sun.wang begin */
test('no online video is reported when the source is switched off', t => {
	const f = fixture(t);
	assert.deepEqual(f.call('picsum', '', '', 'get_video_url'), { url: '', mime: '' });
});

test('the online video needs its key like the picture does', t => {
	const f = fixture(t);
	// Without a key the source cannot answer, so nothing is stored and the
	// page keeps the background it has.
	f.call('picsum', '', '', 'get_video_url');
	assert.ok(!fs.existsSync(path.join(path.dirname(f.picture), 'bg.mp4')));
});
/* patch: add by sun.wang end */

/* patch: add by sun.wang begin */
test('a failed download leaves the cache on the URL the picture holds', t => {
	const f = fixture(t);
	f.call();
	const picture = fs.readFileSync(f.picture);
	const mirror = fs.readFileSync(f.mirror, 'utf8').trim();
	// Bing keeps its own cache file, so the lookup always reaches a real
	// download; that download fails while the URL itself resolves.
	f.call('bing', '', 'download-failure');
	// The stored picture still holds the Picsum URL, so the cache must not
	// advance to the Bing one; advancing would make every later request see
	// the two records disagree and fetch again.
	const bingCache = fs.existsSync(f.cache('bing')) ? fs.readFileSync(f.cache('bing'), 'utf8').trim() : '';
	assert.equal(bingCache, '');
	assert.equal(fs.readFileSync(f.mirror, 'utf8').trim(), mirror);
	assert.deepEqual(fs.readFileSync(f.picture), picture);
});
/* patch: add by sun.wang end */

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
	/* patch: modify by sun.wang begin */
	assert.deepEqual(f.call('pexels', body, '', 'get_url', '', '', 'fixture-key'), { url: LOCAL_URL });
	/* patch: modify by sun.wang end */
	assert.equal(fs.readFileSync(f.mirror, 'utf8').trim(), 'https://images.pexels.com/photos/1/fixture.jpeg');
	/* patch: modify by sun.wang begin */
	// The request line now ends with the write-out format, so the endpoint is
	// matched anywhere in the recorded arguments instead of as the last token.
	assert.ok(f.requests().at(-2).includes('https://api.pexels.com/v1/curated'));
	/* patch: modify by sun.wang end */
});

/* patch: add by sun.wang begin */
test('Pexels reads its own key field', t => {
	const f = fixture(t);
	const body = JSON.stringify({
		per_page: 1,
		photos: [{ width: 4000, height: 3000, src: { original: 'https://images.pexels.com/photos/1/fixture.jpeg' } }]
	});
	f.call('pexels', body, '', 'get_url', 'unsplash-key', '', 'pexels-only');
	assert.ok(f.requests().at(-2).includes('Authorization: pexels-only'));
});

test('Pexels without its own key falls back to the shared field', t => {
	const f = fixture(t);
	const body = JSON.stringify({
		per_page: 1,
		photos: [{ width: 4000, height: 3000, src: { original: 'https://images.pexels.com/photos/1/fixture.jpeg' } }]
	});
	// The fallback keeps a setup that predates the split working after an
	// upgrade; the service reports it so the owner can move the key.
	assert.deepEqual(f.call('pexels', body, '', 'get_url', 'shared-key'), { url: LOCAL_URL });
	assert.ok(f.requests().at(-2).includes('Authorization: shared-key'));
});
/* patch: add by sun.wang end */

test('Unsplash falls back to the bundled client when no key is configured', t => {
	const f = fixture(t);
	assert.deepEqual(f.call('unsplash', JSON.stringify([{ urls: { regular: 'https://images.unsplash.com/fixture.jpg' } }])),
		{ url: LOCAL_URL });
	const request = f.requests()[0];
	assert.ok(request.includes('Authorization: Client-ID'));
	assert.equal(fs.readFileSync(f.mirror, 'utf8').trim(), 'https://images.unsplash.com/fixture.jpg');
});

/* patch: add by sun.wang begin */
// The byte check needs xxd, which is not a base dependency on every host.
const hasXxd = spawnSync('sh', ['-c', 'command -v xxd >/dev/null']).status === 0;

// A stale cache plus a missing mirror record forces a real download, so the
// reply reaches the verification instead of being restamped away.
function forceDownload(f, source) {
	fs.rmSync(f.mirror);
	const stale = new Date(Date.now() - 7200000);
	fs.utimesSync(f.cache(source), stale, stale);
}

test('a reply below the size floor is rejected and the stored picture survives', t => {
	const f = fixture(t);
	f.call();
	const before = fs.readFileSync(f.picture);
	forceDownload(f, 'picsum');
	f.call('picsum', '', 'tiny');
	assert.deepEqual(fs.readFileSync(f.picture), before);
});

test('a reply with a non-image type is rejected and the stored picture survives', t => {
	const f = fixture(t);
	f.call();
	const before = fs.readFileSync(f.picture);
	forceDownload(f, 'picsum');
	f.call('picsum', '', '', 'get_url', '', 'text/html');
	assert.deepEqual(fs.readFileSync(f.picture), before);
});

test('a reply that is not a picture is rejected and the stored picture survives', { skip: !hasXxd }, t => {
	const f = fixture(t);
	f.call();
	const before = fs.readFileSync(f.picture);
	forceDownload(f, 'picsum');
	f.call('picsum', '', 'bogus');
	assert.deepEqual(fs.readFileSync(f.picture), before);
});
/* patch: add by sun.wang end */
