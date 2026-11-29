import { readFileSync } from 'node:fs';
import { validReleaseVersion } from './prepare-release-version.mjs';
import { createHash } from 'node:crypto';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';

// Allocation is a source artifact prepared once, not a build/startup clock.
// The provider supplies the trigger commit; no Git executable/history is required.
export function publicationIdentity(root, env = process.env) {
  const commit = env.RAILWAY_GIT_COMMIT_SHA || env.OPCO_RELEASE_COMMIT;
  if (!commit) { if(env.RAILWAY_ENVIRONMENT_ID)throw Error('Publication commit required'); return null; }
  if (!/^[a-f0-9]{40}$/.test(commit))throw Error('Invalid publication commit');
  const allocated=JSON.parse(readFileSync(join(root,'release-version.json'),'utf8'));
  if(allocated.schema!==1||!validReleaseVersion(allocated.version))throw Error('Invalid allocated publication version');
  return { schema: 1, version: allocated.version, commit };
}

export async function writePublicationMetadata(root, identity = publicationIdentity(root)) {
  const dist = join(root, 'dist'), index = join(dist, 'index.html');
  let html = await readFile(index, 'utf8');
  if (!identity) {
    await writeFile(index, html.replace(/<meta name="opco-release" content="[^"]*"\s*\/?>/g, ''));
    await rm(join(dist,'version.json'),{force:true}); return null;
  }
  const entries = [...new Set([...html.matchAll(/\/_expo\/static\/js\/web\/entry-[a-f0-9]{32}\.js/g)].map(m => m[0]))];
  if (entries.length !== 1) throw Error('Publication requires one exact document entry');
  const bundle = entries[0], bundleSHA256 = createHash('sha256').update(await readFile(join(dist, bundle))).digest('hex');
  const release = { ...identity, bundle, bundleSHA256 };
  if (!validReleaseVersion(release.version)) throw Error('Invalid publication version');
  html = html.replace(/<meta name="opco-release" content="[^"]*"\s*\/?>/g, '');
  const content = JSON.stringify(release).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
  await writeFile(index, html.replace('</head>', `<meta name="opco-release" content="${content}"/></head>`));
  await writeFile(join(dist, 'version.json'), JSON.stringify(release));
  return release;
}
