# Community Bundle Index (morphe-patches.software)

How the Morphe community bundle ecosystem works, and how to make a patch repo
discoverable and easy for agents to learn from.

## The index

[morphe-patches.software](https://morphe-patches.software) is the community
catalog of Morphe patch bundles. It shows bundles, target apps, patch counts,
versions and update times. Each bundle card links to its GitHub repo and can be
added to Morphe Manager with:

```text
https://morphe.software/add-source?github=<owner>/<repo>
```

The site is a third-party index (not MorpheApp and not this repo). It crawls
public repos on its own schedule; a new release can take time to appear. Local
bundle verification is the source of truth (see
`05-app-indexing-and-compatibility.md`).

## What the index needs

A bundle repo is indexable when its releases expose the normal Morphe bundle
artifacts:

| Artifact | Purpose |
|---|---|
| `patches-list.json` | Patch names, descriptions, compatible packages/versions. Primary metadata source. |
| `patches-bundle.json` | Release descriptor (`version`, `download_url`, `created_at`, optional `public_key`). |
| `patches-<version>.mpp` release asset | The patch bundle Morphe Manager/Desktop applies. |
| `morphe-signing.pub` + signed MPP (recommended) | Lets Morphe verify the bundle was not swapped after release. |
| `patches-bundle.png` (optional, 512x512) | Bundle icon shown by Morphe Manager / index. |

Rules that keep a repo indexable:

- Every app-specific patch has non-empty `name`, `description`, and
  `compatiblePackages` with the real APK manifest package and exact version(s).
- `compatiblePackages` is never empty/null for an app-specific patch.
- Versions are exact version strings (no `latest`, no ranges, no blanks).
- The README carries the add-source link:
  `https://morphe.software/add-source?github=<owner>/<repo>`.
- Releases are produced by the repo's release workflow (`.releaserc` /
  `release.yml` in template-based repos), not by hand-edited generated files.

## Submitting / discovering bundles

- Browse bundles: `https://morphe-patches.software/#bundles:updated`
- Submit a missing bundle from the site ("Submit a bundle" button). The site
  owner reviews/indexes it.
- When adding support for a new app, search the catalog first; an existing
  bundle may already solve it or show a proven patch pattern.

## Learning from community bundles

Use community repos as evidence, not as copy-paste source.

High-signal repos to study (examples, not exhaustive):

- `MorpheApp/morphe-patches` - official reference patches and conventions.
- `MorpheApp/morphe-patches-template` - canonical repo structure and release flow.
- `hxreborn/morphe-patches` - large multi-app bundle, options/extensions patterns.
- `bearinmindcat/morphe-patches` - broad app coverage and compatibility discipline.
- `heval99/Heval-Morphe-Patches` - verification/provenance oriented workflow.
- `andronedev/morphe-patches` - utility/tooling oriented patches.
- `crimera/piko` - mature large-scale patch project structure.

When learning from a repo:

1. Check its license/NOTICE before porting code. Keep required attribution.
2. Confirm API version (Morphe 2.9.0 / current plugin) before copying patterns.
3. Prefer the pattern, not the literal code: fingerprint anchors, hook points,
   extension boundaries, option design, and verification evidence.
4. Record provenance in `workspace/<app>/notes/` when a public reference informed
   a target or patch shape.
5. Never copy obfuscated identifiers as "stable" anchors; re-derive from the
   target APK.

## Agent checklist

- [ ] Read `05-app-indexing-and-compatibility.md` for package/version rules.
- [ ] Read `15-release-bundle-and-verification.md` for bundle artifacts.
- [ ] Confirm `patches-list.json` metadata is valid before release.
- [ ] Confirm README has the add-source link for the real repo.
- [ ] Do not claim a site index/cache issue is a patch bug without local proof.
