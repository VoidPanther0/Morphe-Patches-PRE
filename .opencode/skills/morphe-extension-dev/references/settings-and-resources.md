# Settings and resource hooks

## Patch options

Declare options inside the `patch { }` block; read the exact signatures in
`docs/4_apis.md` before coding.

- `booleanOption`, `stringOption`, `intOption` take `title`, `default`, `key`,
  `description`, and optional `values` for a fixed choice set.
- Use `listOption` only when the patcher version documents it.
- Give every option a stable `key` and safe `default`. Validate user input in
  `execute`, warn and return on bad values instead of crashing the patch.
- Do not add an option for something the code can decide reliably.

## Resource and manifest edits (ARSCLib)

- Prefer `resourceXml(path)` over `document(path)`; it edits compiled XML and
  the resource table directly. Always close with `use`.
- Value edit: `resourceXml("res/values/strings.xml").use { it.resource("app_name").text = "..." }`.
- Add or replace a file without decoding:
  `resourceFile("res/values-de/strings.xml", false).writeText(...)`.
- Delete with `deleteResource(path)`; manifest and `resources.arsc` cannot be
  deleted. Never edit binary `resources.arsc` by hand.
- Discover entries with `listApkEntries(prefix)` or `listDecodableFiles(glob)`;
  call `decode(glob)` before listing or walking a resource directory.
- Manifest surgery: remove permissions/activities/providers by exact name or
  deliberate suffix, iterate backwards when removing nodes, preserve unrelated
  attributes and `configChanges`, count changes and log the result.

## Warnings vs fatal errors

- Warn and no-op for optional targets: an absent SDK, resource or theme.
- Throw `PatchException` (or `error(...)`) when continuing would produce a
  broken or misleading APK: failed byte assertion, required fingerprint with
  zero or multiple matches, missing required split, dex-less output.

See `docs/4_apis.md`, `.ai/steering/08-advanced-patch-patterns.md` and
`.ai/steering/09-app-patching-recipes.md` (settings, AMOLED, MicroG).
