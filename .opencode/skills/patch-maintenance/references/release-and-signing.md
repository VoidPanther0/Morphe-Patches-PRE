# release-and-signing.md

## Release build signing and provenance workflow

### Pre-release checklist
- [ ] All fingerprints in `Fingerprints.kt` pass self-check (name non-empty, description ends with period).
- [ ] `compatiblePackages` in `Constants.kt` has exact package/version pairs, no duplicates.
- [ ] Smoke tests (`./gradlew test`) pass on the patched APK.
- [ ] `./gradlew buildAndroid` passes (checks JDK API 26+ compatibility).
- [ ] No `patches-list.json`, `patches-bundle.json`, `CHANGELOG.md`, or generated README block staged.
- [ ] No `gradle.properties` version changed directly — use semantic commit format.

### Signing the release
1. Ensure the patched APK is built against the original signing key or a legitimate re-signing key.
2. Verify `X-Android-Cert` header matches the new signing certificate — patch the computation or header value if needed (see `apk-analysis/SKILL.md` references/security-bypass.md).
3. Check Digital Asset Links at `/.well-known/assetlinks.json` — update the public key hash if the signing key changed.
4. For MicroG/GmsCore: keep cert spoof in sync (see `morphe-patching/SKILL.md` references/fingerprints-and-hooks.md §5). Do not enable both Root MicroG and standard re-sign at once.
5. Run `./gradlew generatePatchesList` to regenerate the patches list from the signed APK.
6. Commit with semantic format: `feat(<app>): update fingerprints for version X.Y.Z` / `fix(<app>): re-anchor broken fingerprint` / `chore: release prep`.

### Post-release verification
- Run `--doctor` to confirm all required tools are available.
- Run `./gradlew test` and `./gradlew buildAndroid` as a final gate.
- Verify the workspace mirror: `.claude/skills/` and `.agents/skills/` are up to date.
- Update `.morphe-skill-manifest.json` if any managed files were changed.

## Placeholder Policy
Use `com.example.app` only. Never hardcode third-party app package names.