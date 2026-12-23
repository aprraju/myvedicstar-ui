#!/usr/bin/env node
/**
 * Mobile dependency security gate (#233).
 *
 * Runs `npm audit --omit=dev --audit-level=high --workspace=@myvedicstar/mobile --json`, then:
 *   - fails on any high/critical advisory NOT listed in apps/mobile/security-allowlist.json;
 *   - fails if the allowlist itself is malformed;
 *   - warns (does not fail) when an allowlisted entry no longer reports, so stale entries get pruned.
 *
 * Exit codes: 0 clean or only allowlisted high/critical; 1 blocked.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const allowlistPath = resolve(here, '..', 'security-allowlist.json');
const repoRoot = resolve(here, '..', '..', '..');

function fail(message) {
  console.error(`::error title=Mobile security gate::${message}`);
  process.exit(1);
}

let allowlist;
try {
  allowlist = JSON.parse(readFileSync(allowlistPath, 'utf8'));
} catch (error) {
  fail(`security-allowlist.json is missing or not valid JSON: ${error.message}`);
}
if (!Array.isArray(allowlist.entries) || allowlist.entries.length === 0) {
  fail('security-allowlist.json must contain a non-empty "entries" array.');
}
for (const entry of allowlist.entries) {
  if (!entry.ghsa || !entry.package || !entry.severity) {
    fail(`allowlist entry is missing ghsa/package/severity: ${JSON.stringify(entry)}`);
  }
}
const allowed = new Map(allowlist.entries.map((e) => [e.ghsa, e]));

let report;
try {
  const raw = execFileSync(
    'npm',
    ['audit', '--omit=dev', '--audit-level=high', '--workspace=@myvedicstar/mobile', '--json'],
    { cwd: repoRoot, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 },
  );
  report = JSON.parse(raw);
} catch (error) {
  // npm audit exits non-zero when advisories are present; the JSON on stdout is still the report.
  const raw = error.stdout ? String(error.stdout) : '';
  try {
    report = JSON.parse(raw);
  } catch {
    fail(`npm audit did not produce a JSON report: ${error.message}`);
  }
}

const vulnerabilities = report.vulnerabilities ?? {};
const blocking = [];
const seenAllowlisted = new Set();

for (const [name, vuln] of Object.entries(vulnerabilities)) {
  if (vuln.severity !== 'high' && vuln.severity !== 'critical') continue;
  for (const via of vuln.via ?? []) {
    if (typeof via !== 'object' || !via.url) continue;
    if (via.severity !== 'high' && via.severity !== 'critical') continue;
    const ghsa = via.url.split('/').pop();
    if (allowed.has(ghsa)) {
      seenAllowlisted.add(ghsa);
      continue;
    }
    blocking.push({
      ghsa,
      package: via.name ?? name,
      severity: via.severity,
      title: via.title,
      range: via.range,
    });
  }
}

for (const [ghsa, entry] of allowed) {
  if (!seenAllowlisted.has(ghsa)) {
    console.log(
      `::warning title=Mobile security allowlist::${ghsa} (${entry.package}) is allowlisted but no longer reported; prune it from apps/mobile/security-allowlist.json`,
    );
  }
}

const highCount = Object.values(vulnerabilities).filter(
  (v) => v.severity === 'high' || v.severity === 'critical',
).length;
console.log(
  `Mobile production dependency audit: ${Object.keys(vulnerabilities).length} advisories (${highCount} high/critical), ${blocking.length} blocking outside the allowlist.`,
);
if (blocking.length > 0) {
  for (const item of blocking) {
    console.error(
      `BLOCKED ${item.severity.toUpperCase()} ${item.ghsa} ${item.package}: ${item.title} (${item.range})`,
    );
  }
  fail(
    `${blocking.length} high/critical mobile advisory(ies) not in apps/mobile/security-allowlist.json. Fix by upgrading the dependency or add a reviewed allowlist entry with reason and review date.`,
  );
}
console.log('OK: no unaccounted high/critical advisories.');
