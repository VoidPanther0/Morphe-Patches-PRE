const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const cli = path.join(__dirname, "..", "cli.js");
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), "skill-"));
const read = (...p) => fs.readFileSync(path.join(...p), "utf8");
const manifest = (dir) => path.join(dir, ".morphe-skill-manifest.json");

function installed() {
  const dir = temp();
  assert.strictEqual(run(dir).status, 0);
  return dir;
}

test("install mirrors canonical .opencode files", () => {
  const dir = installed();
  assert.ok(fs.existsSync(path.join(dir, ".opencode/agents/MorphePatcher.md")));
  assert.ok(fs.existsSync(path.join(dir, ".opencode/skills/apk-analysis/SKILL.md")));
  assert.ok(fs.existsSync(path.join(dir, ".claude/skills/apk-analysis/SKILL.md")));
  assert.ok(fs.existsSync(path.join(dir, ".claude/agents/MorphePatcher.md")));
  assert.ok(fs.existsSync(path.join(dir, ".agents/skills/morphe-patching/SKILL.md")));
  assert.ok(
    fs.existsSync(path.join(dir, ".agents/skills/morphe-patching/references/universal-patterns.md")),
  );
  assert.match(read(dir, ".claude/agents/apk-analyst.md"), /^---\nname: apk-analyst\n/m);
  assert.ok(!fs.existsSync(path.join(dir, ".ai")));
});

test("update keeps user edits", () => {
  const dir = installed();
  fs.appendFileSync(path.join(dir, "AGENTS.md"), "mine\n");
  assert.strictEqual(run("--update", dir).status, 0);
  assert.match(read(dir, "AGENTS.md"), /mine/);
});

test("old manifest without hashes backs up edits", () => {
  const dir = installed();
  const data = JSON.parse(read(manifest(dir)));
  delete data.hashes;
  fs.writeFileSync(manifest(dir), JSON.stringify(data));
  fs.appendFileSync(path.join(dir, "AGENTS.md"), "mine\n");
  assert.strictEqual(run("--update", dir).status, 0);
  assert.match(read(dir, "AGENTS.md.bak"), /mine/);
});

test("corrupt manifest stops without changes", () => {
  const dir = installed();
  fs.writeFileSync(manifest(dir), "bad");
  assert.strictEqual(run(dir).status, 1);
  assert.strictEqual(read(manifest(dir)), "bad");
});

test("removes only unmodified stale files inside the target", () => {
  const dir = installed();
  const data = JSON.parse(read(manifest(dir)));
  const hash = require("crypto").createHash("sha256").update("old").digest("hex");
  const outside = `${dir}-victim`;
  const escape = `../${path.basename(outside)}`;
  fs.writeFileSync(outside, "old");
  fs.writeFileSync(path.join(dir, "docs", "old.md"), "old");
  fs.writeFileSync(path.join(dir, "docs", "edited.md"), "changed");
  for (const rel of ["docs/old.md", "docs/edited.md", escape]) {
    data.managed.push(rel);
    data.hashes[rel] = hash;
  }
  fs.writeFileSync(manifest(dir), JSON.stringify(data));
  assert.strictEqual(run("--update", dir).status, 0);
  assert.ok(!fs.existsSync(path.join(dir, "docs", "old.md")));
  assert.ok(fs.existsSync(path.join(dir, "docs", "edited.md")));
  assert.ok(fs.existsSync(outside));
});

test("rejects conflicting modes and extra targets", () => {
  assert.strictEqual(run("--update", "--doctor").status, 1);
  assert.strictEqual(run(temp(), temp()).status, 1);
});

test("CRLF line endings are not treated as edits", () => {
  const dir = installed();
  const file = path.join(dir, "AGENTS.md");
  fs.writeFileSync(file, read(file).replace(/\r?\n/g, "\r\n"));
  assert.doesNotMatch(run("--update", dir).stdout, /kept your version/);
});

test("lost manifest re-adopts identical files", () => {
  const dir = installed();
  fs.rmSync(manifest(dir));
  assert.strictEqual(run(dir).status, 0);
  assert.ok(JSON.parse(read(manifest(dir))).managed.includes("AGENTS.md"));
});

test("failed install still records written files", () => {
  const dir = temp();
  fs.writeFileSync(path.join(dir, "tools"), "");
  assert.strictEqual(run(dir).status, 1);
  assert.ok(JSON.parse(read(manifest(dir))).managed.includes("AGENTS.md"));
});

test("update does not create a missing folder", () => {
  const dir = path.join(temp(), "missing");
  assert.strictEqual(run("--update", dir).status, 1);
  assert.ok(!fs.existsSync(dir));
});
