#!/usr/bin/env node
// Installs and maintains this AI workspace in a project.
// Usage: npx github:VoidPanther0/Morphe-Patches-SKILL [--update|--doctor|--help] [target]
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");

const root = __dirname;
const args = process.argv.slice(2);
const flags = args.filter((arg) => arg.startsWith("-"));
const positional = args.filter((arg) => !arg.startsWith("-"));
const target = path.resolve(positional[0] || ".");
const knownFlags = new Set(["--help", "-h", "--update", "--doctor"]);

const MANIFEST = ".morphe-skill-manifest.json";
// Only these managed roots and top-level instruction files are ever written.
// patches/, extensions/, analysis/, workspace/, bin/ and scripts/ are off-limits.
const managedRoots = [".opencode", "docs", "tools"];
const topFiles = ["AGENTS.md", "CLAUDE.md", "GEMINI.md"];
const mirrorDirs = [".claude", ".agents"];
// Mirror: .opencode/skills/<skill>/SKILL.md -> .claude/skills/<skill>/
//         .opencode/agents/<agent>.md -> .claude/agents/<agent>/
//         .opencode/skills/<skill>/references/* -> .claude/skills/<skill>/references/*

function help() {
  console.log(`Morphe Patches Skill

Usage:
  morphe-skills [target]            Install the workspace into target (default: .)
  morphe-skills --update [target]   Refresh managed files and add new skills in an existing project
  morphe-skills --doctor [target]   Check Node, Java, morphe-cli.jar, jadx, apktool, adb and python
  morphe-skills --help             Show this help

Examples:
  npx github:VoidPanther0/Morphe-Patches-SKILL ./my-app
  npx github:VoidPanther0/Morphe-Patches-SKILL --update ./my-app
  npx github:VoidPanther0/Morphe-Patches-SKILL --doctor ./my-app

Modes are exclusive. A manifest (${MANIFEST}) tracks managed files so --update
can add new managed skills and references safely, skip user-owned files, prune
removed managed files, and never touch patches/, extensions/ or user
workspaces. .opencode/ is the single source; skills mirror to .claude/skills/
and .agents/skills/, agents mirror to .claude/agents/.`);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

const posix = (rel) => rel.split(path.sep).join("/");
const resolve = (base, rel) => path.join(base, ...rel.split("/"));

const contentOf = (source) =>
  source.content !== undefined ? Buffer.from(source.content) : fs.readFileSync(source.from);
// Ignore CRLF/LF differences: Git on Windows rewrites line endings.
const hashOf = (data) =>
  crypto.createHash("sha256").update(data.toString("utf8").replace(/\r\n/g, "\n")).digest("hex");

function writeFile(dest, source) {
  // Write a temp file first so a failed copy never destroys the old one.
  // Renaming over a symlink replaces the link, not what it points to.
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const temp = `${dest}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(temp, contentOf(source), { flag: "wx" });
    if (source.from) fs.chmodSync(temp, fs.statSync(source.from).mode);
    fs.renameSync(temp, dest);
  } finally {
    fs.rmSync(temp, { force: true });
  }
}

function backup(dest) {
  let file = `${dest}.bak`;
  for (let i = 1; fs.existsSync(file); i++) file = `${dest}.bak${i}`;
  fs.copyFileSync(dest, file);
}

// A manifest entry may only be deleted if it stays inside a managed location.
function removable(target, rel) {
  const parts = rel.split("/");
  if (parts.some((p) => p === "" || p === "." || p === ".." || p.includes("\\"))) return false;
  if (![...managedRoots, ...mirrorDirs].includes(parts[0]) && !topFiles.includes(rel)) return false;
  const parentDir = path.dirname(resolve(target, rel));
  if (!fs.existsSync(parentDir)) return false;
  const parent = fs.realpathSync(parentDir);
  const realTarget = fs.realpathSync(target);
  if (process.platform === "win32") {
    return (
      parent.toLowerCase().startsWith(realTarget.toLowerCase() + path.sep) ||
      topFiles.includes(rel)
    );
  }
  return parent.startsWith(realTarget + path.sep) || topFiles.includes(rel);
}

function walk(dir, prefix, desired) {
  if (!fs.existsSync(dir)) return;
  let names;
  try {
    names = fs.readdirSync(dir);
  } catch {
    return;
  }
  for (const name of names) {
    if (name === "__pycache__" || name.endsWith(".pyc")) continue;
    const full = path.join(dir, name);
    const rel = `${prefix}/${name}`;
    let stat;
    try {
      stat = fs.statSync(full);
    } catch {
      continue;
    }
    if (stat.isDirectory()) {
      walk(full, rel, desired);
    } else if (stat.isFile()) {
      desired.set(posix(rel), { from: full });
    }
  }
}

function claudeAgent(text, name) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return null;
  const description = (match[1].match(/^description:\s*(.+)$/m) || [])[1] || "";
  return `---\nname: ${name}\ndescription: ${description}\n---\n\n${match[2]}`;
}

// Map every file the installer is allowed to manage, including mirrors.
function desiredFiles() {
  const desired = new Map();
  for (const name of topFiles) {
    const from = path.join(root, name);
    try {
      if (fs.existsSync(from) && fs.statSync(from).isFile()) {
        desired.set(name, { from });
      }
    } catch {
      // Skip unreadable managed file.
    }
  }
  for (const entry of managedRoots) {
    walk(path.join(root, entry), entry, desired);
  }

  const skills = path.join(root, ".opencode", "skills");
  if (fs.existsSync(skills)) {
    let entries = [];
    try {
      entries = fs.readdirSync(skills);
    } catch {
      entries = [];
    }
    for (const skill of entries) {
      const dir = path.join(skills, skill);
      try {
        if (!fs.statSync(dir).isDirectory()) continue;
      } catch {
        continue;
      }
      for (const mirror of mirrorDirs) {
        walk(dir, `${mirror}/skills/${skill}`, desired);
      }
    }
  }

  const agents = path.join(root, ".opencode", "agents");
  if (fs.existsSync(agents)) {
    let files = [];
    try {
      files = fs.readdirSync(agents);
    } catch {
      files = [];
    }
    for (const file of files.filter((f) => f.endsWith(".md"))) {
      const from = path.join(agents, file);
      try {
        if (!fs.statSync(from).isFile()) continue;
        const content = claudeAgent(
          fs.readFileSync(from, "utf8"),
          path.basename(file, ".md"),
        );
        if (content) desired.set(`.claude/agents/${file}`, { content });
      } catch {
        // Skip unreadable agent file.
      }
    }
  }
  return desired;
}

function readManifest(target) {
  const file = resolve(target, MANIFEST);
  if (!fs.existsSync(file)) return null;
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    data = null;
  }
  if (!data || data.version !== 1 || !Array.isArray(data.managed)) {
    fail(`Invalid manifest: ${file}\nRestore it from Git, or delete it and run --update. Nothing was changed.`);
  }
  return {
    managed: new Set(data.managed),
    userOwned: new Set(Array.isArray(data.userOwned) ? data.userOwned : []),
    hashes: new Map(Object.entries(data.hashes || {})),
  };
}

function writeManifest(target, state) {
  const data = {
    version: 1,
    managed: [...state.managed].sort(),
    userOwned: [...state.userOwned].sort(),
    hashes: Object.fromEntries([...state.hashes].sort()),
  };
  writeFile(resolve(target, MANIFEST), { content: `${JSON.stringify(data, null, 2)}\n` });
}

function install(target, update) {
  const sameOrInside =
    process.platform === "win32"
      ? target.toLowerCase() === root.toLowerCase() ||
        target.toLowerCase().startsWith(root.toLowerCase() + path.sep)
      : target === root || target.startsWith(root + path.sep);
  if (sameOrInside) {
    fail(`Target must be outside the package: ${target}`);
  }
  if (fs.existsSync(target) && !fs.statSync(target).isDirectory()) {
    fail(`Target is not a directory: ${target}`);
  }
  if (update && !fs.existsSync(target)) {
    fail(`Target does not exist: ${target}`);
  }
  fs.mkdirSync(target, { recursive: true });

  const desired = desiredFiles();
  let state = readManifest(target);
  const legacy = update && !state;
  if (!state) {
    state = { managed: new Set(), userOwned: new Set(), hashes: new Map() };
    // Bootstrap an install made by an older CLI: existing managed files stay
    // refreshable; everything else is left untouched.
    if (legacy) {
      for (const rel of desired.keys()) {
        if (fs.existsSync(resolve(target, rel))) state.managed.add(rel);
      }
    }
  }
  if (update && state.managed.size === 0) {
    fail(`Nothing to update in ${target}. Run the installer first.`);
  }

  let added = 0;
  let refreshed = 0;
  let removed = 0;
  const kept = [];
  const backedUp = [];
  try {
    for (const [rel, source] of desired) {
      if (state.userOwned.has(rel)) continue;
      const dest = resolve(target, rel);
      const next = hashOf(contentOf(source));
      if (state.managed.has(rel)) {
        // Respect an intentional deletion of a managed file.
        if (!fs.existsSync(dest)) continue;
        const current = hashOf(fs.readFileSync(dest));
        if (current !== next) {
          const previous = state.hashes.get(rel);
          if (previous && current !== previous) {
            kept.push(rel);
            continue;
          }
          if (!previous) {
            // Older manifest: we cannot tell whether the user edited it.
            backup(dest);
            backedUp.push(rel);
          }
          writeFile(dest, source);
          refreshed++;
        }
      } else if (fs.existsSync(dest)) {
        if (fs.statSync(dest).isFile() && hashOf(fs.readFileSync(dest)) === next) {
          // Identical to what we ship: safe to manage from now on.
          state.managed.add(rel);
          state.hashes.set(rel, next);
          continue;
        }
        // Pre-existing file we did not install: never overwrite it.
        state.userOwned.add(rel);
        continue;
      } else {
        writeFile(dest, source);
        state.managed.add(rel);
        added++;
      }
      state.hashes.set(rel, next);
    }

    // Drop files that no longer ship; delete them only if unmodified.
    for (const rel of [...state.managed]) {
      if (desired.has(rel)) continue;
      const dest = resolve(target, rel);
      if (fs.existsSync(dest)) {
        const previous = state.hashes.get(rel);
        if (previous && removable(target, rel) && hashOf(fs.readFileSync(dest)) === previous) {
          fs.rmSync(dest);
          removed++;
        } else {
          kept.push(rel);
        }
      }
      state.managed.delete(rel);
      state.hashes.delete(rel);
    }
  } finally {
    // Record what was written, so a retry can finish the job.
    writeManifest(target, state);
  }

  console.log(
    `${update ? "Update successful" : "Install successful"} in ${target}`,
  );
  console.log(`  managed: ${state.managed.size} files (+${added} new, ${refreshed} refreshed, ${removed} removed)`);
  for (const rel of kept) console.log(`  kept your version: ${rel}`);
  for (const rel of backedUp) console.log(`  backed up before refresh: ${rel}.bak`);
  console.log(`  mirrors: .claude/skills, .claude/agents, .agents/skills (Claude Code, Codex, Gemini CLI)`);
  console.log(`  manifest: ${MANIFEST}`);
}

function commandVersion(command, args) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    shell: process.platform === "win32",
    timeout: 5000,
  });
  if (result.error || result.status !== 0) return null;
  const text = `${result.stdout || ""}${result.stderr || ""}`.trim();
  return text.split(/\r?\n/)[0] || "installed";
}

function doctor(target) {
  const [major, minor] = process.versions.node.split(".").map(Number);
  const nodeOk = major > 16 || (major === 16 && minor >= 7);
  const java = commandVersion("java", ["-version"]);
  const javaMajor = Number((/version "(\d+)/.exec(java || "") || [])[1] || 0);
  const jadx = commandVersion("jadx", ["--version"]);
  const apktool = commandVersion("apktool", ["--version"]);
  const adb = commandVersion("adb", ["version"]);
  const python =
    commandVersion("python", ["--version"]) ||
    commandVersion("python3", ["--version"]);
  const checks = [
    {
      name: "node",
      ok: nodeOk,
      detail: `v${process.versions.node}${nodeOk ? "" : " (need 16.7 or newer)"}`,
    },
    {
      name: "java",
      ok: javaMajor >= 21,
      detail: java ? `${java}${javaMajor >= 21 ? "" : " (need 21 or newer)"}` : "not found (install JDK 21+)",
    },
    {
      name: "morphe-cli",
      ok: fs.existsSync(path.join(target, "bin", "morphe-cli.jar")),
      optional: true,
      detail: fs.existsSync(path.join(target, "bin", "morphe-cli.jar"))
        ? path.join(target, "bin", "morphe-cli.jar")
        : "not found (needed to patch APKs; place it in bin/morphe-cli.jar)",
    },
    {
      name: "jadx",
      ok: Boolean(jadx),
      optional: true,
      detail: jadx || "not found (needed for decompilation)",
    },
    {
      name: "apktool",
      ok: Boolean(apktool),
      optional: true,
      detail: apktool || "not found (needed for smali/resource decoding)",
    },
    {
      name: "adb",
      ok: Boolean(adb),
      optional: true,
      detail: adb || "not found (optional, needed for device install)",
    },
    {
      name: "python",
      ok: Boolean(python),
      optional: true,
      detail: python || "not found (optional, needed for tools/)",
    },
    {
      name: "auto-extract",
      ok: fs.existsSync(path.join(target, "tools", "auto_extract.py")),
      optional: true,
      detail: fs.existsSync(path.join(target, "tools", "auto_extract.py"))
        ? path.join(target, "tools", "auto_extract.py")
        : "not found (run node cli.js --update to install the extraction engine)",
    },
  ];

  console.log(`Morphe Patches Skill doctor (${target})`);
  for (const check of checks) {
    const status = check.ok ? "OK  " : check.optional ? "WARN" : "FAIL";
    console.log(`  ${status} ${check.name.padEnd(10)} ${check.detail}`);
  }
  const failed = checks.filter((check) => !check.ok && !check.optional);
  if (failed.length) {
    console.log(`\n${failed.length} check(s) failed.`);
    process.exit(1);
  }
  console.log("\nRequired checks passed.");
  if (checks.some((check) => !check.ok && check.optional)) {
    console.log("Some optional tools are missing; the full patching pipeline needs them.");
  }
}

try {
  if (flags.some((flag) => !knownFlags.has(flag))) {
    fail(`Unknown option: ${flags.find((flag) => !knownFlags.has(flag))}\nRun with --help for usage.`);
  }
  if (positional.length > 1) {
    fail("Only one target directory is allowed.");
  }
  if (new Set(flags.map((f) => (f === "-h" ? "--help" : f))).size > 1) {
    fail("Modes are exclusive: use one of --update, --doctor or --help.");
  }
  if (flags.includes("--help") || flags.includes("-h")) {
    help();
  } else if (flags.includes("--doctor")) {
    doctor(target);
  } else {
    install(target, flags.includes("--update"));
  }
} catch (error) {
  fail(error && error.message ? error.message : String(error));
}
