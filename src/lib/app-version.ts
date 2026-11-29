import { getExecutingWebBundleName, registerOfflineAppShell, requestShellStatus } from './pwa';

export type AppRelease = { schema: 1; version: string; commit: string; bundle: string; bundleSHA256: string };
export type VersionCheck = { at: string; result: 'verified' | 'unavailable'; published: AppRelease | null; invalidated?: boolean };
export function parseRelease(value: unknown): AppRelease | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as AppRelease;
  if (v.schema !== 1 || !/^\d{4}\.\d{2}\.\d{2}\.[1-9]\d*$/.test(v.version) ||
    !/^[a-f0-9]{40}$/.test(v.commit) || !/^\/_expo\/static\/js\/web\/entry-[a-f0-9]{32}\.js$/.test(v.bundle) || !/^[a-f0-9]{64}$/.test(v.bundleSHA256)) return null;
  const [y,m,d] = v.version.split('.').map(Number), date = new Date(Date.UTC(y,m-1,d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m-1 || date.getUTCDate() !== d) return null;
  return { schema: 1, version: v.version, commit: v.commit, bundle: v.bundle, bundleSHA256: v.bundleSHA256 };
}
export function sameRelease(a: AppRelease | null, b: AppRelease | null) {
  return Boolean(a && b && a.version === b.version && a.commit === b.commit && a.bundle === b.bundle && a.bundleSHA256 === b.bundleSHA256);
}
export function releaseFromHTML(html: string): AppRelease | null {
  const match = html.match(/<meta name="opco-release" content="([^"]*)"\s*\/?>/);
  try { return match ? parseRelease(JSON.parse(match[1].replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&amp;', '&'))) : null; } catch { return null; }
}
export function executingRelease(): AppRelease | null {
  if (typeof document === 'undefined') return null;
  try { const value = parseRelease(JSON.parse(document.querySelector('meta[name="opco-release"]')?.getAttribute('content') ?? 'null'));
    return value?.bundle.split('/').pop() === getExecutingWebBundleName() ? value : null;
  } catch { return null; }
}
export function versionStatus(executed: AppRelease | null, check: VersionCheck | null, online: boolean) {
  if (!online || check?.result !== 'verified' || check.invalidated || !check.published) return 'No se pudo comprobar si hay actualizaciones';
  if (sameRelease(executed, check.published)) return 'Versión actualizada';
  if (!executed) return 'Versión diferente disponible';
  const a = executed.version.split('.').map(Number), b = check.published.version.split('.').map(Number);
  for (let n=0;n<4;n++) { if (b[n]>a[n]) return 'Actualización disponible'; if (b[n]<a[n]) return 'Versión publicada anterior disponible (rollback)'; }
  return 'Versión diferente disponible';
}
let checkSequence = 0;
export async function checkPublishedRelease(fetcher: typeof fetch = fetch): Promise<VersionCheck> {
  const at = new Date().toISOString(), nonce = `${Date.now()}-${++checkSequence}`;
  try {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw Error('offline');
    // Network-only SW route + no-store + unique query; no saved release fallback.
    const options: RequestInit = { cache: 'no-store', credentials: 'omit', redirect: 'error', headers: { 'Cache-Control': 'no-cache' }, signal: AbortSignal.timeout(12000) };
    const response = await fetcher(`/version.json?check=${nonce}`, options);
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw Error('metadata');
    const published = parseRelease(await response.json());
    if (!published) throw Error('identity');
    const index = await fetcher(`/index.html?release-check=${nonce}`, options);
    if (!index.ok || !sameRelease(published, releaseFromHTML(await index.text()))) throw Error('incoherent publication');
    return { at, result: 'verified', published };
  } catch { return { at, result: 'unavailable', published: null }; }
}
export async function versionWorkerSnapshot() {
  if (typeof navigator === 'undefined' || !navigator.serviceWorker) return { active: null, waiting: null, installing: null };
  const r = await navigator.serviceWorker.getRegistration().catch(()=>null);
  async function describe(w: ServiceWorker | null | undefined) {
    if (!w) return null;
    const shell = await requestShellStatus(w).catch(()=>null);
    return { state: w.state, script: new URL(w.scriptURL).pathname, clientCount: shell?.clientCount ?? null, release: parseRelease(shell?.release), shellCacheVersion: shell?.shellCacheVersion ?? null, ready: shell?.shellReady ?? false };
  }
  return { active: await describe(r?.active), waiting: await describe(r?.waiting), installing: r?.installing?.state ?? null };
}
export async function preparePublishedShell(target: AppRelease): Promise<void> {
  const r = await registerOfflineAppShell();
  if (!r) throw Error('El navegador no pudo preparar la actualización. La página actual se conserva.');
  // Listen before update; skipWaiting can activate before update() resolves.
  await new Promise<void>((resolve, reject) => {
    let done = false, checking = false, again = false;
    const watched = new Set<ServiceWorker>();
    const timer = setTimeout(() => finish(Error('No se completó la descarga de la actualización. Puedes seguir usando esta página.')), 20000);
    function finish(error?: Error) { if (done) return; done=true; clearTimeout(timer); r!.removeEventListener('updatefound', changed); navigator.serviceWorker.removeEventListener('controllerchange', changed); for(const w of watched) w.removeEventListener('statechange', changed); if(error)reject(error);else resolve(); }
    function changed() { again=true; for(const w of [r!.active,r!.installing,r!.waiting])if(w&&!watched.has(w)){watched.add(w);w.addEventListener('statechange',changed)} void inspect(); }
    async function inspect() {
      if (done || checking) return; checking=true; again=false;
      try {
        const w=r!.active, shell=w?await requestShellStatus(w):null;
        if (sameRelease(parseRelease(shell?.release),target)&&shell?.shellReady) {
          if(typeof shell.clientCount!=='number'||shell.clientCount>1)finish(Error('Cierra las otras pestañas de Opco antes de actualizar esta. No se recargó ninguna pestaña.'));
          else finish(); return;
        }
        const waiting=r!.waiting;
        if(waiting){const status=await requestShellStatus(waiting);if(sameRelease(parseRelease(status?.release),target)&&status?.shellReady)waiting.postMessage({type:'OPCO_ACTIVATE_RELEASE',bundleSHA256:target.bundleSHA256});}
      } catch { /* bounded failure keeps current document */ } finally { checking=false; if(again&&!done)void inspect(); }
    }
    r.addEventListener('updatefound',changed); navigator.serviceWorker.addEventListener('controllerchange',changed); changed();
    void r.update().then(changed,()=>finish(Error('No se pudo descargar la actualización. La página actual se conserva.')));
  });
  // Prove the executable resource as well as the SW identity before any reload.
  const response = await fetch(target.bundle, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw Error('No se pudo verificar el código descargado.');
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');
  if(digest!==target.bundleSHA256)throw Error('El código descargado no coincide con la publicación. No se recargó.');
}
export const VERSION_RELOAD_KEY = 'opco.versionReloadTarget';
export function versionDiagnostic(executed: AppRelease | null, bundle: string | null, check: VersionCheck | null, workers: Awaited<ReturnType<typeof versionWorkerSnapshot>>) {
  return JSON.stringify({ executed: { version: executed?.version ?? 'Versión anterior', bundle, commit: executed?.commit ?? null }, publishedDetected: check?.published ?? null, lastCheck: check ? { at: check.at, result: check.result, validForCurrentConnection: !check.invalidated } : null, serviceWorker: workers }, null, 2);
}

/** A fresh index alone cannot prove the HTML served at this experience's URL. */
export async function verifyReloadDocument(target: AppRelease, path = window.location.pathname, fetcher: typeof fetch = fetch) {
  const response = await fetcher(`${path}?release-route-check=${Date.now()}-${++checkSequence}`, {
    cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(12000), headers: { 'Cache-Control': 'no-cache' },
  });
  if(!response.ok || !sameRelease(target,releaseFromHTML(await response.text()))) {
    throw Error('La página de esta experiencia no coincide con la publicación. No se recargó; tus cambios sin guardar se conservan.');
  }
}
