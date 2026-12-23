#!/usr/bin/env node
// Installs this AI workspace into a project.
// Usage: npx github:VoidPanther0/Morphe-Patches-SKILL [target]
const fs = require("fs");
const path = require("path");

const root = __dirname;
const target = path.resolve(process.argv[2] || ".");
if (target === root || target.startsWith(root + path.sep)) {
  console.error(`Target must be outside the package: ${target}`);
  process.exit(1);
}
fs.mkdirSync(target, { recursive: true });

// Remove first: cpSync refuses to overwrite an existing symlink with a
// directory (ERR_FS_CP_DIR_TO_NON_DIR), even with force: true.
const copy = (from, to) => {
  fs.rmSync(to, { recursive: true, force: true });
  fs.cpSync(from, to, { recursive: true, force: true });
};
const entries = [".agents", ".ai", "docs", "AGENTS.md", "CLAUDE.md", "GEMINI.md"];
let updated = false;
for (const entry of entries) {
  const dest = path.join(target, entry);
  if (fs.existsSync(dest)) updated = true;
  try {
    copy(path.join(root, entry), dest);
  } catch (error) {
    console.warn(`  skipped ${entry}: ${error.message}`);
  }
}

// .agents is the workspace. OpenCode reads .opencode and Claude Code reads
// .claude, so mirror the same agents and skills there.
const skills = path.join(root, ".agents", "skills");
const agents = path.join(root, ".agents", "agents");
if (fs.existsSync(skills)) {
  for (const skill of fs.readdirSync(skills)) {
    for (const dir of [".opencode", ".claude"]) {
      const dest = path.join(target, dir, "skills", skill);
      if (fs.existsSync(dest)) updated = true;
      try {
        copy(path.join(skills, skill), dest);
      } catch (error) {
        console.warn(`  skipped ${dir}/skills/${skill}: ${error.message}`);
      }
    }
  }
}
if (fs.existsSync(agents)) {
  const dest = path.join(target, ".opencode", "agents");
  if (fs.existsSync(dest)) updated = true;
  try {
    copy(agents, dest);
  } catch (error) {
    console.warn(`  skipped .opencode/agents: ${error.message}`);
  }
  for (const file of fs.readdirSync(agents).filter((f) => f.endsWith(".md"))) {
    const text = fs.readFileSync(path.join(agents, file), "utf8");
    const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
    if (!match) continue;
    const description = (match[1].match(/^description:\s*(.+)$/m) || [])[1] || "";
    const name = path.basename(file, ".md");
    const content = `---\nname: ${name}\ndescription: ${description}\n---\n\n${match[2]}`;
    fs.mkdirSync(path.join(target, ".claude", "agents"), { recursive: true });
    fs.writeFileSync(path.join(target, ".claude", "agents", file), content);
  }
}

console.log(`${updated ? "Update successful" : "Install successful"} in ${target}`);
console.log("  .ai, .agents, docs, AGENTS.md, CLAUDE.md, GEMINI.md");
console.log("  .opencode/agents, .opencode/skills (OpenCode)");
console.log("  .claude/agents, .claude/skills (Claude Code)");
