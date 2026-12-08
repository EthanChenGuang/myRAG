#!/usr/bin/env node
// chat-composer.cjs against a DEPLOYED site, signed in (live-session.cjs), with /api/chat and title calls stubbed in the
// browser: no model is called, but the client still saves each stub turn as a chat of the test account, so run the
// cleanup afterwards. Usage: VERIFY_BASE_URL=https://<host> VERIFY_DEVICE=.. node live-composer.cjs [checkId ...]
const lib = require('./lib.cjs');
const { signedIn } = require('./live-session.cjs');
lib.launch = async (opts = {}) => signedIn({ device: opts.mobile && lib.DEVICE === 'desktop' ? 'pixel7' : undefined });
require('./chat-composer.cjs');
