'use strict';
'require form';
'require argon.branding as branding';
'require argon.updates as updates';
'require fs';
'require rpc';
'require uci';
'require ui';
'require view';

var callAvailSpace = rpc.declare({
	object: 'luci.argon',
	method: 'avail',
	raise: true,
	expect: { '': { avail: 0 } }
});

var callRemoveArgon = rpc.declare({
	object: 'luci.argon',
	method: 'remove',
	params: ['filename'],
	raise: true,
	expect: { '': {} }
});

var callRenameArgon = rpc.declare({
	object: 'luci.argon',
	method: 'rename',
	params: ['newname'],
	raise: true,
	expect: { '': {} }
});

/* patch: add by sun.wang begin */
var callWallpaperNext = rpc.declare({
	object: 'luci.argon_wallpaper',
	method: 'next',
	raise: true,
	expect: { '': { result: 0, state: '', retry_at: 0 } }
});

var callWallpaperRedownload = rpc.declare({
	object: 'luci.argon_wallpaper',
	method: 'redownload',
	raise: true,
	expect: { '': { result: 0, state: '', retry_at: 0 } }
});

// patch: add by sun.wang begin
// Ask the router for a newer video. It runs in the background like the
// picture does, and reports through the same status line.
var callVideoRefresh = rpc.declare({
	object: 'luci.argon_wallpaper',
	method: 'video_refresh',
	raise: true,
	expect: { '': { result: 0, state: '', retry_at: 0 } }
});
// patch: add by sun.wang end

var callWallpaperStatus = rpc.declare({
	object: 'luci.argon_wallpaper',
	method: 'status',
	raise: true,
	expect: { '': { result: 0, state: '', detail: '', updated_at: 0, source: '', asked_source: '', key_ready: 0, next_refresh: 0, url: '', delivery: '' } }
});

// The page follows the settings it shows right now, so a button turns off as
// soon as the source changes.
var WALLPAPER_POLL_LIMIT = 20;

// The control of the page that is on screen, and whether the fields it
// follows are already watched.
var wallpaperControl = null;
var wallpaperFieldListener = false;

// The two buttons ask the router for another wallpaper or for the current one
// once more, and the line below reports what the service is doing.
function wallpaperRefresh() {
	var busy = false;
	var timer = null;
	var polls = 0;

	var status = E('span', { 'class': 'argon-wallpaper-status' });
	// patch: add by sun.wang begin
	// The buttons follow the mode that is in use: in picture mode they ask
	// for another wallpaper; in video mode they refresh the video.
	// patch: add by sun.wang end
	var next = E('button', { 'class': 'cbi-button cbi-button-action', type: 'button' },
		_('Another wallpaper'));
	var again = E('button', { 'class': 'cbi-button', type: 'button' },
		_('Download again'));

	function selectedSource() {
		var select = document.querySelector('select[id$="online_wallpaper"]');

		return select ? select.value : 'none';
	}

	// patch: add by sun.wang begin
	function selectedBgType() {
		var select = document.querySelector('select[id$="bg_type"]');

		return select ? select.value : 'none';
	}

	// patch: add by sun.wang begin
	// The refresh line reports the background that is actually on screen, so
	// it calls the thing by the name of the mode in use: a video in video
	// mode, a picture in picture mode.  The word keeps the status line in
	// step with the "another video / another wallpaper" buttons above it.
	function bgWord() {
		return selectedBgType() == 'video' ? _('Video') : _('Wallpaper');
	}
	// patch: add by sun.wang end

	function refreshButtons() {
		if (selectedBgType() == 'video') {
			next.textContent = _('Another video');
			again.textContent = _('Download video again');
		} else {
			next.textContent = _('Another wallpaper');
			again.textContent = _('Download again');
		}
	}
	refreshButtons();

		// patch: add by sun.wang begin
		// The buttons live inside the picture's block, so they reword
		// themselves whenever the background type select moves.
		function watchSources() {
			var v = document.querySelector('select[id$="bg_type"]');

			// The select is only on the page once its block is drawn, so
			// keep asking until it is, then wire it up once.
			if (!v)
				return window.setTimeout(watchSources, 100);
			if (v.hasAttribute('data-argon-watch'))
				return;
			v.setAttribute('data-argon-watch', '1');
			v.addEventListener('change', refreshButtons);
			// The widget is drawn before the select reaches the page, so the
			// first pass could not see it.  Reword now that it can.
			refreshButtons();
		}
		watchSources();
		// patch: add by sun.wang end

	function setEnabled(value) {
		next.disabled = !value;
		again.disabled = !value;
	}

	function describeTime(stamp) {
		return new Date(stamp * 1000).toLocaleTimeString();
	}

	// patch: add by sun.wang begin
	// The providers are proper nouns, so the status line can name one of them
	// without a lookup. Only the direct URL needs a word of its own.
	function videoName(source) {
		switch (source) {
		case 'pexels':
			return 'Pexels';
		case 'pixabay':
			return 'Pixabay';
		case 'mixkit':
			return 'Mixkit';
		case 'nasa':
			return 'NASA';
		case 'custom':
			return _('Direct URL');
		default:
			return source || _('unknown');
		}
	}
	// patch: add by sun.wang end

	// The stored picture keeps the same path, so the browser needs a fresh
	// URL to leave its own copy behind.
	function applyPicture(url) {
		var holder = document.getElementById('main-bg');
		var image = holder ? holder.querySelector('img') : null;

		if (!image)
			return;
		// The router knows whether the picture comes from its own storage or
		// from the source, so its answer is the address to use.
		var base = url || image.src;

		image.src = base.split('?')[0] + '?t=' + Date.now();
	}

	// patch: add by sun.wang begin
	// The video is stored on the router under one path, so the page has to
	// hand the player a fresh address and make it load again; without this
	// the background keeps playing the copy the browser already has.
	function applyVideo(url) {
		var video = document.querySelector('.argon-background-layer video.main-bg');
		var source = video ? video.querySelector('source') : null;

		if (!video || !source || !url)
			return;

		source.src = url.split('?')[0] + '?t=' + Date.now();
		video.load();

		var attempt = video.play();
		if (attempt && attempt.catch)
			attempt.catch(function() {});
	}
	// patch: add by sun.wang end

	// The buttons follow the settings the router actually runs on, so the
	// saved source and its key decide, not the pending form.
	function updateAvailability() {
		callWallpaperStatus().then(function(state) {
			// patch: add by sun.wang begin
			// When a video leads the page the picture's facts do not apply,
			// so the line reports the video's own state instead.
			if (selectedBgType() == 'video') {
				if (state.video_url) {
					setEnabled(true);
					// patch: modify by sun.wang begin
					// The line names the provider that is actually in use,
					// which is no longer always the one Pexels.
					status.textContent = _('Video: %s').format(videoName(state.video_source)) +
						' · ' + _('Refreshed: %s').format(describeTime(state.video_updated_at));
					// patch: modify by sun.wang end
				} else if (!state.video_key_ready) {
					// patch: add by sun.wang begin
					// A provider that needs a key says so, instead of the
					// page claiming there is simply no video yet.
					setEnabled(false);
					status.textContent = _('This video source needs an API access key. Save it first.');
					// patch: add by sun.wang end
				} else {
					setEnabled(false);
					status.textContent = _('No video is stored yet. Save the settings to download one.');
				}
				return;
			}
			// patch: add by sun.wang end
			if (state.source === 'none') {
				setEnabled(false);
				status.textContent = _('The built-in wallpaper is in use.');
				return;
			}

			// Only the saved key reaches the router, so the router alone can
			// tell whether the source is able to answer.
			if (!state.key_ready) {
				setEnabled(false);
				status.textContent = _('This source needs an API access key. Save it first.');
				return;
			}

			if (selectedSource() !== state.source) {
				setEnabled(false);
				status.textContent = _('Save the settings to use the new source.');
				return;
			}

			setEnabled(!busy);

			if (!busy && state.state !== 'running')
				showServiceState(state);
		}).catch(function() {
			setEnabled(!busy);
		});
	}

	function stopPolling() {
		if (timer !== null) {
			window.clearTimeout(timer);
			timer = null;
		}
	}

	function poll() {
		callWallpaperStatus().then(function(state) {
			if (state.state === 'running' && polls < WALLPAPER_POLL_LIMIT) {
				polls++;
				timer = window.setTimeout(poll, 700);
				return;
			}

			stopPolling();
			busy = false;

			if (state.state === 'running') {
				status.textContent = _('The refresh is taking longer than usual.');
				updateAvailability();
				return;
			}

			if (state.state === 'done') {
				status.textContent = _('The %s was updated.').format(bgWord());
				// patch: add by sun.wang begin
				// In video mode the answer is a video, so the player is the
				// thing to refresh; the picture line of the reply belongs to
				// a background that is not on screen.
				if (selectedBgType() == 'video')
					applyVideo(state.video_url);
				else
					applyPicture(state.url);
				// patch: add by sun.wang end
				updateAvailability();
				return;
			}

			if (state.state === 'busy') {
				status.textContent = _('Another refresh is still running.');
				updateAvailability();
				return;
			}

			status.textContent = _('The %s could not be refreshed.').format(bgWord());
			updateAvailability();
		}).catch(function() {
			stopPolling();
			busy = false;
			setEnabled(true);
			status.textContent = _('The %s service did not answer.').format(bgWord());
		});
	}

	function run(call) {
		if (busy)
			return;

		busy = true;
		polls = 0;
		setEnabled(false);
		status.textContent = _('Working...');

		call().then(function(result) {
			if (result.result === 3) {
				busy = false;
				setEnabled(true);
				status.textContent = _('Please wait %d seconds before asking again.')
					.format(result.retry_at || 0);
				return;
			}

			if (result.result !== 0) {
				busy = false;
				setEnabled(true);
				status.textContent = _('The %s could not be refreshed.').format(bgWord());
				return;
			}

			poll();
		}).catch(function() {
			// patch: modify by sun.wang begin
			// The answer is the only thing the user gets from a click, so a
			// refused or failed call must not be papered over by the status
			// line that follows it.
			busy = false;
			setEnabled(true);
			status.textContent = _('The %s service did not answer.').format(bgWord());
			// patch: modify by sun.wang end
		});
	}

	// patch: add by sun.wang begin
	next.addEventListener('click', function() {
		if (selectedBgType() == 'video')
			run(callVideoRefresh);
		else
			run(callWallpaperNext);
	});
	again.addEventListener('click', function() {
		if (selectedBgType() == 'video')
			run(callVideoRefresh);
		else
			run(callWallpaperRedownload);
	});
	// patch: add by sun.wang end

	// A hidden page has no use for the running job, and the browser throttles
	// the timers of a hidden page anyway.
	document.addEventListener('visibilitychange', function() {
		if (document.hidden)
			stopPolling();
		else if (busy && timer === null)
			poll();
	});

	wallpaperControl = { update: updateAvailability };

	// The fields the buttons follow may appear and disappear while the page
	// is on screen, so the page as a whole is watched instead of the fields
	// themselves.
	if (!wallpaperFieldListener) {
		wallpaperFieldListener = true;

		var onFieldChange = function(ev) {
			var node = ev.target;

			if (!node || !node.id || !/(^|[._])(online_wallpaper|pexels_api_key|pixabay_api_key|video_source|video_url|bg_type)$/.test(node.id))
				return;
			// The dependent fields are redrawn after the change, so the
			// answer is read a moment later.
			window.setTimeout(function() {
				if (wallpaperControl)
					wallpaperControl.update();
			}, 50);
		};

		document.addEventListener('change', onFieldChange, true);
		document.addEventListener('input', onFieldChange, true);
	}

	// The fields the buttons follow are rendered before this one, but the
	// section is only attached to the page afterwards.
	window.setTimeout(function() {
		updateAvailability();

		callWallpaperStatus().then(function(state) {
			if (state.state === 'running') {
				busy = true;
				polls = 0;
				poll();
				return;
			}
			if (state.state === 'done' || state.state === 'failed')
				showServiceState(state);
		}).catch(function() {});
	}, 0);

	function showServiceState(state) {
		var parts = [];

		// patch: add by sun.wang begin
		// The status line shows the facts of the background that is in
		// front: when a video leads the page it reports the video's own
		// facts instead of the picture's.
		// patch: add by sun.wang end

		if (selectedBgType() == 'video') {
			// patch: modify by sun.wang begin
			// The provider is named from the state, not hardcoded, and a
			// source that still needs its key is reported as such.
			parts.push(_('Video: %s').format(videoName(state.video_source)));
			if (!state.video_key_ready)
				parts.push(_('This video source needs an API access key. Save it first.'));
			else if (state.video_url)
				parts.push(_('Video refreshed: %s').format(describeTime(state.video_updated_at)));
			// patch: modify by sun.wang end
		} else {
			if (state.source && state.source !== 'none')
				parts.push(_('Source: %s').format(state.source));
			if (state.delivery)
				parts.push(_('Delivery: %s').format(state.delivery));
			if (state.updated_at)
				parts.push(_('Last refresh: %s').format(describeTime(state.updated_at)));
			if (state.next_refresh)
				parts.push(_('Next automatic refresh in %d seconds').format(state.next_refresh));
		}

		if (parts.length)
			status.textContent = parts.join(' · ');
	}

	return E('div', { 'class': 'argon-wallpaper-refresh' }, [
		E('div', { 'class': 'cbi-value-field' }, [ next, ' ', again, ' ', status ])
	]);
}
/* patch: add by sun.wang end */

var bg_path = '/www/luci-static/argon/background/';

var trans_set = [0, 0.1, 0.2, 0.3, 0.4,
	0.5, 0.6, 0.7, 0.8, 0.9, 1 ];

function expandHex(value) {
	if (/^#[0-9a-f]{3}$/i.test(value))
		return value.replace(/[0-9a-f]/gi, function(digit) { return digit + digit; }).toLowerCase();
	return /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : null;
}

var ColorValue = form.Value.extend({
	validate: function(section_id, value) {
		return expandHex(value) !== null ||
			_('Expecting: %s').format(_('valid HEX color value'));
	},

	renderWidget: function(section_id, option_index, cfgvalue) {
		// Keep the native Textfield and its binding as the saved form value.
		var node = this.super('renderWidget', [section_id, option_index, cfgvalue]);
		var input = node.querySelector('input');
		var picker = E('input', {
			'type': 'color',
			'id': this.cbid(section_id) + '-picker',
			'class': 'argon-color-swatch',
			'value': expandHex(input.value) || this.default,
			'disabled': input.disabled || null,
			'aria-label': this.title,
			'title': this.title
		});

		node.classList.add('argon-color-picker');
		input.setAttribute('spellcheck', 'false');
		input.setAttribute('autocapitalize', 'off');
		input.setAttribute('autocomplete', 'off');
		node.appendChild(picker);

		var updatePicker = function() {
			var color = expandHex(input.value);
			if (color !== null)
				picker.value = color;
		};
		var updateText = L.bind(function() {
			if (input.disabled || input.readOnly)
				return;
			input.value = picker.value;
			input.dispatchEvent(new Event('change', { bubbles: true }));
			this.triggerValidation(section_id);
		}, this);
		input.addEventListener('input', updatePicker);
		input.addEventListener('change', updatePicker);
		picker.addEventListener('input', updateText);
		picker.addEventListener('change', updateText);
		return node;
	}
});

// patch: add by sun.wang begin
// A byte limit can be typed as a plain number or with a unit suffix, so the
// page validates it here instead of relying on an integer range datatype.
var sizeScale = { '': 1, k: 1024, m: 1048576, g: 1073741824 };

function parseSize(value) {
	var match = String(value).trim().match(/^([0-9]{1,12})([kmgt]?)b?$/i);
	return match ? parseInt(match[1], 10) * sizeScale[match[2].toLowerCase()] : null;
}

var SizeValue = form.Value.extend({
	validate: function(section_id, value) {
		var bytes;

		if (value == null || String(value).trim() === '')
			return true;

		bytes = parseSize(value);

		if (bytes === null)
			return _('Expecting: %s').format(_('a byte count or a size with a K, M or G suffix'));

		return bytes >= 1048576 && bytes <= 536870912 ||
			_('The size limit must be between 1M and 512M.');
	}
});
// patch: add by sun.wang end

return view.extend({
	load: function() {
		return Promise.all([
			uci.load('argon'),
			callAvailSpace().catch(function(e) {
				ui.addNotification(null, E('p', _('Failed to read available space: %s.').format(e.message)));
				return { avail: 0 };
			}),
			fs.list(bg_path).then(function(files) {
				return files.filter(function(file) {
					return file.type === 'file' && /\.(jpe?g|png|gif|webp|mp4|webm)$/i.test(file.name);
				});
			}).catch(function(e) {
				ui.addNotification(null, E('p', _('Failed to list background files: %s.').format(e.message)));
				return [];
			}),
			branding.load(),
			updates.load()
		]);
	},

	render: function(data) {
		var m, s, o;

		m = new form.Map('argon', _('Argon theme configuration'),
			_('Here you can set the blur and transparency of the login page of argon theme, and manage the background pictures and videos.'));

		s = m.section(form.TypedSection);
		s.render = function() { return updates.render(data[4], this.map); };

		s = m.section(form.TypedSection, 'global', _('Theme configuration'));
		s.addremove = false;
		s.anonymous = true;

		var loginStyles = {
			classic: _('Classic sidebar'),
			centered: _('Centered card')
		};
		o = s.option(form.ListValue, 'login_style', _('Login page style'),
			_('Applies the next time you open the login page.'));
		o.value('classic', loginStyles.classic);
		o.value('centered', loginStyles.centered);
		o.default = 'classic';
		o.rmempty = false;
		o.renderWidget = function(section_id, option_index, cfgvalue) {
			var style = cfgvalue === 'centered' ? 'centered' : 'classic';
			return E('div', {}, [
				form.ListValue.prototype.renderWidget.call(this, section_id, option_index, style),
				E('img', {
					'id': this.cbid(section_id) + '-preview',
					'src': L.resource('argon-config/login-' + style + '.svg'),
					'alt': loginStyles[style],
					'width': 320,
					'height': 180,
					'class': 'argon-login-preview'
				})
			]);
		};
		o.onchange = function(ev, section_id, value) {
			var preview = document.getElementById(this.cbid(section_id) + '-preview');
			var style = value === 'centered' ? 'centered' : 'classic';
			if (preview) {
				preview.src = L.resource('argon-config/login-' + style + '.svg');
				preview.alt = loginStyles[style];
			}
		};

		// patch: add by sun.wang begin
		// The background is one slot with two kinds of filling: a picture
		// or a video. Picking one hides the other's controls, and the
		// values that hide are kept, so a swap back shows the same source
		// that was in use before.
		o = s.option(form.ListValue, 'bg_type', _('Background type'),
			_('What the login page shows behind its panel: nothing, a picture, or a video.'));
		o.value('none', _('None'));
		o.value('wallpaper', _('Wallpaper'));
		o.value('video', _('Video'));
		o.default = 'wallpaper';
		o.rmempty = false;
		o.retain = true;

		o = s.option(form.ListValue, 'online_wallpaper', _('Wallpaper source'));
		// patch: add by sun.wang begin
		// The picture's source options are the ones a picture can come from;
		// a video is a filling of its own, chosen through the background
		// type, not through this list.
		o.value('none', _('Built-in'));
		o.value('bing', _('Bing'));
		o.value('unsplash', _('Unsplash'));
		/* patch: modify by sun.wang begin */
		o.value('pexels', _('Pexels'));
		o.value('picsum', _('Picsum'));
		/* patch: modify by sun.wang end */
		o.default = 'none';
		o.rmempty = false;
		o.depends('bg_type', 'wallpaper');
		o.retain = true;
		// patch: add by sun.wang end

		o = s.option(form.ListValue, 'video_source', _('Online video'),
			_('A video from an online source, used as the background instead of the picture.'));
		// patch: modify by sun.wang begin
		// The first choice is not "no video": it is the theme's own media,
		// the same built-in background the picture source offers. Naming it
		// the way the wallpaper list does keeps the two sources symmetrical.
		o.value('none', _('Built-in'));
		// patch: modify by sun.wang end
		// patch: modify by sun.wang begin
		// Five providers answer for a video now. Mixkit and NASA need no key
		// at all, Pixabay keeps a key of its own, and a direct URL is left for
		// any file the router can reach.
		o.value('pexels', _('Pexels'));
		o.value('pixabay', _('Pixabay'));
		o.value('mixkit', _('Mixkit'));
		o.value('nasa', _('NASA'));
		o.value('custom', _('Direct URL'));
		// patch: modify by sun.wang end
		o.depends('bg_type', 'video');
		o.default = 'none';
		o.rmempty = true;
		o.retain = true;

		/* patch: add by sun.wang begin */
		o = s.option(form.Value, 'pixabay_api_key', _('Pixabay API access key'),
			_('Required when using Pixabay videos. A free key, obtained by registering on the site.'));
		o.password = true;
		// Both facts must hold: the video is what fills the page, and the
		// video comes from Pixabay.  Separate calls would OR them apart.
		o.depends({ bg_type: 'video', video_source: 'pixabay' });
		o.rmempty = true;
		o.retain = true;
		/* patch: add by sun.wang end */

		/* patch: add by sun.wang begin */
		o = s.option(form.Value, 'video_url', _('Direct video URL'),
			_('The address of one video file. The router downloads it, so the browser never asks the source.'));
		o.placeholder = 'https://example.com/clip.mp4';
		o.depends({ bg_type: 'video', video_source: 'custom' });
		o.rmempty = true;
		o.retain = true;
		/* patch: add by sun.wang end */

		o = s.option(form.Value, 'video_query', _('Video search'),
			_('What the online video should show.'));
		o.placeholder = 'nature';
		// Both facts must hold: the video is what fills the page, and the
		// video comes from a provider that searches.  Separate calls would
		// OR them apart, so each provider gets one paired entry.
		// patch: modify by sun.wang begin
		o.depends({ bg_type: 'video', video_source: 'pexels' });
		o.depends({ bg_type: 'video', video_source: 'pixabay' });
		o.depends({ bg_type: 'video', video_source: 'mixkit' });
		o.depends({ bg_type: 'video', video_source: 'nasa' });
		// patch: modify by sun.wang end
		o.rmempty = true;
		o.retain = true;
		// patch: add by sun.wang end

		o = s.option(form.Flag, 'main_background', _('Admin page background'));
		// patch: add by sun.wang begin
		// The admin page repeats whatever fills the login page, a picture or
		// a clip alike, so the switch stays reachable in both of those modes
		// and only in them.  The name of the field cannot say "wallpaper",
		// because the page behind it may be a clip.
		o.depends('bg_type', 'wallpaper');
		o.depends('bg_type', 'video');
		o.retain = true;
		// patch: add by sun.wang end
		o.default = '0';
		o.rmempty = false;

		o = s.option(form.Flag, 'main_glass', _('Admin page glass effect'),
			_('Turning this off also hides the admin page background and restores the default admin appearance.'));
		// patch: add by sun.wang begin
		// The glass rides on the admin background, so it shows only while the
		// page is filled and that fill is turned on for the admin page.  Each
		// caller is a pair of facts; the pairs themselves are alternatives.
		o.depends({ bg_type: 'wallpaper', main_background: '1' });
		o.depends({ bg_type: 'video', main_background: '1' });
		// patch: add by sun.wang end
		o.default = '1';
		o.rmempty = false;
		o.retain = true;

		o = s.option(form.Value, 'unsplash_api_key', _('Unsplash API access key'),
			_('Required when using Unsplash wallpapers.'));
		o.password = true;
		// patch: add by sun.wang begin
		// The key belongs to one source only, so the field follows the source
		// actually chosen instead of every picture setting.
		o.depends({ online_wallpaper: 'unsplash', bg_type: 'wallpaper' });
		// patch: add by sun.wang end
		o.retain = true;
		o.rmempty = true;

		/* patch: add by sun.wang begin */
		// The two providers issue separate keys, so each one gets its own field.
		o = s.option(form.Value, 'pexels_api_key', _('Pexels API access key'),
			_('Required when using Pexels, for pictures or for the video. One key covers both.'));
		o.password = true;
		// patch: modify by sun.wang begin
		// The key serves both the picture and the video, so it shows while
		// either of them is actually being filled from Pexels.  Each caller
		// is a pair of facts; the pairs themselves are alternatives.
		o.depends({ online_wallpaper: 'pexels', bg_type: 'wallpaper' });
		o.depends({ video_source: 'pexels', bg_type: 'video' });
		// patch: modify by sun.wang end
		o.retain = true;
		o.rmempty = true;
		/* patch: add by sun.wang end */

		/* patch: add by sun.wang begin */
		o = s.option(form.ListValue, 'log_level', _('Log level'),
			_('How much the service reports to the system log.'));
		o.value('quiet', _('Quiet'));
		o.value('error', _('Errors only'));
		o.value('warn', _('Warnings and errors'));
		o.value('info', _('Normal'));
		o.value('debug', _('Detailed'));
		// patch: add by sun.wang begin
		// The log describes a service that only has work to do while some
		// background is being fetched.
		o.depends('bg_type', 'wallpaper');
		o.depends('bg_type', 'video');
		// patch: add by sun.wang end
		o.default = 'info';
		o.rmempty = true;
		/* patch: add by sun.wang end */

		/* patch: add by sun.wang begin */
		// The buttons report their own progress, so they carry no value of
		// their own and take no part in the form.
		o = s.option(form.Button, '_wallpaper_refresh', _('Manual refresh'),
			'');
		// patch: add by sun.wang begin
		// A pair of buttons would otherwise stand at the head of the row
		// with nothing to introduce it.  The title names the act, not the
		// picture or the clip, so it stays true whichever mode leads the
		// page.
		// patch: add by sun.wang end
		// patch: add by sun.wang begin
		// The buttons serve whichever background leads the page, so they show
		// in picture mode and in video mode alike.
		o.depends('bg_type', 'wallpaper');
		o.depends('bg_type', 'video');
		o.retain = true;
		// patch: add by sun.wang end
		o.renderWidget = function(section_id, option_index, cfgvalue) {
			return wallpaperRefresh();
		};
		/* patch: add by sun.wang end */

		o = s.option(form.ListValue, 'mode', _('Theme mode'));
		o.value('normal', _('Follow system'));
		o.value('light', _('Light mode'));
		o.value('dark', _('Dark mode'));
		o.default = 'normal';
		o.rmempty = false;
		// A header shortcut saves independently of this form. Keep the widget and
		// its comparison value current, while leaving other pending fields alone.
		o.renderWidget = function(section_id, option_index, cfgvalue) {
			var option = this;
			var node = form.ListValue.prototype.renderWidget.call(this, section_id, option_index, cfgvalue);
			var syncMode = function(event) {
				if (!node.isConnected) {
					window.removeEventListener('argon-appearance-saved', syncMode);
					return;
				}
				option.cfgvalue(section_id, event.detail.mode);
				L.dom.callClassMethod(node, 'setValue', event.detail.mode);
			};
			window.addEventListener('argon-appearance-saved', syncMode);
			return node;
		};

		o = s.option(ColorValue, 'primary', _('Primary color'), _('A HEX color (default: #5e72e4).'));
		o.default = '#5e72e4';
		o.rmempty = false;

		o = s.option(form.ListValue, 'transparency', _('Login panel opacity'),
			_('0 transparent - 1 opaque (suggest: transparent: 0 or translucent preset: 0.5).'));
		for (var i of trans_set)
			o.value(i);
		o.default = '0.5';
		o.rmempty = false;

		o = s.option(form.Value, 'blur', _('Login panel blur'),
			_('Larger value will more blurred (suggest: clear: 1 or blur preset: 10).'));
		o.datatype = 'and(ufloat,range(0,100))';
		o.default = '10';
		o.rmempty = false;

		o = s.option(form.ListValue, 'dark_primary_mode', _('Dark mode colors'),
			_('Automatically generate dark colors from the primary color, or choose a custom dark color.'));
		o.value('auto', _('Automatic'));
		o.value('custom', _('Custom'));
		o.default = 'auto';
		o.rmempty = false;
		o.cfgvalue = function(section_id) {
			var mode = uci.get('argon', section_id, 'dark_primary_mode');
			return mode === 'auto' || mode === 'custom' ? mode :
				(expandHex(uci.get('argon', section_id, 'dark_primary')) ? 'custom' : 'auto');
		};

		o = s.option(ColorValue, 'dark_primary', _('[Dark mode] Primary Color'),
			_('A HEX Color (default: #483d8b).'));
		o.default = '#483d8b';
		o.rmempty = false;
		o.depends('dark_primary_mode', 'custom');
		o.retain = true;

		o = s.option(form.ListValue, 'dark_glass_mode', _('Dark mode login panel'),
			_('Use the same opacity and blur in both modes, or customize the dark login panel.'));
		o.value('inherit', _('Follow light mode'));
		o.value('custom', _('Custom'));
		o.default = 'inherit';
		o.rmempty = false;
		o.cfgvalue = function(section_id) {
			var mode = uci.get('argon', section_id, 'dark_glass_mode');
			if (mode === 'inherit' || mode === 'custom')
				return mode;
			var blur = uci.get('argon', section_id, 'blur') || '10';
			var opacity = uci.get('argon', section_id, 'transparency') || '0.5';
			var darkBlur = uci.get('argon', section_id, 'blur_dark');
			var darkOpacity = uci.get('argon', section_id, 'transparency_dark');
			return (darkBlur != null && +darkBlur !== +blur) ||
				(darkOpacity != null && +darkOpacity !== +opacity) ? 'custom' : 'inherit';
		};

		o = s.option(form.ListValue, 'transparency_dark', _('[Dark mode] Transparency'),
			_('0 transparent - 1 opaque (suggest: black translucent preset: 0.5).'));
		for (var i of trans_set)
			o.value(i);
		o.default = '0.5';
		o.rmempty = false;
		o.depends('dark_glass_mode', 'custom');
		o.retain = true;

		o = s.option(form.Value, 'blur_dark', _('[Dark mode] Frosted Glass Radius'),
			_('Larger value will more blurred (suggest: clear: 1 or blur preset: 10).'));
		o.datatype = 'and(ufloat,range(0,100))';
		o.default = '10';
		o.rmempty = false;
		o.depends('dark_glass_mode', 'custom');
		o.retain = true;


		/* patch: add by sun.wang begin */
		// The settings that rarely need changing are folded away. The rows
		// stay where the page put them, so the form keeps saving the way it
		// always did; only the folding is added on top.
		o = s.option(form.Button, '_advanced_toggle', _('Advanced settings'),
			_('Settings for the background that rarely need changing.'));
		// patch: add by sun.wang begin
		// With no background there is nothing left for these settings to
		// serve, so the fold itself goes away instead of opening onto rows
		// that can no longer change anything the page shows.
		o.depends('bg_type', 'wallpaper');
		o.depends('bg_type', 'video');
		// patch: add by sun.wang end
		o.renderWidget = function(section_id, option_index, cfgvalue) {
			var button = E('button', {
				'class': 'cbi-button cbi-button-neutral argon-advanced-toggle',
				'type': 'button',
				'click': function() {
					var map = document.querySelector('.cbi-map');

					if (!map)
						return;
					var hidden = map.classList.toggle('argon-advanced-collapsed');

					try {
						window.localStorage.setItem('argon-advanced-folded', hidden ? '1' : '0');
					} catch (e) {}
					button.textContent = hidden ? _('Show advanced settings') : _('Hide advanced settings');
				}
			}, _('Show advanced settings'));

			// The rows are only known once the page has drawn them.
			window.setTimeout(function() {
				var map = document.querySelector('.cbi-map');

				if (!map)
					return;
				var folded = '1';
				try {
					folded = window.localStorage.getItem('argon-advanced-folded') || '1';
				} catch (e) {}
				if (folded == '1')
					map.classList.add('argon-advanced-collapsed');
				button.textContent = folded == '1' ? _('Show advanced settings') : _('Hide advanced settings');
			}, 0);

			return button;
		};

		// A marker on the field lets the folding reach the row that holds
		// it, without the page having to move any row.
		function markAdvanced(option) {
			var original = option.renderWidget;

			option.renderWidget = function(section_id, option_index, cfgvalue) {
				var node = original.call(this, section_id, option_index, cfgvalue);

				if (node && node.setAttribute)
					return E('div', { 'class': 'argon-advanced-item' }, [ node ]);
				return node;
			};
		}

		o = s.option(form.Value, 'get_timeout', _('Download timeout'),
			_('Seconds a download may take.'));
		o.placeholder = '20';
		o.datatype = 'range(1,600)';
		o.rmempty = true;
		// patch: add by sun.wang begin
		// Both a picture and a clip are fetched over the network, so the
		// timeout stays reachable in either mode and disappears in neither.
		o.depends('bg_type', 'wallpaper');
		o.depends('bg_type', 'video');
		// patch: add by sun.wang end
		markAdvanced(o);

		o = s.option(form.Value, 'reso_x', _('Wallpaper width'));
		o.placeholder = '2560';
		o.datatype = 'range(16,7680)';
		o.rmempty = true;
		// patch: add by sun.wang begin
		// The requested size belongs to the picture sources alone; a clip
		// arrives at whatever size its provider offers.
		o.depends('bg_type', 'wallpaper');
		// patch: add by sun.wang end
		markAdvanced(o);

		o = s.option(form.Value, 'reso_y', _('Wallpaper height'));
		o.placeholder = '1440';
		o.datatype = 'range(16,7680)';
		o.rmempty = true;
		// patch: add by sun.wang begin
		// The height of a requested picture follows the same rule as its width.
		o.depends('bg_type', 'wallpaper');
		// patch: add by sun.wang end
		markAdvanced(o);

		o = s.option(form.Value, 'refresh_cooldown', _('Refresh cooldown'),
			_('Seconds between two manual refreshes.'));
		o.placeholder = '20';
		o.datatype = 'range(1,3600)';
		o.rmempty = true;
		// patch: add by sun.wang begin
		// The refresh button above serves whichever background leads the
		// page, so its cooldown stays reachable in both modes.
		o.depends('bg_type', 'wallpaper');
		o.depends('bg_type', 'video');
		// patch: add by sun.wang end
		markAdvanced(o);

		// patch: add by sun.wang begin
		// The ceiling is a script default today, which leaves an operator with
		// a search that only offers big files no way out but SSH.
		o = s.option(SizeValue, 'max_video_bytes', _('Video size limit'),
			_('Largest clip the router will download and keep. Enter a byte count such as 16777216, or a size with a K, M or G suffix such as 16M. Leave empty to use the default 16MB.'));
		o.placeholder = '16M';
		o.depends('bg_type', 'video');
		o.retain = true;
		o.rmempty = true;
		markAdvanced(o);
		// patch: add by sun.wang end

		o = s.option(form.ListValue, 'wallpaper_delivery', _('Wallpaper delivery'),
			_('Where the picture comes from: the router stores it and serves it, or the browser fetches it from the source.'));
		o.value('router', _('Router stores it'));
		o.value('browser', _('Browser fetches it'));
		o.value('auto', _('Follow the storage'));
		// patch: add by sun.wang begin
		o.depends('bg_type', 'wallpaper');
		o.retain = true;
		// patch: add by sun.wang end
		o.default = 'router';
		o.rmempty = true;
		markAdvanced(o);

		/* patch: add by sun.wang end */

		o = s.option(form.Button, '_save', _('Save settings'));
		o.inputstyle = 'apply';
		o.inputtitle = _('Save current settings');
		o.onclick = function() {
			if (this.map.readonly)
				return Promise.resolve();
			return this.map.save(null, true).then(function() {
				return ui.changes.apply(true);
			// patch: add by sun.wang begin
			// A saved video source or search term leaves the stored clip
			// behind the settings, so the page asks the router for a new one
			// straight away.  The download runs without holding up the save,
			// and the next load finds the video the settings describe.
			}).then(function() {
				return callWallpaperStatus().then(function(state) {
					if (state.state === 'running' || !state.video_stale)
						return;
					return callVideoRefresh().catch(function() {});
				}).catch(function() {});
			// patch: add by sun.wang end
			}).catch(function(e) {
				ui.addNotification(null, E('p', e.message));
			});
		};

		s = m.section(form.TypedSection);
		s.render = function() { return branding.render(this.map, data[3]); };

		s = m.section(form.TypedSection, null, _('Upload background (available space: %1024.2mB)')
			.format(data[1].avail * 1024),
			_('You can upload files such as gif/jpg/mp4/png/webm/webp files, to change the login page background.'));
		s.addremove = false;
		s.anonymous = true;

		o = s.option(form.Button, '_upload_bg', _('Upload background'),
			_('Files will be uploaded to <code>%s</code>.').format(bg_path));
		o.inputstyle = 'action';
		o.inputtitle = _('Upload...');
		o.onclick = function(ev, section_id) {
			if (this.map.readonly)
				return Promise.resolve();
			var file = '/tmp/argon_background.tmp';
			var uploaded = false;
			return ui.uploadFile(file, ev.target).then(function(res) {
				uploaded = true;
				return callRenameArgon(res.name).then(function(ret) {
					if (ret.result === 0)
						return location.reload();
					/* patch: modify by sun.wang begin */
					if (ret.result === 2)
						throw new Error(_('The file is too large to upload.'));
					/* patch: modify by sun.wang end */
					throw new Error(_('Failed to upload file: %s.').format(res.name));
				});
			})
			.catch(function(e) {
				ui.addNotification(null, E('p', e.message));
				if (uploaded)
					return L.resolveDefault(fs.remove(file));
			});
		};
		o.modalonly = true;

		s = m.section(form.TableSection);
		s.render = function() {
			var tbl = E('table', { 'class': 'table cbi-section-table' },
				E('tr', { 'class': 'tr table-titles' }, [
					E('th', { 'class': 'th' }, [ _('Filename') ]),
					E('th', { 'class': 'th' }, [ _('Modified date') ]),
					E('th', { 'class': 'th' }, [ _('Size') ]),
					E('th', { 'class': 'th' }, [ _('Action') ])
				])
			);

			cbi_update_table(tbl, data[2].map(L.bind(function(file) {
				return [
					file.name,
					new Date(file.mtime * 1000).toLocaleString(),
					String.format('%1024.2mB', file.size),
					E('button', {
						'class': 'btn cbi-button cbi-button-remove',
						'disabled': this.map.readonly || null,
						'click': ui.createHandlerFn(this, function() {
							if (this.map.readonly)
								return Promise.resolve();
							return callRemoveArgon(file.name).then(function(ret) {
								if (ret.result === 0)
									return location.reload();
								throw new Error(_('Failed to delete file: %s.').format(file.name));
							}).catch(function(e) {
								ui.addNotification(null, E('p', e.message));
							});
						})
					}, [ _('Delete') ])
				];
			}, this)), E('em', _('No files found.')));

			return E('div', { 'class': 'cbi-section', 'id': 'cbi-filelist' }, [
				E('h3', _('Background file list')),
				tbl
			]);
		};

		return m.render();
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
