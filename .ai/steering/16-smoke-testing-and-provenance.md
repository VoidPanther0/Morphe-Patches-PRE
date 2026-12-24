# Smoke Testing and Provenance

Pre-release gates and clean-room hygiene for this workspace. This repo is
`main`-only.

## Pre-release smoke-test gate

Every new or changed app patch needs an automated Gradle smoke test under
`patches/src/test/kotlin/<App>SmokeTest.kt` before release or handoff.

Minimum gate:

```bash
./gradlew buildAndroid
./gradlew test
./gradlew check
```

- `./gradlew test` is mandatory before declaring work done or pushing a release
  commit. A skipped APK-backed smoke test is acceptable only when the fixture is
  absent and the skip is explicit (`assumeTrue` with a reason); record the skip.
- Smoke tests must be deterministic: no network, no device, no adb, no absolute
  paths. Use `@TempDir` for output.
- APK fixtures live at `apks/<slug>/base.apk` and are never committed.
- Assert fingerprint uniqueness, hook placement/body preservation, and
  extension/manifest/resource effects as applicable. See
  `10-automated-smoke-testing.md`.

## PROJECT_CONTEXT.md convention

When a patch workspace needs project-level intent/context (for example in a
forked patch bundle repo), keep it in a root `PROJECT_CONTEXT.md` with:

- project identity and scope (generic; no secrets, no private keys)
- what the project does and does not claim
- clean-room / provenance rules and third-party notice expectations
- explicit note that restricted operations must be refused case-by-case while
  unrelated permitted engineering work continues

Do not put app-specific private data, credentials, signing material, or copied
proprietary code in `PROJECT_CONTEXT.md`.

## Clean-room provenance and attribution

- Record upstream feature provenance for every non-trivial idea: source repo,
  file/path, commit/tag or URL, license, and what was learned (behavior/shape)
  vs what was reimplemented.
- Keep provenance notes in analysis notes or commit/PR context; never copy
  proprietary app code, trademarks-as-code, or app-specific package lists into
  this skill repo.
- Preserve third-party licenses/notices when importing code that requires it.
  For this workspace, upstream reference fetches via HTTP for learning are
  documented by URL; do not vendor upstream source unless license/notice work is
  done.
- Modified upstream-derived source files (in a patch bundle repo) should carry
  an accurate "Modified by" header per that project's policy; verbatim files keep
  original attribution.

## Checksum / hash hygiene

- Record SHA-256 for APK fixtures, split sets, and distributed bundles when
  relevant (`sha256sum` / `Get-FileHash`).
- Never fabricate hashes, test output, device output, or signatures.
- Verify downloaded tooling by checksum/signature when a pinned digest is
  available (for example the Morphe desktop CLI). Keep pinned versions explicit.

## Non-patchable / blocklist triage

Before writing a patch, classify and record:

| Verdict | Meaning | Action |
|---|---|---|
| Client-side / local | Gate/state is local or client-verifiable | Patch with evidence |
| Mixed | Local gate exists but server refreshes/validates | Patch local gate only; document server limit |
| Server-enforced | Server owns entitlement/content/verdict | Do not fake; report blocker |
| Non-patchable / blocked | Legal/policy/security/anti-abuse constraint, or no safe stable hook | Do not patch; record reason |

Maintain a small blocklist/triage note (in recon/targets) for apps or features
that are non-patchable, high-risk, or out of scope. Include evidence, date, and
recheck condition (new version, new endpoint, changed manifest).
