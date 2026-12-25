// @ts-expect-error Node types are intentionally absent from Expo's application tsconfig.
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppVersionDiagnostic, AppVersionMenu, formatVersionCheckTime, type useAppVersion } from './app-version-menu';
import type { AppRelease, VersionCheck } from '../lib/app-version';

vi.mock('react-native', async () => import('react-native-web'));
vi.mock('../lib/local-db', () => ({ reloadApplicationAfterLocalWrites: vi.fn(), subscribeSQLiteCoordinatorIdle: vi.fn(() => vi.fn()) }));
const release: AppRelease = { schema: 1, version: '2026.11.28.1', commit: 'a'.repeat(40), bundle: '/_expo/static/js/web/entry-'+'a'.repeat(32)+'.js', bundleSHA256: 'a'.repeat(64) };
const verified = (published = release): VersionCheck => ({ at: '2026-11-29T03:12:34.000Z', result: 'verified', published });
const value = (overrides: Partial<ReturnType<typeof useAppVersion>> = {}): ReturnType<typeof useAppVersion> => ({
  executed: release, bundle: release.bundle.split('/').pop()!, check: verified(),
  workers: { active: null, waiting: null, installing: null }, online: true, busy: false, updating: false, confirm: false, message: null,
  refresh: vi.fn(), update: vi.fn(), copy: vi.fn(), ask: vi.fn(), cancel: vi.fn(), ...overrides,
});
const render = (v = value()) => renderToStaticMarkup(<AppVersionDiagnostic value={v} />);
afterEach(() => vi.restoreAllMocks());

describe('common diagnostic version presentation', () => {
  it('shows executed human identity, verified status and last check before technical details', () => {
    const v = value(), html = render(v);
    expect(html).toContain('Versión 2026.11.28.1'); expect(html).toContain('Versión actualizada');
    expect(html).toContain('Última comprobación:'); expect(html).toContain('Ver detalles técnicos');
    expect(html).toContain('Copiar información técnica');
    expect(html).not.toContain('publishedDetected'); expect(html).not.toContain(release.commit);
    expect(html).not.toContain('Actualizar aplicación'); expect(v.refresh).not.toHaveBeenCalled(); expect(v.copy).not.toHaveBeenCalled();
  });
  it('never substitutes the publication identity for the executed version', () => {
    const html = render(value({ check: verified({ ...release, version: '2026.11.29.2', commit: 'b'.repeat(40) }) }));
    expect(html).toContain('Versión 2026.11.28.1'); expect(html).toContain('Actualización disponible');
    expect(html).toContain('Actualizar aplicación'); expect(html).not.toContain('Versión 2026.11.29.2');
  });
  it.each([
    { online: false }, { check: null }, { check: { ...verified(), invalidated: true } },
    { check: { at: verified().at, result: 'unavailable' as const, published: null } },
    { check: { ...verified(), published: null } },
  ])('does not certify a check invalid for this connection: %j', overrides => {
    const html = render(value(overrides));
    expect(html).toContain('No se pudo comprobar si hay actualizaciones');
    expect(html).not.toContain('Versión actualizada'); expect(html).not.toContain('Actualizar aplicación');
  });
  it('keeps unknown old bundles and a verified rollback explicit', () => {
    expect(render(value({ executed: null }))).toContain('Versión anterior');
    const html = render(value({ executed: { ...release, version: '2026.11.29.1' } }));
    expect(html).toContain('Versión publicada anterior disponible (rollback)'); expect(html).toContain('Actualizar aplicación');
  });
  it('shares the existing reload warning and explicit cancellation with the menu', () => {
    const v = value({ confirm: true });
    for (const html of [render(v), renderToStaticMarkup(<AppVersionMenu value={v} />)]) {
      expect(html).toContain('descarta sus cambios sin guardar'); expect(html).toContain('Los registros guardados y pendientes se conservan');
      expect(html).toContain('Las otras pestañas no se recargan'); expect(html).toContain('Cancelar actualización'); expect(html).toContain('Recargar y actualizar');
      expect(html).not.toContain('aria-label="Actualizar aplicación"');
    }
    expect(v.update).not.toHaveBeenCalled(); expect(v.cancel).not.toHaveBeenCalled();
  });
  it('keeps copy feedback visible without opening the JSON', () => {
    const html = render(value({ message: 'Información de versión copiada.' }));
    expect(html).toContain('Información de versión copiada.'); expect(html).not.toContain('publishedDetected');
  });
  it('mounts once in the real common header, outside the six tab branches', () => {
    const source = readFileSync(new URL('../../app/(app)/_layout.tsx', import.meta.url), 'utf8');
    const file = ts.createSourceFile('layout.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const diagnostics: ts.JsxSelfClosingElement[] = [], hooks: ts.CallExpression[] = [];
    function walk(node: ts.Node) {
      if (ts.isJsxSelfClosingElement(node) && node.tagName.getText(file) === 'AppVersionDiagnostic') diagnostics.push(node);
      if (ts.isCallExpression(node) && node.expression.getText(file) === 'useAppVersion') hooks.push(node);
      ts.forEachChild(node, walk);
    }
    walk(file); expect(diagnostics).toHaveLength(1); expect(hooks).toHaveLength(1);
    expect(hooks[0].getText(file)).not.toContain('selectedDiagnosticsTab');
    const parent = diagnostics[0].parent;
    expect(ts.isJsxElement(parent)).toBe(true);
    expect(parent.getText(file)).toContain('styles.diagnosticsModalPanel');
    for (let ancestor = parent; ancestor; ancestor = ancestor.parent) {
      if (ts.isConditionalExpression(ancestor)) expect(ancestor.condition.getText(file)).not.toContain('selectedDiagnosticsTab');
    }
    for (const tab of ['problems', 'sync', 'performance', 'pwa', 'state-update', 'records']) {
      expect(source).toContain(`selectedDiagnosticsTab === "${tab}"`);
    }
  });
});

describe('last check presentation without changing its UTC timestamp', () => {
  it('uses an explicit presentation zone with its seasonal offset', () => {
    const time = '2026-11-29T03:12:34.000Z';
    expect(formatVersionCheckTime(time, 'America/Santiago')).toContain('00:12:34');
    expect(formatVersionCheckTime(time, 'America/Santiago')).toContain('America/Santiago');
    expect(formatVersionCheckTime('2026-07-29T03:12:34.000Z', 'America/Santiago')).toContain('23:12:34');
    expect(formatVersionCheckTime(time, 'UTC')).toContain('03:12:34');
    expect(time).toBe('2026-11-29T03:12:34.000Z');
  });
  it('does not invent a check time and has an explicitly labelled UTC fallback', () => {
    expect(formatVersionCheckTime()).toBe('Sin comprobar'); expect(formatVersionCheckTime('invalid')).toBe('Sin información');
    expect(formatVersionCheckTime('2026-11-29T03:12:34.000Z', 'invalid-zone')).toBe('2026-11-29T03:12:34.000Z · UTC');
  });
});
