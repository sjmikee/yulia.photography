import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

test('CRM photo quantities follow the Hebrew pricing packages for each stored type and tier', async () => {
  const vite = await createServer({
    configFile: false,
    resolve: { alias: { '~': fileURLToPath(new URL('../src', import.meta.url)) } },
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  });
  try {
    const { sessionPackagePhotos } = await vite.ssrLoadModule('/src/lib/session-package-photos.ts');
    for (const [type, file, name] of [
      ['זוגיות', 'couples', 'couplesPackages'],
      ['זוגיות-אינטימי', 'couples-intimate', 'intimatePackages'],
      ['נשיות', 'feminine', 'femininePackages'],
      ['בוק-אישי', 'personal', 'personalPackages'],
      ['הריון', 'pregnancy', 'pregnancyPackages'],
    ]) {
      const packages = (await vite.ssrLoadModule('/src/lib/' + file + '.ts'))[name];
      for (const [index, id] of ['basic', 'classic', 'premium'].entries()) {
        const pkg = packages.find((p) => p.id === id);
        // A change in the pricing model must reach the matching CRM session.
        const original = pkg.photos;
        try {
          pkg.photos = type + '-' + id;
          assert.equal(sessionPackagePhotos(type, index + 1), pkg.photos);
        } finally {
          pkg.photos = original;
        }
        assert.equal(sessionPackagePhotos(type, String(index + 1)), original);
      }
    }
    for (const [type, file] of [
      ['משפחה', 'family'],
      ['שנה', 'first-year'],
    ]) {
      const { default: pricing } = await vite.ssrLoadModule('/src/i18n/' + file + '/pricing.he.json');
      for (const [index, id] of ['basic', 'classic', 'premium'].entries())
        assert.equal(sessionPackagePhotos(type, index + 1), pricing[id + 'Photos']);
    }
    for (const [type, number] of [
      ['אירוע', 4],
      ['תדמית', 1],
      ['ללא-מחיר', 2],
      ['', 1],
      ['הריון', 9],
      ['משפחה', null],
    ])
      assert.equal(sessionPackagePhotos(type, number), undefined);
  } finally {
    await vite.close();
  }
});
