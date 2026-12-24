# smali-tracing.md

## Fast Smali Tracing Patterns

### Method definition
```
rg -n --glob '*.smali' '^\\.method .*bar\(' workspace/<app>/apktool/smali
```

### Callers of an exact descriptor
```
rg -n --glob '*.smali' 'Lcom/example/Foo;->bar\(' workspace/<app>/apktool/smali
```

### All invokes touching a class
```
rg -n --glob '*.smali' 'invoke-[a-z/-]+.*Lcom/example/Foo;' workspace/<app>/apktool/smali
```

### String anchor with small context window
```
rg -n --glob '*.smali' -C 3 'const-string.*"unique text"' workspace/<app>/apktool/smali
```

### Field access
```
rg -n --glob '*.smali' '(sget|sput|iget|iput)-[a-z]+.*Lcom/example/Foo;->INSTANCE' workspace/<app>/apktool/smali
```

### Build method index once, then query
```
rg --no-filename -o --glob '*.smali' 'L[^;]+;->[^ (]+\\([^)]*\\)[^ ]+' workspace/<app>/apktool/smali | sort -u > workspace/<app>/method-index.txt
rg -n 'bar(' workspace/<app>/method-index.txt
```

### For obfuscated hooks
1. Start from a unique string, resource id, SDK class, or error message.
2. Use `rg -l` to get the few matching files.
3. Inspect only the matching method with `sed -n '/.method .*name/,/.end method/p'`.
4. Record its full descriptor and find callers one hop at a time.
5. Stop when the deciding method is reached; do not walk every caller.

## Context Budget
- Prefer `rg -l` and `--max-count` over full output.
- Use `-C 2` or `-C 3`, not large context windows.
- Search all `smali_classes*` directories for split APKs.
- Save indexes and evidence in `workspace/<app>/`, not in chat.