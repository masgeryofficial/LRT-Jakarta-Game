import fs from 'node:fs';
import path from 'node:path';

const bumpType = (process.argv[2] || '').toLowerCase();
if (!['patch', 'minor', 'major'].includes(bumpType)) {
  console.error('Usage: node scripts/bump-version.mjs <patch|minor|major> ["Judul rilis"]');
  process.exit(1);
}

const root = process.cwd();
const pkgPath = path.join(root, 'package.json');
const indexPath = path.join(root, 'index.html');
const versionTsPath = path.join(root, 'src', 'version.ts');

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const current = String(pkg.version || '1.0.0');
const match = current.match(/^(\d+)\.(\d+)\.(\d+)$/);
if (!match) {
  console.error(`Invalid current semver version in package.json: ${current}`);
  process.exit(1);
}

let [major, minor, patch] = match.slice(1).map(Number);
if (bumpType === 'major') {
  major += 1;
  minor = 0;
  patch = 0;
} else if (bumpType === 'minor') {
  minor += 1;
  patch = 0;
} else {
  patch += 1;
}

const nextVersion = `${major}.${minor}.${patch}`;
const releaseTitle =
  process.argv.slice(3).join(' ').trim() ||
  (bumpType === 'major'
    ? 'Perubahan besar arsitektur simulator'
    : bumpType === 'minor'
      ? 'Penambahan fitur baru yang kompatibel'
      : 'Perbaikan bug dan peningkatan stabilitas');

// Guard: strictly monotonic semver increase
const cmp = (a, b) => {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
};
if (cmp(nextVersion, current) <= 0) {
  console.error(`Refusing to downgrade version (${current} -> ${nextVersion})`);
  process.exit(1);
}

// 1. Update single source of truth: package.json
pkg.version = nextVersion;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');

// 2. Sync app-version meta & favicon cache-buster query strings in index.html
if (fs.existsSync(indexPath)) {
  const html = fs.readFileSync(indexPath, 'utf8');
  const updatedHtml = html
    .replace(/(<meta\s+name="app-version"\s+content=")\d+\.\d+\.\d+(")/gi, `$1${nextVersion}$2`)
    .replace(/(\?v=)\d+\.\d+\.\d+/g, `$1${nextVersion}`);
  fs.writeFileSync(indexPath, updatedHtml, 'utf8');
}

// 3. Prepend Changelog template entry in src/version.ts (only when not already present)
if (fs.existsSync(versionTsPath)) {
  const today = new Date().toISOString().slice(0, 10);
  const vSrc = fs.readFileSync(versionTsPath, 'utf8');
  if (!vSrc.includes(`version: '${nextVersion}'`)) {
    const marker = 'export const CHANGELOG: ChangelogEntry[] = [\n';
    const entry = `  {\n    version: '${nextVersion}',\n    date: '${today}',\n    type: '${bumpType.toUpperCase()}',\n    title: '${releaseTitle.replace(/'/g, "\\'")}',\n    changes: [\n      'Pembaruan resmi ${bumpType.toUpperCase()} dari v${current} ke v${nextVersion}.',\n    ],\n  },\n`;
    if (vSrc.includes(marker)) {
      const updated = vSrc
        .replace(marker, marker + entry)
        .replace(/const FALLBACK_VERSION = '\d+\.\d+\.\d+';/, `const FALLBACK_VERSION = '${nextVersion}';`);
      fs.writeFileSync(versionTsPath, updated, 'utf8');
    }
  }
}

console.log(`Version bumped: v${current} -> v${nextVersion} (${bumpType.toUpperCase()})`);
