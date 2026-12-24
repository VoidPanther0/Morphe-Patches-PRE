# AGENTS.md

## Repository Directory Map

```
.
├── .opencode/              # AI agent definitions and skills
│   ├── agents/             # 3-agent orchestration system
│   └── skills/             # 3 modular skills with references/
├── .ai/                  # (DEPRECATED - keep empty for backward compat)
├── docs/                 # Morphe Patcher API reference
├── tools/                # Stdlib Python pipeline helpers
├── package.json
├── cli.js                # Install/update/maintain this workspace
├── AGENTS.md, CLAUDE.md, GEMINI.md  # per-tool instructions
├── LICENSE, CREDITS.md
└── workspace/            # Per-app APK workspace (gitignored)
```

## Git Workflow Rule

**Strict `main`-only workflow.** Never create, switch to, merge from, or push a `dev` branch. This is a solo patch repository that releases from `main` only. In GitHub Actions, messages like `Back merge main to dev (Skipped)` and `Open a PR to main` are normal when working on `main`.

- All work happens on `main`.
- When deployment/commit/push is requested, run the gates, commit on `main`, and push directly to `origin main`.
- Never substitute a `dev` branch or PR.

## Verify Morphe APIs

**Always verify Morphe APIs in `docs/` before writing code.** Never invent or rely on memory for Morphe APIs.

- Check `docs/4_apis.md` for bytecode/resource APIs, `resourceXml`, manifest and ARSCLib edits.
- Check `docs/5_patcher_changes.md` for version-specific API changes and deprecated APIs.
- Check `docs/2_2_1_fingerprinting.md` for fingerprint DSL and `compatiblePackages`.
- Check `docs/3_structure_and_conventions.md` for patch structure, naming and conventions.

## Verification Commands

Run these before declaring work done:

```bash
./gradlew test
./gradlew buildAndroid
node cli.js --doctor
```

- `buildAndroid` runs `checkAndroidApi`, which rejects JDK APIs missing on Android API 26.
- `test` is the mandatory smoke-test gate.
- `--doctor` checks Node, Java/JDK, `bin/morphe-cli.jar`, `jadx`, `apktool`, `adb` and `python`.