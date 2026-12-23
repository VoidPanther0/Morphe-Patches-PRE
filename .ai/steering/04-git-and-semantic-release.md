# Git and Semantic Release

This repository uses `dev` for work and `main` for stable releases. Releases are automated.

## Branch model

| Branch | Purpose |
|---|---|
| `dev` | All development and integration. No releases. |
| `main` | Stable releases only. Merge `dev` after full verification. |

Rules:

- Never push directly to `main`.
- Merge `dev` into `main` only after `./gradlew buildAndroid`,
  `./gradlew check` and patched-APK verification pass.
- Merge `dev` into `main`; never squash.
- Keep one logical change per commit.

```bash
git switch dev
git pull --rebase
# work
git status --short
git add <files>
git commit -m "feat: add hide shorts patch"
git push
```

## Commit types

| Message | Release effect |
|---|---|
| `feat: ...` | Minor release |
| `fix: ...` | Patch release |
| `perf: ...` | Patch release |
| `bump: ...` | Patch release |
| `build(Needs bump): ...` | Patch release |
| `chore: ...` | No release |
| `docs: ...` | No user-facing release |

Use `chore:` for agent files, skills, scripts and documentation that should not create a release.

A breaking change is declared with `!` or a `BREAKING CHANGE:` footer.

## Generated files: never edit

`release.yml` and `.releaserc` manage these:

- `patches-list.json`
- `patches-bundle.json`
- `PATCHES.md`
- `CHANGELOG.md`
- the README block between `PATCHES_START` and `PATCHES_END`
- `version` in `gradle.properties`

Do not stage them by hand. If a release changed them, pull the release commit.

## Release flow

1. Commit on `dev` with a semantic message.
2. CI builds and tests `dev`.
3. Verify the patched APK on a device or emulator.
4. Merge `dev` into `main` without squashing.
5. CI creates the stable release.

Never:

- Create or upload a release manually.
- Edit release scripts to replace what `release.yml` already does.
- Force-push a semantic-release commit.
- Rewrite published tags.

## Signing and secrets

- `morphe-signing.key` is private. Never commit it.
- `morphe-signing.pub` is public and committed.
- Store the private key as the `MORPHE_SIGNING_KEY` GitHub Actions secret.
- Never commit `.env`, tokens, keystores, APKs or local `gradle.properties`.

```bash
./gradlew generateSigningKey
```

## Before push checklist

- [ ] On `dev`
- [ ] `./gradlew buildAndroid` passes
- [ ] `./gradlew check` passes
- [ ] Patched APK launches and target behavior is verified
- [ ] No generated file staged
- [ ] No `.env`, token, keystore, APK or `analysis/` content staged
- [ ] Commit message is semantic
- [ ] `git status` reviewed

## Recovery

- Bad local commit, not pushed: `git reset --soft HEAD~1` and recommit.
- Bad pushed commit on `dev`: make a new `fix:` or `chore:` commit. Do not rewrite release history.
- Broken release: create a new release. Do not force-push the old one.
