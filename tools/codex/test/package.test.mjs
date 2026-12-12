import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { unzipSync, strFromU8 } from 'fflate'
import { files, packageExtension } from '../package.mjs'

test('VSIX contains install metadata and all runtime assets, excludes repository secrets, and replaces an older archive', async () => {
  const root = await mkdtemp(join(tmpdir(), 'pixel-pet-vsix-'))
  try {
    for (const [source] of files) {
      await mkdir(dirname(join(root, source)), { recursive: true })
      await writeFile(join(root, source), 'fixture')
    }
    const manifest = { name: 'pet', publisher: 'test', version: '1.0.0', displayName: 'Pet & Friends', description: '<pet>', main: './dist/extension.cjs', engines: { vscode: '^1.96.0' }, extensionKind: ['workspace'] }
    await writeFile(join(root, 'package.json'), JSON.stringify(manifest))
    await writeFile(join(root, '.env'), 'secret must not ship')
    const output = await packageExtension(root)
    const archive = unzipSync(await readFile(output))
    assert.equal(Object.keys(archive).length, files.length + 2)
    assert.ok(archive['extension/dist/mcp.mjs'])
    assert.ok(archive['extension/plugins/pixel-pet/skills/pixel-pet/FORMAT.md'])
    assert.ok(archive['extension/docs/images/codex-pet-life.gif'])
    assert.ok(archive['extension/docs/images/codex-pet-actions.gif'])
    assert.ok(archive['extension/docs/images/codex-pet-summoning.gif'])
    assert.ok(archive['extension/docs/CLAUDE.md'])
    assert.ok(archive['extension/dist/groudon.js'])
    assert.ok(archive['extension/dist/arena.js'])
    for(const species of ['hoopa-unbound','mega-latias','mega-latios','koraidon','miraidon','zacian-crowned','zamazenta-crowned','eternatus','eternatus-eternamax']){
      assert.ok(archive[`extension/extensions/codex/${species}-128px-atlas.png`])
      assert.ok(archive[`extension/docs/images/${species}-128px.gif`])
    }
    assert.ok(archive['extension/docs/GALAR.md'])
    assert.ok(archive['extension/docs/images/galar-heroes.gif'])
    for(const species of ['xerneas','yveltal','zygarde-complete','mega-zygarde-complete']){
      assert.ok(archive[`extension/extensions/codex/${species}-128px-atlas.png`])
      assert.ok(archive[`extension/docs/images/${species}-128px.gif`])
    }
    assert.ok(archive['extension/docs/KALOS.md'])
    assert.ok(archive['extension/docs/images/kalos-guardians.gif'])
    assert.ok(archive['extension/extensions/codex/arceus-128px-atlas.png'])
    for(const species of ['palkia','dialga','giratina','lunala','solgaleo',...['normal','dawn','dusk','ultra'].map(f=>'necrozma-'+f)])assert.ok(archive[`extension/extensions/codex/${species}-128px-atlas.png`])
    for (const pet of ['palkia', 'dialga', 'giratina']) {
      for (const kind of ['', '-skill']) assert.ok(archive[`extension/extensions/codex/origin-${pet}${kind}-128px-atlas.png`])
    }
    assert.ok(archive['extension/docs/images/arceus-judgment.gif'])
    assert.ok(archive['extension/docs/GIRATINA.md'])
    assert.ok(archive['extension/docs/AERIAL-FINALE.md'])
    assert.ok(archive['extension/docs/images/aerial-finale.gif'])
    assert.ok(archive['extension/docs/images/giratina-encounter.gif']);assert.ok(archive['extension/docs/images/sun-moon-encounter.gif']);assert.ok(archive['extension/docs/SUN-MOON.md'])
    assert.ok(archive['extension/dist/kyogre.js'])
    assert.ok(archive['extension/dist/deoxys.js'])
    for(const form of ['normal','attack','defense','speed']) assert.ok(archive[`extension/extensions/codex/deoxys-${form}-128px-atlas.png`])
    assert.ok(archive['extension/docs/DEOXYS.md'])
    assert.ok(archive['extension/docs/images/deoxys-actions.gif'])
    assert.ok(archive['extension/docs/images/deoxys-meteor.gif'])
    assert.ok(archive['extension/extensions/codex/kyogre-primal-128px-atlas.png'])
    assert.ok(archive['extension/docs/images/kyogre-actions.gif'])
    assert.ok(archive['extension/docs/images/legendary-arena.gif'])
    assert.ok(archive['extension/docs/images/legendary-duel.gif'])
    assert.ok(archive['extension/extensions/codex/groudon-primal-128px-atlas.png'])
    assert.ok(archive['extension/docs/images/groudon-actions.gif'])
    assert.ok(strFromU8(archive['[Content_Types].xml']).includes('ContentType="image/gif"'), 'README demos must ship with a GIF content type')
    assert.equal(Object.keys(archive).some(path => path.includes('.env') || path.includes('node_modules') || path.includes('package-lock')), false)
    const xml = strFromU8(archive['extension.vsixmanifest'])
    assert.ok(xml.includes('Pet &amp; Friends'))
    assert.ok(xml.includes('&lt;pet&gt;'))
    assert.ok(xml.includes('Microsoft.VisualStudio.Code.Manifest'))
    assert.deepEqual(JSON.parse(strFromU8(archive['extension/package.json'])), manifest)
    manifest.version = '1.0.1'
    await writeFile(join(root, 'package.json'), JSON.stringify(manifest))
    await packageExtension(root)
    assert.ok(strFromU8(unzipSync(await readFile(output))['extension.vsixmanifest']).includes('Version="1.0.1"'))
    const before = await readFile(output)
    await rm(join(root, 'dist/mcp.mjs'))
    await assert.rejects(() => packageExtension(root), { code: 'ENOENT' })
    assert.deepEqual(await readFile(output), before, 'a missing runtime must not replace the last valid VSIX')
  } finally { await rm(root, { recursive: true, force: true }) }
})
