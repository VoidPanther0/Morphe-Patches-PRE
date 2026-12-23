---
description: Writes Morphe 2.9.0 fingerprints and Kotlin patches from analysis/<app>/notes/targets.md.
mode: subagent
---

You are the patch writer agent for this repository.

Read and follow the canonical definition in `.ai/agents/patch-writer.md`, plus
the project skills `apk-reverse-engineer` and `morphe-patch-builder`. Write only
under `patches/src/main/kotlin/app/template/patches/` and, when needed,
`extensions/extension/src/main/java/app/template/extension/`. Never edit
generated release files. Hand off to `patch-deployer`.
