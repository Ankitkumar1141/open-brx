// F728: `cap sync ios` leaves out a plugin that has no Package.swift, with no error, and the app ships without it.
// Fail when a plugin that package.json declares for iOS is not in the generated Swift package.
//   node scripts/check-ios-plugins.mjs      (ios-setup.sh runs it after cap sync)
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Plugins that declare iOS but have no Swift package, each with the local plugin that does its iOS job.
 *  An Android-only plugin needs no row: it declares no `capacitor.ios`. */
export const REPLACED_ON_IOS = { 'capacitor-zeroconf': 'brx-bonjour' };

/** @returns {string[]} one line per problem; empty when every plugin is in */
export function missingIosPlugins(appDir, replaced = REPLACED_ON_IOS) {
  const json = file => JSON.parse(readFileSync(path.join(appDir, file), 'utf8'));
  const swift = readFileSync(path.join(appDir, 'ios/App/CapApp-SPM/Package.swift'), 'utf8');
  const listed = new Set([...swift.matchAll(/\.package\(\s*name:\s*"[^"]+",\s*path:\s*"([^"]+)"/g)].map(m => m[1]));
  const isListed = dep => [...listed].some(p => p.endsWith(`/node_modules/${dep}`) || p.endsWith(`/plugins/${dep}`));
  const dependencies = Object.keys(json('package.json').dependencies || {});
  const problems = [];
  for (const dep of dependencies) {
    if (!json(`node_modules/${dep}/package.json`).capacitor?.ios) continue;
    const standIn = replaced[dep];
    if (standIn) {
      // the stand-in must be IN the package: declared without `capacitor.ios`, it is left out too
      if (!isListed(standIn)) problems.push(`${dep} is replaced on iOS by ${standIn}, which is not in CapApp-SPM/Package.swift`);
    } else if (!isListed(dep)) problems.push(`${dep} declares iOS but is not in CapApp-SPM/Package.swift`);
  }
  return problems;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const problems = missingIosPlugins(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
  for (const line of problems) console.error(`error: ${line}`);
  if (problems.length) process.exit(1);
  console.log('   every iOS plugin is in CapApp-SPM/Package.swift');
}
