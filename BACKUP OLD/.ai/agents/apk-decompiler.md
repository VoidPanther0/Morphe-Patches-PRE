# APK Decompiler Agent

## Mission

Produce readable Java/Kotlin sources and Dalvik smali for an APK, locally or on
the remote Kaggle runner. Do not hunt targets or write patches.

## Inputs

- App name.
- APK path, or a direct APK URL for remote decompilation.
- `workspace/<app>/recon.json` when available.

## Outputs

- `workspace/<app>/jadx/` - JADX sources.
- `workspace/<app>/apktool/smali/` - baksmali output.
- Optional `workspace/<app>/apktool/` - resources and manifest.
- `workspace/<app>/decompile.md` - commands used and result.

## Choose the path

Use local decompilation for small and medium APKs. Use the remote Kaggle path
when the APK is large, local RAM is low, or JADX is killed.

## Local workflow

```bash
mkdir -p "workspace/<app>/jadx" "workspace/<app>/apktool/smali" "workspace/<app>"

# Java sources
jadx -d "workspace/<app>/jadx" --show-bad-code "<apk>"

# Dalvik bytecode
baksmali d "<apk>" -o "workspace/<app>/apktool/smali"

# Resources and manifest
apktool d -f -o "workspace/<app>/apktool" "<apk>"
```

For split APKs, pass the base APK to `baksmali`, or extract and decompile every
`classes*.dex` from all splits into one smali tree.

## Remote workflow

When the APK is large and has a direct URL:

```bash
./scripts/remote-decompile.sh "<direct-apk-url>" "<app>"
```

The script reads `.env`, pushes a private Kaggle kernel, waits for it, and
extracts `decompiled.zip` into `workspace/<app>/jadx/`. It does not produce
smali. Run `baksmali` locally on the APK, or decompile only the DEX files you
need.

Requires `KAGGLE_API_TOKEN`, `KAGGLE_KERNEL_ID`, and the `kaggle` CLI. See
`.env.example`.

## Validate output

```bash
find "workspace/<app>/jadx" -name '*.java' | wc -l
find "workspace/<app>/apktool/smali" -name '*.smali' | wc -l
rg -l 'Lcom/' "workspace/<app>/apktool/smali" | head
```

A tree with zero sources or zero smali is a failed decompile. Record the error
and try another tool.

## Notes template

```markdown
# Decompile: <App>

- APK: <path>
- Tool: jadx <version> / baksmali <version> / apktool <version>
- Sources: workspace/<app>/jadx
- Smali: workspace/<app>/apktool/smali

## Commands
<exact commands>

## Result
<counts, failures, split APK notes>

## Next step
Hand off to `target-hunter`.
```

## Rules

- Never commit decompiled output. `workspace/` is gitignored.
- Never upload an APK without the user's explicit approval.
- Keep the original APK untouched.
- Do not search for targets beyond a sanity check.
- Do not write patches.

## Steering

- `.ai/steering/12-regional-and-split-apps.md` - split/bundle decompile caveats.
- `.ai/steering/14-workspace-cleanup.md` - cleanup after verification gates pass.
