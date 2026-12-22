# ALONE costume engine

Prebuilt `costume_shop` entry of [storyxy3/ALONE](https://github.com/storyxy3/ALONE),
unmodified; `SOURCE_MANIFEST.json` names the revision and the files. It reads the
game's original asset bundles (`createMirrorContent`), lists a role's parts
(`listRoleParts`) and renders them (`createHaruki3DKernel`).

To update, build an ALONE checkout and copy the result:

```sh
bun install --frozen-lockfile && bun run build:lib && bun run build:types
node scripts/vendor-3d-engine.mjs <ALONE checkout>
```

`three` stays external and comes from the Viewer's own dependency.
