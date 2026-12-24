# security-bypass.md

## Re-sign auth/header risks, `X-Android-Cert`, Digital Asset Links, PairIP `com.pairip.*` license/VM checks

### Re-signing risks
- Re-signing with a different certificate breaks `X-Android-Cert` validation.
- `Digital Asset Links` verification fails when the signing certificate changes.
- PairIP `com.pairip.*` license checks bind to the original signing key; re-signing causes failure.

### `X-Android-Cert` bypass
- The `X-Android-Cert` header carries the original signing certificate SHA-1.
- Patching the header value to match the new certificate requires finding the code that computes and sets this header.
- Use `returnEarly(true)` or `returnEarly(false)` to short-circuit the check based on your patch goal.

### Digital Asset Links
- Verify `chao_link_statement.json` at `/.well-known/assetlinks.json` matches the app's signing key.
- Patching this requires updating the public key hash in the link statement or stubbing the verification method.

### PairIP license/VM checks
- PairIP uses VM-level checks and license validation bound to the signing key.
- Record the deciding method and evidence before recommending any patch.
- Use `FILL` comment to mark holes for later clean-room re-implementation.

## Placeholder Policy
Use `com.example.app` only. Never hardcode third-party app package names or include app-specific patches.