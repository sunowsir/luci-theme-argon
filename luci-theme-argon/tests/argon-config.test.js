'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const source = fs.readFileSync(path.join(__dirname, '../htdocs/luci-static/resources/view/argon-config.js'), 'utf8');
String.prototype.format = function(...values) {
	let index = 0;
	return String(this).replace(/%s/g, () => String(values[index++]));
};
String.format = format => format;

function fixture(options = {}) {
	const state = { notifications: [], reloads: 0, cleanups: [], events: [], rpcCalls: [], timers: [], nodes: {}, ...options };
	const E = (tag, attrs, children) => {
		const node = Object.assign(new EventTarget(), {
			tag, attrs, children,
			value: attrs?.value || '', disabled: !!attrs?.disabled,
			classList: { add() {} },
			setAttribute(key, value) { this.attrs[key] = value; },
			appendChild(child) { this.children.push(child); },
			querySelector() { return this.children.find(child => child.tag === 'input'); }
		});
		if (attrs && attrs.id)
			state.nodes[attrs.id] = node;
		return node;
	};
	const ui = {
		changes: { apply() { state.events.push('apply'); } },
		addNotification(title, node) { state.notifications.push(node.attrs); },
		createHandlerFn(context, fn) { return fn.bind(context); },
		uploadFile() {
			return state.uploadError ? Promise.reject(state.uploadError) : Promise.resolve({ name: '背景.jpg' });
		}
	};
	class Map {
		constructor() {
			state.map = this;
			this.readonly = state.readonly;
			this.sections = [];
			this.options = [];
		}
		section() {
			const section = { map: this, option: (type, name, title) => {
				const option = {
					map: this, name, title, choices: {},
					value(key, label) { this.choices[key] = label; },
					depends(key, value) {
					this.dependency = this.dependency || [];
					// One call adds one entry.  Entries are alternatives of
					// each other; the keys inside a single entry all have to
					// hold, which is why pairs of facts travel together.
					this.dependency.push(typeof key === 'object'
						? { ...key }
						: { [key]: value });
				},
					cbid(section) { return 'cbid.argon.' + section + '.' + name; },
					triggerValidation() { state.events.push('validate-' + name); },
					super(method, args) {
						assert.equal(method, 'renderWidget');
						if (typeof type === 'object') {
							const input = E('input', { type: 'text', value: args[2] ?? this.default, disabled: this.map.readonly }, []);
							input.addEventListener('change', () => state.events.push('change-' + name));
							return E('div', {}, [input]);
						}
						return { value: args[2], disabled: this.map.readonly };
					}
				};
				if (type === form.ListValue)
					Object.setPrototypeOf(option, form.ListValue.prototype);
				if (typeof type === 'object')
					Object.assign(option, type);
				this.options.push(option);
				return option;
			} };
			this.sections.push(section);
			return section;
		}
		save() {
			state.events.push('save-start');
			return (state.saveTask || Promise.resolve()).then(() => state.events.push('save-complete'));
		}
		render() { return this.sections.map(section => section.render ? section.render() : null); }
	}
	const form = { Map, TypedSection() {}, TableSection() {}, Button() {}, Value() {}, ListValue: function() {} };
	form.Value.extend = properties => properties;
	form.ListValue.prototype.renderWidget = function(section, index, value) {
		return { value, disabled: this.map.readonly, choices: Object.keys(this.choices), isConnected: true };
	};
	form.ListValue.prototype.cfgvalue = function(section, value) {
		if (arguments.length === 2)
			this.loadedValue = value;
		return this.loadedValue ?? state.settings?.[this.name];
	};
	const rpc = { declare(spec) { return () => {
		state.rpcCalls.push(spec.method);
		if (state[spec.method + 'Error'])
			return Promise.reject(state[spec.method + 'Error']);
		if (state[spec.method + 'Reply'] !== undefined)
			return Promise.resolve(state[spec.method + 'Reply']);
		return Promise.resolve(spec.method === 'avail' ? { avail: 100 } : { result: state[spec.method + 'Result'] || 0 });
	} } };
	const fileApi = {
		list() { return state.listError ? Promise.reject(state.listError) : Promise.resolve(state.files || [{ name: 'background.jpg', type: 'file', size: 10, mtime: 0 }]); },
		remove(filename) { state.cleanups.push(filename); return Promise.resolve(); }
	};
	const L = { dom: { callClassMethod(node, method, value) { assert.equal(method, 'setValue'); node.value = value; } }, bind: (fn, context) => fn.bind(context), resolveDefault: (promise, value) => Promise.resolve(promise).catch(() => value), resource: name => '/luci-static/resources/' + name };
	state.window = new EventTarget();
	// Timers are collected instead of fired, so a test can decide when the
	// work behind one is allowed to happen.
	state.window.setTimeout = function(fn) { state.timers.push(fn); return state.timers.length; };
	state.window.clearTimeout = function() {};
	// A form select answers with its value and remembers the marker the page
	// puts on it, which is all the widget asks of a real element.
	state.select = function(value) {
		return { value, attrs: {}, hasAttribute(key) { return key in this.attrs; },
			setAttribute(key, mark) { this.attrs[key] = mark; }, addEventListener() {} };
	};
	state.view = new Function('form', 'fs', 'rpc', 'uci', 'ui', 'view', 'L', 'E', '_', 'cbi_update_table', 'location', 'document', 'branding', 'window', 'updates', source)(
		form, fileApi, rpc, { load: () => Promise.resolve(), get: (config, section, key) => state.settings?.[key] }, ui, { extend: value => value }, L, E,
		value => value, (table, rows) => { state.rows = rows; }, { reload() { state.reloads++; } },
		{
			getElementById: id => state.nodes[id],
			// The page looks up its selects and the background player by
			// selector, so the fixture answers from a test's own map.
			querySelector: sel => (state.selects && sel in state.selects) ? state.selects[sel] : null,
			addEventListener() {}
		},
		{ load: () => Promise.resolve({ result: 0 }), render: () => E('div', {}, []) }, state.window,
		{ load: () => Promise.resolve({ result: 0 }), render: () => E('div', {}, []) }
	);
	state.render = async () => state.view.render(await state.view.load());
	state.button = name => state.map.options.find(option => option.name === name);
	return state;
}

test('apply starts only after saving finishes', async () => {
	let finish;
	const state = fixture({ saveTask: new Promise(resolve => { finish = resolve; }) });
	await state.render();
	const task = state.button('_save').onclick();
	assert.deepEqual(state.events, ['save-start']);
	finish();
	await task;
	assert.deepEqual(state.events, ['save-start', 'save-complete', 'apply']);
});

test('login style selector previews supported values and falls back for old configs', async () => {
	const state = fixture({ readonly: true });
	await state.render();
	const option = state.button('login_style');
	assert.deepEqual(Object.keys(option.choices), ['classic', 'centered']);
	assert.equal(option.default, 'classic');
	assert.equal(option.rmempty, false);
	for (const value of [undefined, '', 'classic', 'centered', '../invalid']) {
		const style = value === 'centered' ? 'centered' : 'classic';
		const node = option.renderWidget('global', 0, value);
		assert.equal(node.children[0].value, style);
		assert.equal(node.children[0].disabled, true);
		assert.deepEqual(node.children[0].choices, ['classic', 'centered']);
		assert.equal(node.children[1].attrs.src, '/luci-static/resources/argon-config/login-' + style + '.svg');
		assert.equal(node.children[1].attrs.alt, option.choices[style]);
		assert.ok(fs.existsSync(path.join(__dirname, '../htdocs/luci-static/resources/argon-config/login-' + style + '.svg')));
	}
	const preview = state.nodes[option.cbid('global') + '-preview'];
	for (const style of ['centered', 'classic']) {
		option.onchange(null, 'global', style);
		assert.equal(preview.src, '/luci-static/resources/argon-config/login-' + style + '.svg');
		assert.equal(preview.alt, option.choices[style]);
	}
});

test('failed saves are reported and never applied', async () => {
	const state = fixture({ saveTask: Promise.reject(new Error('validation failed')) });
	await state.render();
	await state.button('_save').onclick();
	assert.deepEqual(state.events, ['save-start']);
	assert.deepEqual(state.notifications, ['validation failed']);
});

test('failed background and space reads still render the settings', async () => {
	const state = fixture({ listError: new Error('missing directory'), availError: new Error('RPC unavailable') });
	const data = await state.view.load();
	assert.deepEqual(data[1], { avail: 0 });
	assert.deepEqual(data[2], []);
	assert.doesNotThrow(() => state.view.render(data));
	assert.equal(state.notifications.length, 2);
});

test('successful deletion reloads; failed RPC results and transport errors are reported', async () => {
	for (const options of [{}, { removeResult: 1 }, { removeError: new Error('permission denied') }]) {
		const state = fixture(options);
		await state.render();
		await state.rows[0][3].attrs.click();
		const success = !options.removeResult && !options.removeError;
		assert.equal(state.reloads, success ? 1 : 0);
		assert.equal(state.notifications.length, success ? 0 : 1);
	}
});

test('read-only sessions cannot click the delete button', async () => {
	const state = fixture({ readonly: true });
	await state.render();
	assert.equal(state.rows[0][3].attrs.disabled, true);
});

test('failed finalization cleans an uploaded temporary file and reports the error', async () => {
	for (const options of [{ renameResult: 255 }, { renameError: new Error('permission denied') }]) {
		const state = fixture(options);
		await state.render();
		await state.button('_upload_bg').onclick({ target: {} });
		assert.equal(state.reloads, 0);
		assert.equal(state.notifications.length, 1);
		assert.deepEqual(state.cleanups, ['/tmp/argon_background.tmp']);
	}
});

test('successful upload reloads; cancellation does not remove another upload', async () => {
	for (const options of [{}, { uploadError: new Error('cancelled') }]) {
		const state = fixture(options);
		await state.render();
		await state.button('_upload_bg').onclick({ target: {} });
		assert.equal(state.reloads, options.uploadError ? 0 : 1);
		assert.deepEqual(state.cleanups, []);
	}
});


test('integrated defaults keep local wallpapers and expose a masked Unsplash key', async () => {
 const state = fixture();
 await state.render();
 assert.equal(state.button('bg_type').default, 'wallpaper');
 assert.equal(state.button('online_wallpaper').default, 'none');
 assert.equal(state.button('unsplash_api_key').password, true);
 assert.equal(state.button('unsplash_api_key').retain, true);
 assert.equal(state.button('unsplash_api_key').rmempty, true);
 assert.deepEqual(state.button('unsplash_api_key').dependency,
	[{ online_wallpaper: 'unsplash', bg_type: 'wallpaper' }]);
 for (const name of ['blur', 'blur_dark'])
  assert.equal(state.button(name).datatype, 'and(ufloat,range(0,100))');
});

// LuCI shows a field when any one dependency entry holds, and an entry holds
// only when each of its keys matches, so this mirrors that rule.
function isShown(dependency, values) {
	return (dependency ?? []).some(entry =>
		Object.entries(entry).every(([key, want]) => values[key] === want));
}

test('each API key field follows only the source that needs it', async () => {
	const state = fixture();
	await state.render();
	const fields = ['unsplash_api_key', 'pexels_api_key', 'pixabay_api_key',
		'video_query', 'video_url', 'main_glass'];
	const cases = [
		// picture mode with Unsplash: only Unsplash's own key shows
		[{ bg_type: 'wallpaper', online_wallpaper: 'unsplash', video_source: 'none', main_background: '1' },
			{ unsplash_api_key: true, pexels_api_key: false, pixabay_api_key: false,
				video_query: false, video_url: false, main_glass: true }],
		// picture mode with Pexels: no stray Unsplash box beside it
		[{ bg_type: 'wallpaper', online_wallpaper: 'pexels', video_source: 'none', main_background: '1' },
			{ unsplash_api_key: false, pexels_api_key: true, pixabay_api_key: false,
				video_query: false, video_url: false, main_glass: true }],
		// sources that need no key at all
		[{ bg_type: 'wallpaper', online_wallpaper: 'bing', video_source: 'none', main_background: '1' },
			{ unsplash_api_key: false, pexels_api_key: false, pixabay_api_key: false,
				video_query: false, video_url: false, main_glass: true }],
		[{ bg_type: 'wallpaper', online_wallpaper: 'picsum', video_source: 'none', main_background: '1' },
			{ unsplash_api_key: false, pexels_api_key: false, pixabay_api_key: false,
				video_query: false, video_url: false, main_glass: true }],
		[{ bg_type: 'wallpaper', online_wallpaper: 'none', video_source: 'none', main_background: '1' },
			{ unsplash_api_key: false, pexels_api_key: false, pixabay_api_key: false,
				video_query: false, video_url: false, main_glass: true }],
		// video mode with a Pexels video: the shared key shows through the video
		[{ bg_type: 'video', online_wallpaper: 'picsum', video_source: 'pexels', main_background: '1' },
			{ unsplash_api_key: false, pexels_api_key: true, pixabay_api_key: false,
				video_query: true, video_url: false, main_glass: true }],
		// video mode without a Pexels video: nothing is asked for
		[{ bg_type: 'video', online_wallpaper: 'unsplash', video_source: 'none', main_background: '1' },
			{ unsplash_api_key: false, pexels_api_key: false, pixabay_api_key: false,
				video_query: false, video_url: false, main_glass: true }],
		// no background at all
		[{ bg_type: 'none', online_wallpaper: 'unsplash', video_source: 'pexels', main_background: '1' },
			{ unsplash_api_key: false, pexels_api_key: false, pixabay_api_key: false,
				video_query: false, video_url: false, main_glass: false }],
		// the glass effect rides on the admin wallpaper, not beside it; the
		// key of the chosen source still shows, since it is unrelated
		[{ bg_type: 'wallpaper', online_wallpaper: 'pexels', video_source: 'none', main_background: '0' },
			{ unsplash_api_key: false, pexels_api_key: true, pixabay_api_key: false,
				video_query: false, video_url: false, main_glass: false }],
		/* patch: add by sun.wang begin */
		// Pixabay keeps a key of its own, asked only while it fills the video
		[{ bg_type: 'video', online_wallpaper: 'picsum', video_source: 'pixabay', main_background: '1' },
			{ unsplash_api_key: false, pexels_api_key: false, pixabay_api_key: true,
				video_query: true, video_url: false, main_glass: true }],
		// the two sources that search without a key still ask for a search word
		[{ bg_type: 'video', online_wallpaper: 'picsum', video_source: 'mixkit', main_background: '1' },
			{ unsplash_api_key: false, pexels_api_key: false, pixabay_api_key: false,
				video_query: true, video_url: false, main_glass: true }],
		[{ bg_type: 'video', online_wallpaper: 'picsum', video_source: 'nasa', main_background: '1' },
			{ unsplash_api_key: false, pexels_api_key: false, pixabay_api_key: false,
				video_query: true, video_url: false, main_glass: true }],
		// a direct address replaces the search: no provider is asked at all
		[{ bg_type: 'video', online_wallpaper: 'picsum', video_source: 'custom', main_background: '1' },
			{ unsplash_api_key: false, pexels_api_key: false, pixabay_api_key: false,
				video_query: false, video_url: true, main_glass: true }],
		// a video source chosen while pictures are in use asks for nothing:
		// both facts have to hold before any video field appears
		[{ bg_type: 'wallpaper', online_wallpaper: 'picsum', video_source: 'pixabay', main_background: '1' },
			{ unsplash_api_key: false, pexels_api_key: false, pixabay_api_key: false,
				video_query: false, video_url: false, main_glass: true }],
/* patch: add by sun.wang end */
	];
	for (const [values, want] of cases)
		for (const name of fields)
			assert.equal(isShown(state.button(name).dependency, values), want[name],
				`${name} with ${JSON.stringify(values)}`);
});

test('read-only settings reject save, upload and delete handlers', async () => {
 const state = fixture({ readonly: true });
 await state.render();
 await state.button('_save').onclick();
 await state.button('_upload_bg').onclick({ target: {} });
 await state.rows[0][3].attrs.click();
 assert.deepEqual(state.events, []);
 assert.deepEqual(state.cleanups, []);
 assert.equal(state.reloads, 0);
});

test('dark appearance selectors default to automatic/shared and retain hidden custom values', async () => {
	for (const settings of [{}, { dark_primary: '#abc', blur: '5', blur_dark: '20' },
		{ dark_primary: '#abc', dark_primary_mode: 'auto', dark_glass_mode: 'inherit', blur_dark: '20' }]) {
		const state = fixture({ settings });
		await state.render();
		assert.equal(state.button('dark_primary_mode').cfgvalue('global'), settings.dark_primary_mode || (settings.dark_primary ? 'custom' : 'auto'));
		assert.equal(state.button('dark_glass_mode').cfgvalue('global'), settings.dark_glass_mode || (settings.blur_dark ? 'custom' : 'inherit'));
		for (const [name, selector] of [['dark_primary', 'dark_primary_mode'], ['blur_dark', 'dark_glass_mode'], ['transparency_dark', 'dark_glass_mode']]) {
			assert.deepEqual(state.button(name).dependency, [{ [selector]: 'custom' }]);
			assert.equal(state.button(name).retain, true);
		}
	}
});


test('background list excludes instructions, directories, and unsupported files', async () => {
 const files = [{ name: 'README.md', type: 'file' }, { name: 'folder.jpg', type: 'directory' },
  { name: 'script.html', type: 'file' }, { name: 'link.jpg', type: 'symlink' },
  { name: '背景.JPG', type: 'file' }, { name: 'video.webm', type: 'file' }];
 const state = fixture({ files });
 const data = await state.view.load();
 assert.deepEqual(data[2].map(file => file.name), ['背景.JPG', 'video.webm']);
});

test('both primary color fields synchronize the picker and preserve typed HEX values', async () => {
	const state = fixture();
	await state.render();
	for (const name of ['primary', 'dark_primary']) {
		const option = state.button(name);
		const node = option.renderWidget('global', 0, '#aBc');
		const [input, picker] = node.children;
		assert.equal(input.value, '#aBc');
		assert.equal(picker.value, '#aabbcc');
		assert.equal(picker.attrs['aria-label'], option.title);
		for (const value of ['#123456', '#ABC', '#000000', '#FFFFFF']) {
			input.value = value;
			input.dispatchEvent(new Event('input'));
			assert.equal(option.validate('global', value), true);
			assert.equal(input.value, value);
			assert.equal(picker.value, value.length === 4 ? '#aabbcc' : value.toLowerCase());
		}
		for (const value of ['', 'red', '#12', '#gggggg', '#12345678']) {
			input.value = value;
			input.dispatchEvent(new Event('input'));
			assert.notEqual(option.validate('global', value), true);
			assert.equal(input.value, value);
			assert.equal(picker.value, '#ffffff');
		}
		picker.value = '#13579b';
		picker.dispatchEvent(new Event('input'));
		assert.equal(input.value, '#13579b');
		assert.deepEqual(state.events.slice(-2), ['change-' + name, 'validate-' + name]);
		picker.value = '#2468ac';
		picker.dispatchEvent(new Event('change'));
		assert.equal(input.value, '#2468ac');
		const initial = option.renderWidget('global', 0, undefined).children;
		assert.equal(initial[0].value, option.default);
		assert.equal(initial[1].value, option.default);
	}
});

test('read-only color pickers remain disabled and cannot change the saved field', async () => {
	const state = fixture({ readonly: true });
	await state.render();
	for (const name of ['primary', 'dark_primary']) {
		const [input, picker] = state.button(name).renderWidget('global', 0, '#abc').children;
		assert.equal(input.disabled, true);
		assert.equal(picker.disabled, true);
		picker.value = '#123456';
		picker.dispatchEvent(new Event('input'));
		picker.dispatchEvent(new Event('change'));
		assert.equal(input.value, '#abc');
	}
	assert.deepEqual(state.events, []);
});

test('header mode changes synchronize the form without replacing other unsaved settings', async () => {
 const state = fixture({ settings: { mode: 'normal', primary: '#123456' } });
 await state.render();
 const option = state.button('mode');
 option.cfgvalue('global', 'light');
 assert.equal(option.cfgvalue('global'), 'light');
 const widget = option.renderWidget('global', 0, option.cfgvalue('global'));
 for (const mode of ['dark', 'light', 'normal']) {
  state.window.dispatchEvent(new CustomEvent('argon-appearance-saved', { detail: { mode } }));
  assert.equal(widget.value, mode);
  assert.equal(option.cfgvalue('global'), mode);
  assert.equal(state.settings.primary, '#123456');
  assert.deepEqual(state.events, []);
 }
 widget.isConnected = false;
 state.window.dispatchEvent(new CustomEvent('argon-appearance-saved', { detail: { mode: 'dark' } }));
 assert.equal(widget.value, 'normal');
});

/* patch: add by sun.wang begin */
// The buttons answer through promises, so a test has to let the waiting work
// run before it can read what the page ended up doing.
function settled() {
	return new Promise(resolve => setImmediate(resolve));
}

test('a save that leaves the stored video behind the settings asks for a new one', async () => {
	const cases = [
		// the video no longer matches the settings, so the router is asked
		[{ result: 0, state: 'idle', video_stale: 1 }, true],
		// the stored clip still describes what is set, so nothing is asked
		[{ result: 0, state: 'idle', video_stale: 0 }, false],
		// a refresh is already under way, and it must not be doubled
		[{ result: 0, state: 'running', video_stale: 1 }, false]
	];
	for (const [status, asked] of cases) {
		const state = fixture({ statusReply: status });
		await state.render();
		await state.button('_save').onclick();
		assert.equal(state.rpcCalls.includes('video_refresh'), asked, JSON.stringify(status));
	}
});

test('a refused video refresh is not reported as a broken save', async () => {
	const state = fixture({
		statusReply: { result: 0, state: 'idle', video_stale: 1 },
		video_refreshReply: { result: 3, retry_at: 12 }
	});
	await state.render();
	await state.button('_save').onclick();
	assert.deepEqual(state.notifications, []);
});

test('asking for another video hands the player a fresh address', async () => {
	const steps = [];
	const source = { src: '/luci-static/argon/img/bg.mp4' };
	const player = {
		querySelector: () => source,
		load() { steps.push('load'); },
		play() { steps.push('play'); return Promise.resolve(); }
	};
	const state = fixture({
		statusReply: { result: 0, state: 'done', video_url: '/luci-static/argon/img/bg.mp4',
			video_source: 'pexels', video_updated_at: 1 }
	});
	await state.render();
	state.selects = { 'select[id$="bg_type"]': state.select('video'),
		'.argon-background-layer video.main-bg': player };
	const widget = state.button('_wallpaper_refresh').renderWidget('global', 0, undefined);
	widget.children[0].children[0].dispatchEvent(new Event('click'));
	await settled();
	assert.match(source.src, /^\/luci-static\/argon\/img\/bg\.mp4\?t=\d+$/);
	assert.deepEqual(steps, ['load', 'play']);
});

test('asking for another wallpaper gives the picture a fresh address', async () => {
	const image = { src: '/luci-static/argon/img/bg.jpg' };
	const state = fixture({
		statusReply: { result: 0, state: 'done', url: '/luci-static/argon/img/bg.jpg', source: 'picsum' }
	});
	await state.render();
	state.selects = { 'select[id$="bg_type"]': state.select('wallpaper') };
	state.nodes['main-bg'] = { querySelector: () => image };
	const widget = state.button('_wallpaper_refresh').renderWidget('global', 0, undefined);
	widget.children[0].children[0].dispatchEvent(new Event('click'));
	await settled();
	assert.match(image.src, /^\/luci-static\/argon\/img\/bg\.jpg\?t=\d+$/);
});

test('the video size limit takes a unit suffix and refuses sizes outside the range', async () => {
	const state = fixture();
	await state.render();
	const limit = state.button('max_video_bytes');

	// An integer range datatype would reject every written unit, so the field
	// deliberately carries no datatype and validates the text itself.
	assert.equal(limit.datatype, undefined);
	assert.equal(limit.validate('global', ''), true);
	assert.equal(limit.validate('global', '  '), true);
	assert.equal(limit.validate('global', '33554432'), true);
	assert.equal(limit.validate('global', '16M'), true);
	assert.equal(limit.validate('global', '16mb'), true);
	assert.equal(limit.validate('global', '1M'), true);
	assert.equal(limit.validate('global', '512M'), true);
	assert.match(limit.validate('global', '512K'), /between 1M and 512M/);
	assert.match(limit.validate('global', '513M'), /between 1M and 512M/);
	assert.match(limit.validate('global', 'sixteen'), /Expecting/);
	assert.match(limit.validate('global', '16 G'), /Expecting/);
});
/* patch: add by sun.wang end */

/* patch: add by sun.wang begin */
test('the background type hides the settings that serve one', async () => {
	const state = fixture();
	await state.render();
	// The fold, and every row behind it, answer to the background type: a
	// page with no background has no wallpaper or video setting left to show.
	const rows = ['_advanced_toggle', 'get_timeout', 'reso_x', 'reso_y',
		'refresh_cooldown', 'log_level', 'wallpaper_delivery', 'max_video_bytes',
		'_wallpaper_refresh', 'online_wallpaper', 'video_source',
		'main_background', 'main_glass'];
	const cases = [
		['none', { _advanced_toggle: false, get_timeout: false, reso_x: false,
			reso_y: false, refresh_cooldown: false, log_level: false,
			wallpaper_delivery: false, max_video_bytes: false,
			_wallpaper_refresh: false, online_wallpaper: false,
			video_source: false, main_background: false, main_glass: false }],
		['wallpaper', { _advanced_toggle: true, get_timeout: true, reso_x: true,
			reso_y: true, refresh_cooldown: true, log_level: true,
			wallpaper_delivery: true, max_video_bytes: false,
			_wallpaper_refresh: true, online_wallpaper: true,
			video_source: false, main_background: true, main_glass: true }],
		['video', { _advanced_toggle: true, get_timeout: true, reso_x: false,
			reso_y: false, refresh_cooldown: true, log_level: true,
			wallpaper_delivery: false, max_video_bytes: true,
			_wallpaper_refresh: true, online_wallpaper: false,
			video_source: true, main_background: true, main_glass: true }],
	];
	for (const [bg_type, want] of cases)
		for (const name of rows)
			assert.equal(isShown(state.button(name).dependency, {
				bg_type, online_wallpaper: 'bing', video_source: 'pexels', main_background: '1'
			}), want[name], `${name} with bg_type ${bg_type}`);
	// The video list opens on the theme's own media, not on the absence of one,
	// which is the way the picture source already words the same choice.
	assert.equal(state.button('video_source').choices.none, 'Built-in');
});
/* patch: add by sun.wang end */
