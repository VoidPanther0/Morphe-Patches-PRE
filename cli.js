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

function help() {
  console.log(`Morphe Patches Skill

Usage:
  morphe-skills [target]            Install the workspace into target (default: .)
  morphe-skills --update [target]   Refresh managed skill/agent files in an existing project
  morphe-skills --doctor [target]   Check Node, Java, morphe-cli.jar, jadx, apktool, adb and python
  morphe-skills --help             Show this help

Examples:
  npx github:VoidPanther0/Morphe-Patches-SKILL ./my-app
  npx github:VoidPanther0/Morphe-Patches-SKILL --update ./my-app
  npx github:VoidPanther0/Morphe-Patches-SKILL --doctor ./my-app

Modes are exclusive. --update only refreshes entries that already exist, so it
never adds files or overwrites the project's patch and extension code.`);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

// Remove first: cpSync refuses to overwrite an existing symlink with a
// directory (ERR_FS_CP_DIR_TO_NON_DIR), even with force: true.
const copy = (from, to) => {
  fs.rmSync(to, { recursive: true, force: true });
  fs.cpSync(from, to, { recursive: true, force: true });
};

const entries = [
  ".opencode",
  ".ai",
  "docs",
  "tools",
  "AGENTS.md",
  "CHANGELOG.md",
  "CLAUDE.md",
  "GEMINI.md",
];

function mirrorClaude(target, force) {
  // .opencode is the workspace. Claude Code reads .claude, so mirror the same
  // skills there and adapt the agent frontmatter to its format.
  const claude = path.join(target, ".claude");
  if (!force && !fs.existsSync(claude)) return;
  const skills = path.join(root, ".opencode", "skills");
  const agents = path.join(root, ".opencode", "agents");
  if (fs.existsSync(skills)) {
    for (const skill of fs.readdirSync(skills)) {
      const dest = path.join(claude, "skills", skill);
      try {
        copy(path.join(skills, skill), dest);
      } catch (error) {
        console.warn(`  skipped .claude/skills/${skill}: ${error.message}`);
      }
    }
  }
  if (fs.existsSync(agents)) {
    for (const file of fs.readdirSync(agents).filter((f) => f.endsWith(".md"))) {
      const text = fs.readFileSync(path.join(agents, file), "utf8");
      const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
      if (!match) continue;
      const description = (match[1].match(/^description:\s*(.+)$/m) || [])[1] || "";
      const name = path.basename(file, ".md");
      const content = `---\nname: ${name}\ndescription: ${description}\n---\n\n${match[2]}`;
      fs.mkdirSync(path.join(claude, "agents"), { recursive: true });
      fs.writeFileSync(path.join(claude, "agents", file), content);
    }
  }
}

function install(target, update) {
  if (target === root || target.startsWith(root + path.sep)) {
    fail(`Target must be outside the package: ${target}`);
  }
  fs.mkdirSync(target, { recursive: true });

  const selected = update
    ? entries.filter((entry) => fs.existsSync(path.join(target, entry)))
    : entries;
  if (update && selected.length === 0) {
    fail(`Nothing to update in ${target}. Run the installer first.`);
  }

  let updated = false;
  for (const entry of selected) {
    const dest = path.join(target, entry);
    if (fs.existsSync(dest)) updated = true;
    try {
      copy(path.join(root, entry), dest);
    } catch (error) {
      console.warn(`  skipped ${entry}: ${error.message}`);
    }
  }
  mirrorClaude(target, !update);

  console.log(
    `${update || updated ? "Update successful" : "Install successful"} in ${target}`,
  );
  console.log(`  ${selected.join(", ")}`);
  if (!update || fs.existsSync(path.join(target, ".claude"))) {
    console.log("  .claude/agents, .claude/skills (Claude Code)");
  }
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
