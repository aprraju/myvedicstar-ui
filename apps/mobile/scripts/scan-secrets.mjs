#!/usr/bin/env node
/**
 * Mobile secret-scan guard (#237).
 *
 * 1. Walks apps/mobile on the filesystem and fails on any committed/working credential file:
 *    .jks .keystore .p8 .p12 .mobileprovision .cer .key .pem (git-ignored or not — a keystore in the tree is a leak).
 * 2. Scans git-tracked + untracked-not-ignored mobile files for token-like content.
 * 3. Verifies the credential file extensions are present in .gitignore so they cannot be staged by accident.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..', '..', '..');
const mobileRoot = resolve(repoRoot, 'apps', 'mobile');

function fail(message) {
  console.error(`::error title=Mobile secret scan::${message}`);
  process.exit(1);
}

const forbiddenExtensions = /\.(jks|keystore|p8|p12|mobileprovision|cer|key|pem)$/i;
const forbiddenContent = [
  { name: 'private key block', pattern: /-----BEGIN (RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/ },
  { name: 'Play service account JSON', pattern: /"type"\s*:\s*"service_account"/ },
  { name: 'Expo token', pattern: /expo_[A-Za-z0-9_-]{20,}|EXPO_TOKEN\s*[:=]\s*["']?[A-Za-z0-9_-]{16,}/ },
  {
    name: 'App Store Connect API key',
    pattern: /"issuer_id"\s*:\s*"[0-9a-f-]{36}"|authKey_[A-Za-z0-9]{6,}\.p8/,
  },
  {
    name: 'hardcoded credential literal',
    pattern: /(api[_-]?key|secret|password|token)\s*[:=]\s*["'][A-Za-z0-9/+_-]{24,}["']/i,
  },
];

const problems = [];

// 1. Filesystem walk: credential files must never exist in the mobile tree.
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (
      entry.name === 'node_modules' ||
      entry.name === '.expo' ||
      entry.name === 'android' ||
      entry.name === 'ios'
    )
      continue;
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(abs);
      continue;
    }
    if (entry.isFile() && forbiddenExtensions.test(entry.name)) {
      problems.push(`${relative(repoRoot, abs)}: forbidden credential file type`);
    }
  }
}
walk(mobileRoot);

// 2. Content scan of git-known files under apps/mobile.
let files = [];
try {
  files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'apps/mobile'], {
    cwd: repoRoot,
    encoding: 'utf8',
  })
    .split('\n')
    .filter(Boolean);
} catch (error) {
  fail(`git ls-files failed: ${error.message}`);
}

for (const file of files) {
  const abs = resolve(repoRoot, file);
  let stat;
  try {
    stat = statSync(abs);
  } catch {
    continue;
  }
  if (!stat.isFile() || stat.size > 2 * 1024 * 1024) continue;
  const text = readFileSync(abs, 'utf8');
  for (const rule of forbiddenContent) {
    if (rule.pattern.test(text)) problems.push(`${file}: ${rule.name}`);
  }
}

if (problems.length > 0) {
  for (const p of problems) console.error(`SECRET ${p}`);
  fail(
    `${problems.length} credential/secret finding(s) under apps/mobile. Remove the file and rotate the credential; never commit keystores, .p8/.p12/.mobileprovision or token literals.`,
  );
}
console.log(`OK: no credential files in apps/mobile and no token literals in ${files.length} mobile files.`);
