'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const template = fs.readFileSync(path.join(__dirname, '../ucode/template/themes/argon/login_background.ut'), 'utf8');
const script = template.match(/<script>([\s\S]*?)<\/script>/)[1];

// The background video plays silently on its own: it has no corner
// controls of its own, so the fixture offers only the video element and
// the motion preference the script listens to.
function fixture(reduced = false, blocked = false) {
	const video = Object.assign(new EventTarget(), { paused: true, muted: true,
		play() {
			if (blocked)
				return Promise.reject(Error('blocked'));
			this.paused = false;
			this.dispatchEvent(new Event('play'));
			return Promise.resolve();
		},
		pause() {
			this.paused = true;
			this.dispatchEvent(new Event('pause'));
		}
	});
	const preference = Object.assign(new EventTarget(), { matches: reduced });
	const windowEvents = new EventTarget();
	const document = Object.assign(new EventTarget(), {
		hidden: false,
		getElementById: () => video,
		// The script only asks the document for the video element.
	});
	const window = Object.assign(new EventTarget(), {
		matchMedia: () => preference,
		// blur/focus fire on the window; forward them to a probe target.
		forward: () => windowEvents,
	});
	Object.defineProperty(window, 'blur', { get: () => null });
	// The script calls window.addEventListener('blur'|'focus', ...). Route the
	// registrations so the test can replay them.
	const realAdd = window.addEventListener.bind(window);
	window.addEventListener = (type, listener) => {
		if (type === 'blur' || type === 'focus')
			windowEvents.addEventListener(type, listener);
		else
			realAdd(type, listener);
	};
	// The script reads document.hidden and listens on the document.
	new Function('document', 'window', script)(document, window);
	return { video, preference, document, windowEvents, unblock() { blocked = false; } };
}

test('the background video starts playing and follows the tab and window', () => {
	const s = fixture();
	assert.equal(s.video.paused, false);
	// The tab hides, the video stops; it shows again, the video resumes.
	s.document.hidden = true;
	s.document.dispatchEvent(new Event('visibilitychange'));
	assert.equal(s.video.paused, true);
	s.document.hidden = false;
	s.document.dispatchEvent(new Event('visibilitychange'));
	assert.equal(s.video.paused, false);
	// The window loses focus, the video stops; it gains focus, the video resumes.
	s.windowEvents.dispatchEvent(new Event('blur'));
	assert.equal(s.video.paused, true);
	s.windowEvents.dispatchEvent(new Event('focus'));
	assert.equal(s.video.paused, false);
});

test('reduced motion starts the video static and it moves once the preference clears', () => {
	const s = fixture(true);
	// A user who prefers reduced motion keeps the video on its first frame.
	assert.equal(s.video.paused, true);
	// Coming back to the tab does not start it against the preference.
	s.document.hidden = true;
	s.document.dispatchEvent(new Event('visibilitychange'));
	s.document.hidden = false;
	s.document.dispatchEvent(new Event('visibilitychange'));
	assert.equal(s.video.paused, true);
	// The script re-reads the preference on every pause/play point and keeps
	// no subscription of its own, so the cleared preference takes effect at
	// the next one: hide and show the tab.
	s.preference.matches = false;
	s.document.hidden = true;
	s.document.dispatchEvent(new Event('visibilitychange'));
	s.document.hidden = false;
	s.document.dispatchEvent(new Event('visibilitychange'));
	assert.equal(s.video.paused, false);
	// And a new reduced-motion preference stops it again at the next point.
	s.preference.matches = true;
	s.document.hidden = true;
	s.document.dispatchEvent(new Event('visibilitychange'));
	s.document.hidden = false;
	s.document.dispatchEvent(new Event('visibilitychange'));
	assert.equal(s.video.paused, true);
});

test('a refused autoplay stays retryable and the video stays muted', async () => {
	const s = fixture(false, true);
	await Promise.resolve();
	// The first autoplay is refused, so the video waits on its first frame.
	assert.equal(s.video.paused, true);
	// Unlocking the browser and moving the tab plays it again.
	s.unblock();
	s.document.hidden = true;
	s.document.dispatchEvent(new Event('visibilitychange'));
	s.document.hidden = false;
	s.document.dispatchEvent(new Event('visibilitychange'));
	assert.equal(s.video.paused, false);
	// The background never unmutes itself.
	assert.equal(s.video.muted, true);
});
