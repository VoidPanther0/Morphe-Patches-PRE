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

const copy = (from, to) => fs.cpSync(from, to, { recursive: true, force: true });
const entries = [".agents", ".ai", "AGENTS.md", "CLAUDE.md", "GEMINI.md"];
for (const entry of entries) {
  copy(path.join(root, entry), path.join(target, entry));
}

// .agents is the workspace. OpenCode reads .opencode and Claude Code reads
// .claude, so mirror the same agents and skills there.
const skills = path.join(root, ".agents", "skills");
const agents = path.join(root, ".agents", "agents");
if (fs.existsSync(skills)) {
  for (const skill of fs.readdirSync(skills)) {
    copy(path.join(skills, skill), path.join(target, ".opencode", "skills", skill));
    copy(path.join(skills, skill), path.join(target, ".claude", "skills", skill));
  }
}
if (fs.existsSync(agents)) {
  copy(agents, path.join(target, ".opencode", "agents"));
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

console.log(`Installed into ${target}`);
console.log("  .ai, .agents, AGENTS.md, CLAUDE.md, GEMINI.md");
console.log("  .opencode/agents, .opencode/skills (OpenCode)");
console.log("  .claude/agents, .claude/skills (Claude Code)");
