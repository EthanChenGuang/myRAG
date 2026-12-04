import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The Vercel build uploads the tree without the paths listed in .vercelignore, then type-checks and bundles src/.
// Any import reachable from src/ that resolves into an ignored path fails there (TS2307) while CI, with the full tree,
// stays green. This check follows relative and `@/` imports from every shipped file under src/ and fails on such edges.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SOURCE_EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'];
const RESOLVE_EXTENSIONS = [...SOURCE_EXTENSIONS, '.json', '.d.ts', '.d.cts', '.d.mts'];
const SPECIFIER_PATTERNS = [
  /\b(?:import|export)\s+(?:type\s+)?[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]/g,
  /\bimport\s*['"]([^'"]+)['"]/g,
  /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g,
  /\brequire\(\s*['"]([^'"]+)['"]\s*\)/g,
];

function globToRegex(glob) {
  let out = '';
  for (let i = 0; i < glob.length; i += 1) {
    const ch = glob[i];
    if (ch === '*') {
      if (glob[i + 1] === '*') {
        out += '.*';
        i += 1;
        if (glob[i + 1] === '/') i += 1;
      } else {
        out += '[^/]*';
      }
    } else if (ch === '?') {
      out += '[^/]';
    } else {
      out += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
  }
  return out;
}

/** gitignore-style rules from .vercelignore text: last matching rule wins, `!` re-includes. */
export function parseIgnore(text) {
  const rules = [];
  for (const rawLine of text.split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const negate = line.startsWith('!');
    if (negate) line = line.slice(1);
    const dirOnly = line.endsWith('/');
    line = line.replace(/\/+$/, '');
    const anchored = line.includes('/');
    line = line.replace(/^\//, '');
    const body = globToRegex(line);
    const regex = new RegExp(anchored ? `^${body}$` : `^(?:.*/)?${body}$`);
    rules.push({ regex, negate, dirOnly });
  }
  return rules;
}

/** True when the repo-relative posix path (or one of its parent directories) is ignored. */
export function isIgnored(rules, relPath) {
  const parts = relPath.split('/');
  let ignored = false;
  for (let depth = 1; depth <= parts.length; depth += 1) {
    const candidate = parts.slice(0, depth).join('/');
    const isDir = depth < parts.length;
    for (const rule of rules) {
      if (rule.dirOnly && !isDir) continue;
      if (rule.regex.test(candidate)) ignored = !rule.negate;
    }
    if (ignored && isDir) return true;
  }
  return ignored;
}

export function extractSpecifiers(source) {
  const found = new Set();
  for (const pattern of SPECIFIER_PATTERNS) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(source)) !== null) found.add(match[1]);
  }
  return [...found];
}

function toPosix(p) {
  return p.split(path.sep).join('/');
}

function resolveTarget(root, fromFile, specifier) {
  let base;
  if (specifier.startsWith('@/')) base = path.join(root, 'src', specifier.slice(2));
  else if (specifier.startsWith('./') || specifier.startsWith('../')) base = path.resolve(path.dirname(fromFile), specifier);
  else return null;
  const candidates = [base];
  const ext = path.extname(base);
  if (['.js', '.jsx', '.mjs', '.cjs'].includes(ext)) {
    const stem = base.slice(0, -ext.length);
    const tsExt = { '.js': ['.ts', '.tsx'], '.jsx': ['.tsx'], '.mjs': ['.mts'], '.cjs': ['.cts'] }[ext];
    for (const e of tsExt) candidates.push(stem + e);
  }
  for (const e of RESOLVE_EXTENSIONS) candidates.push(base + e);
  for (const e of RESOLVE_EXTENSIONS) candidates.push(path.join(base, `index${e}`));
  const existing = candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
  return { path: existing ?? base, exists: Boolean(existing) };
}

function listAllFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listAllFiles(full));
    else out.push(full);
  }
  return out;
}

function listSourceFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listSourceFiles(full));
    else if (SOURCE_EXTENSIONS.includes(path.extname(entry.name))) out.push(full);
  }
  return out;
}

export function checkVercelIgnoreImports(root = ROOT) {
  const ignoreFile = path.join(root, '.vercelignore');
  if (!fs.existsSync(ignoreFile)) return { ok: true, violations: [], ignoredAppFiles: [], scanned: 0 };
  const rules = parseIgnore(fs.readFileSync(ignoreFile, 'utf8'));
  const rel = (p) => toPosix(path.relative(root, p));
  // An ignored file under src/app is a route, page or asset missing from the deployment (no build error, a 404/405 at runtime).
  const ignoredAppFiles = listAllFiles(path.join(root, 'src', 'app')).map(rel).filter((f) => isIgnored(rules, f)).sort();
  const queue = listSourceFiles(path.join(root, 'src')).filter((f) => !isIgnored(rules, rel(f)));
  const seen = new Set(queue);
  const violations = [];
  while (queue.length > 0) {
    const file = queue.shift();
    if (!SOURCE_EXTENSIONS.includes(path.extname(file))) continue;
    const source = fs.readFileSync(file, 'utf8');
    for (const specifier of extractSpecifiers(source)) {
      const target = resolveTarget(root, file, specifier);
      if (!target) continue;
      const targetRel = rel(target.path);
      if (targetRel.startsWith('..') || targetRel.startsWith('node_modules/')) continue;
      if (isIgnored(rules, targetRel)) {
        violations.push({ file: rel(file), specifier, target: targetRel });
      } else if (target.exists && !seen.has(target.path)) {
        seen.add(target.path);
        queue.push(target.path);
      }
    }
  }
  return { ok: violations.length === 0 && ignoredAppFiles.length === 0, violations, ignoredAppFiles, scanned: seen.size };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const rootArg = process.argv.indexOf('--root');
  const root = rootArg >= 0 ? path.resolve(process.argv[rootArg + 1]) : ROOT;
  const result = checkVercelIgnoreImports(root);
  if (result.ok) {
    console.log(`[Vercel Ignore] ok: ${result.scanned} files reachable from src/, none imports a .vercelignore path; no src/app file is ignored`);
  } else {
    if (result.violations.length > 0) {
      console.error('[Vercel Ignore] files shipped to Vercel import paths that .vercelignore removes:');
      for (const v of result.violations) console.error(`  ${v.file}: '${v.specifier}' -> ${v.target}`);
      console.error('Move the shared module out of the ignored path (for example into config/ or src/).');
    }
    if (result.ignoredAppFiles.length > 0) {
      console.error('[Vercel Ignore] .vercelignore removes App Router files from the upload:');
      for (const f of result.ignoredAppFiles) console.error(`  ${f}`);
      console.error('Anchor the matching .vercelignore pattern (a leading / matches from the repository root only).');
    }
    process.exit(1);
  }
}
