const fs = require('fs');
const path = require('path');

// The env names the Config UI manages: the .env.local templates (init-env.js and config-server.js), the RAG env manifest and the
// app's writable allow-list. A page field whose id is not one of these is never a config key (UI-REVIEW BLOCKER 1).
const SCRIPTS_DIR = __dirname;
const SOURCES = {
  initEnv: path.join(SCRIPTS_DIR, 'init-env.js'),
  configServer: path.join(SCRIPTS_DIR, 'config-server.js'),
  manifest: path.join(SCRIPTS_DIR, 'rag', 'env-manifest.json'),
  appAllowList: path.join(SCRIPTS_DIR, '..', 'src', 'lib', 'config-env-allowlist.ts'),
};

const ENV_NAME = /^[A-Z][A-Z0-9_]*$/;

function read(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return '';
  }
}

function collect() {
  const names = new Set();
  const add = (name) => {
    if (typeof name === 'string' && ENV_NAME.test(name)) names.add(name);
  };
  for (const m of read(SOURCES.initEnv).matchAll(/^([A-Z][A-Z0-9_]*)=/gm)) add(m[1]);
  for (const m of read(SOURCES.configServer).matchAll(/\bfullValues\.([A-Z][A-Z0-9_]*)\b/g)) add(m[1]);
  try {
    const manifest = JSON.parse(read(SOURCES.manifest) || '{}');
    for (const entry of Array.isArray(manifest.vars) ? manifest.vars : []) add(entry && entry.name);
    for (const name of Array.isArray(manifest.ragAffectingExtra) ? manifest.ragAffectingExtra : []) add(name);
  } catch {
    console.warn('[Config] RAG env manifest could not be read for the known env names');
  }
  const allowList = read(SOURCES.appAllowList);
  const start = allowList.indexOf('CONFIG_WRITABLE_ENV_NAMES');
  if (start > -1) {
    const end = allowList.indexOf(']);', start);
    for (const m of allowList.slice(start, end > -1 ? end : undefined).matchAll(/'([A-Z][A-Z0-9_]*)'/g)) add(m[1]);
  }
  return names;
}

let cached = null;

/** The set of env names the Config UI may write; computed once per process. */
function knownEnvNames() {
  if (!cached) cached = collect();
  return cached;
}

function isKnownEnvName(name) {
  return typeof name === 'string' && knownEnvNames().has(name);
}

module.exports = { knownEnvNames, isKnownEnvName };
