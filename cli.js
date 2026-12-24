#!/usr/bin/env node
// Installs and maintains this AI workspace in a project.
// Usage: npx github:VoidPanther0/Morphe-Patches-SKILL [--update|--doctor|--help] [target]
const fs = require("fs");
const path = require("path");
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
const managedRoots = [".opencode", ".ai", "docs", "tools"];
const topFiles = ["AGENTS.md", "CLAUDE.md", "GEMINI.md"];
const mirrorDirs = [".claude", ".agents"];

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
can add new managed skills and references safely, skip user-owned files, and
never touch patches/, extensions/ or user workspaces. Skills are mirrored to
.claude/skills/ and .agents/skills/.`);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

const posix = (rel) => rel.split(path.sep).join("/");
const resolve = (base, rel) => path.join(base, ...rel.split("/"));

function writeFile(dest, source) {
  // Remove first: cpSync/copyFileSync refuses to overwrite a symlink reliably.
  fs.rmSync(dest, { force: true });
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (source.content !== undefined) {
    fs.writeFileSync(dest, source.content);
  } else {
    fs.copyFileSync(source.from, dest);
  }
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
  try {
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    if (data.version !== 1 || !Array.isArray(data.managed)) return null;
    return {
      managed: new Set(data.managed),
      userOwned: new Set(Array.isArray(data.userOwned) ? data.userOwned : []),
    };
  } catch {
    return null;
  }
}

function writeManifest(target, state) {
  const data = {
    version: 1,
    managed: [...state.managed].sort(),
    userOwned: [...state.userOwned].sort(),
  };
  const file = resolve(target, MANIFEST);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

function install(target, update) {
  if (target === root || target.startsWith(root + path.sep)) {
    fail(`Target must be outside the package: ${target}`);
  }
  if (fs.existsSync(target) && !fs.statSync(target).isDirectory()) {
    fail(`Target is not a directory: ${target}`);
  }
  fs.mkdirSync(target, { recursive: true });

  const desired = desiredFiles();
  let state = readManifest(target);
  const legacy = update && !state;
  if (!state) {
    state = { managed: new Set(), userOwned: new Set() };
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
  for (const [rel, source] of desired) {
    if (state.userOwned.has(rel)) continue;
    const dest = resolve(target, rel);
    if (state.managed.has(rel)) {
      // Respect an intentional deletion of a managed file.
      if (fs.existsSync(dest)) {
        writeFile(dest, source);
        refreshed++;
      }
      continue;
    }
    if (fs.existsSync(dest)) {
      // Pre-existing file we did not install: never overwrite it.
      state.userOwned.add(rel);
      continue;
    }
    writeFile(dest, source);
    state.managed.add(rel);
    added++;
  }
  writeManifest(target, state);

  console.log(
    `${update || refreshed ? "Update successful" : "Install successful"} in ${target}`,
  );
  console.log(`  managed: ${state.managed.size} files (+${added} new, ${refreshed} refreshed)`);
  console.log(`  mirrors: .claude/skills, .agents/skills (Claude Code, Codex, Gemini CLI)`);
  console.log(`  manifest: ${MANIFEST}`);
}

function commandVersion(command, args) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    shell: process.platform === "win32",
  });
  if (result.error || result.status !== 0) return null;
  const text = `${result.stdout || ""}${result.stderr || ""}`.trim();
  return text.split(/\r?\n/)[0] || "installed";
}

function doctor(target) {
  const [major, minor] = process.versions.node.split(".").map(Number);
  const nodeOk = major > 16 || (major === 16 && minor >= 7);
  const java = commandVersion("java", ["-version"]);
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
      ok: Boolean(java),
      detail: java || "not found (install JDK 21+)",
    },
    {
      name: "morphe-cli",
      ok: fs.existsSync(path.join(target, "bin", "morphe-cli.jar")),
      detail: path.join(target, "bin", "morphe-cli.jar"),
    },
    {
      name: "jadx",
      ok: Boolean(jadx),
      detail: jadx || "not found",
    },
    {
      name: "apktool",
      ok: Boolean(apktool),
      detail: apktool || "not found",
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
  console.log("\nAll required checks passed.");
}

try {
  if (flags.some((flag) => !knownFlags.has(flag))) {
    fail(`Unknown option: ${flags.find((flag) => !knownFlags.has(flag))}\nRun with --help for usage.`);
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
