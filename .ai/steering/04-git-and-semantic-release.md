# Git and Semantic Release

This repository uses `main` only. There is no `dev` branch and no pre-release
channel. Releases are automated from semantic commits.

## Branch model

| Branch | Purpose |
|---|---|
| `main` | All work and all releases. |

Rules:

- Commit directly on `main`.
- Do not create a `dev` branch or any other long-lived branch.
- Keep one logical change per commit.

```bash
git switch main
git pull --rebase
# work
git status --short
git add <files>
git commit -m "feat(<app>): add hide shorts patch"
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

Patch commits use an app scope: `feat(<app>): ...` or `fix(<app>): ...`, with a
short lower-case app slug such as `hamropatro`.

## Automated push gate

Run this only when deployment, commit or push was requested.

1. Check for sensitive or ignored files:

   ```bash
   git status --short
   git diff --cached --name-only
   git status --short --ignored | rg 'analysis/|workspace/|bin/|\.env|\.apk$'
   ```

   A line starting with `!!` is correctly ignored. Fail if `analysis/`,
   `workspace/`, `bin/`, `.env` or any `*.apk` appears as modified, staged or
   untracked (`M`, `A`, `??`).

2. Confirm no generated file is staged (`patches-list.json`,
   `patches-bundle.json`, `PATCHES.md`, `CHANGELOG.md`, README patch block,
   `gradle.properties` version).

3. Stage only intended files and commit:

   ```bash
   git add <files>
   git commit -m "feat(<app>): <summary>"
   ```

4. Push to `main`:

   ```bash
   git push origin main
   ```

Do not create a branch, merge request or release by hand.

## Generated files: never edit

`release.yml` and `.releaserc` manage these:

- `patches-list.json`
- `patches-bundle.json`
- `PATCHES.md`
- `CHANGELOG.md`
- the README block between `PATCHES_START` and `PATCHES_END`
- `version` in `gradle.properties`

Do not stage them by hand. If a release changed them, pull the release commit.
On a merge conflict take one side with `git checkout --ours/--theirs <file>`
and let the next release regenerate them. Never hand-merge them.

## Release flow

1. Commit on `main` with a semantic message.
2. CI builds and creates the release for `feat`, `fix`, `perf`, `bump` or
   `build(Needs bump)`.
3. `chore:` and `docs:` commits do not create a release.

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

- [ ] On `main`
- [ ] `./gradlew buildAndroid` passes
- [ ] `./gradlew check` passes
- [ ] CLI test patch reports 0 patch failures
- [ ] `patches-list.json` has non-empty `name`, `description` and
      `compatiblePackages` for every patch
- [ ] No duplicate patch names or malformed version strings
- [ ] No generated file staged
- [ ] No `.env`, token, keystore, APK, `analysis/`, `workspace/` or `bin/`
      content staged
- [ ] Commit message is `feat(<app>):` or `fix(<app>):`
- [ ] `git status` reviewed

## Recovery

- Bad local commit, not pushed: `git reset --soft HEAD~1` and recommit.
- Bad pushed commit: make a new `fix:` or `chore:` commit. Do not rewrite
  release history.
- Broken release: create a new release. Do not force-push the old one.
