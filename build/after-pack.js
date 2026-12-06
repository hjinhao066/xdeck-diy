// electron-builder's electronLanguages only trims the app's own Resources;
// Chromium's ~37 MB of locale packs live inside Electron Framework. Keep the
// languages we ship, then re-sign ad-hoc (editing a framework breaks its seal,
// and arm64 macOS refuses to launch unsigned code).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const KEEP = new Set(['en.lproj', 'zh_CN.lproj']);

exports.default = async function afterPack(ctx) {
  if (ctx.electronPlatformName !== 'darwin') return;
  const app = path.join(ctx.appOutDir, `${ctx.packager.appInfo.productFilename}.app`);
  const res = path.join(app, 'Contents/Frameworks/Electron Framework.framework/Versions/A/Resources');
  if (!fs.existsSync(res)) return;
  let removed = 0;
  for (const name of fs.readdirSync(res)) {
    if (name.endsWith('.lproj') && !KEEP.has(name)) {
      fs.rmSync(path.join(res, name), { recursive: true, force: true });
      removed++;
    }
  }
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' });
  execFileSync('codesign', ['--verify', '--deep', '--strict', app], { stdio: 'inherit' });
  console.log(`  • afterPack: removed ${removed} Chromium locales, re-signed ad-hoc`);
};
