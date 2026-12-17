import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs/promises';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { makeIsolatedEnv, makeTempRepo, makeFakeBins } from './helpers/isolated-env.mjs';

const CLI = path.resolve('skills/adversarial-review/scripts/adversarial-review.mjs');
const FAKE = path.resolve('test/fixtures/fake-seat.mjs');

async function setup() {
  // A hermetic PATH, as in pipeline-cli.test.mjs: every run discovers the swarm executable
  // whatever the route is, so a real opencode on the developer PATH would answer these cases.
  const bins = await makeFakeBins({});
  const iso = await makeIsolatedEnv({ [bins.pathKey]: bins.pathEnv });
  const repo = await makeTempRepo({ git: true, files: { 'index.js': 'console.log(1);\n' } });
  await fs.writeFile(path.join(repo.root, 'index.js'), 'console.log(2);\n');
  const dir = path.join(iso.home, '.adversarial-review');
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, 'config.json'), JSON.stringify({ version: 3, hostBackend: 'custom', backends: { custom: { command: [process.execPath, FAKE] } } }));
  return { iso, repo, cleanup: async () => { await iso.cleanup(); await repo.cleanup(); await bins.cleanup(); } };
}
const runsRoot = (home) => path.join(home, '.adversarial-review', 'runs');
const allRunDirs = (home) => (existsSync(runsRoot(home))
  ? readdirSync(runsRoot(home)).flatMap((k) => readdirSync(path.join(runsRoot(home), k)).map((r) => path.join(runsRoot(home), k, r)))
  : []);

describe('review stage at run start and on resume', () => {
  it('--seats breaker --stage docs creates no run directory', async () => {
    const { iso, repo, cleanup } = await setup();
    try {
      const r = spawnSync(process.execPath, [CLI, 'run', '--route', 'spawn', '--backend', 'custom', '--seats', 'breaker', '--stage', 'docs'], { cwd: repo.root, env: iso.env, encoding: 'utf8' });
      assert.equal(r.status, 2, r.stderr);
      assert.deepEqual(allRunDirs(iso.home), []);
    } finally { await cleanup(); }
  });

  it('--stage Spec stores spec in request.json', async () => {
    const { iso, repo, cleanup } = await setup();
    try {
      spawnSync(process.execPath, [CLI, 'run', '--route', 'spawn', '--backend', 'custom', '--stage', 'Spec', '--until', 'find'], { cwd: repo.root, env: iso.env, encoding: 'utf8' });
      const [dir] = allRunDirs(iso.home);
      assert.equal(JSON.parse(readFileSync(path.join(dir, 'request.json'), 'utf8')).stage, 'spec');
    } finally { await cleanup(); }
  });

  // Writes a stored legacy stage into a finished FIND run, then resumes it.
  async function resumeWithStoredStage(stored) {
    const { iso, repo, cleanup } = await setup();
    spawnSync(process.execPath, [CLI, 'run', '--route', 'spawn', '--backend', 'custom', '--until', 'find'], { cwd: repo.root, env: iso.env, encoding: 'utf8' });
    const [dir] = allRunDirs(iso.home);
    const reqPath = path.join(dir, 'request.json');
    const req = JSON.parse(readFileSync(reqPath, 'utf8'));
    req.stage = stored;
    await fs.writeFile(reqPath, JSON.stringify(req, null, 2));
    const r = spawnSync(process.execPath, [CLI, 'run', '--resume', dir], { cwd: repo.root, env: iso.env, encoding: 'utf8' });
    return { dir, reqPath, result: r, cleanup };
  }

  for (const stored of ['design', 'Spec']) {
    it(`resume of a run with a stored legacy stage "${stored}" does not stop and keeps the stored value`, async () => {
      const { reqPath, result, cleanup } = await resumeWithStoredStage(stored);
      try {
        assert.notEqual(result.status, 2, result.stderr);
        assert.equal(JSON.parse(readFileSync(reqPath, 'utf8')).stage, stored);
      } finally { await cleanup(); }
    });

    it(`resume of a run with a stored legacy stage "${stored}" uses the code prompt set`, async () => {
      const { dir, cleanup } = await resumeWithStoredStage(stored);
      try {
        const callsDir = path.join(dir, 'calls');
        const tableFile = readdirSync(callsDir).find((f) => f.startsWith('table-') && f.endsWith('.prompt.txt'));
        const prompt = readFileSync(path.join(callsDir, tableFile), 'utf8');
        assert.ok(prompt.includes('The material is source code or a diff of source code.'));
      } finally { await cleanup(); }
    });
  }

  it('--stage plan with two -plan.md files exits 2 before any seat and creates no run directory', async () => {
    const { iso, repo, cleanup } = await setup();
    try {
      await fs.writeFile(path.join(repo.root, 'p1-plan.md'), '# phase 1\n');
      await fs.writeFile(path.join(repo.root, 'p2-plan.md'), '# phase 2\n');
      const r = spawnSync(process.execPath, [CLI, 'run', '--route', 'spawn', '--backend', 'custom', '--stage', 'plan'], { cwd: repo.root, env: iso.env, encoding: 'utf8' });
      assert.equal(r.status, 2, r.stderr);
      assert.match(r.stderr, /The plan stage reviews one phase plan per table\. The material holds 2 plan files: p1-plan\.md, p2-plan\.md\./);
      assert.deepEqual(allRunDirs(iso.home), []);
      const code = spawnSync(process.execPath, [CLI, 'run', '--route', 'spawn', '--backend', 'custom', '--stage', 'code', '--until', 'find'], { cwd: repo.root, env: iso.env, encoding: 'utf8' });
      assert.equal(code.status, 0, code.stderr);
      const [dir] = allRunDirs(iso.home);
      assert.equal(typeof JSON.parse(readFileSync(path.join(dir, 'request.json'), 'utf8')).startedAt, 'number');
    } finally { await cleanup(); }
  });

  it('review.maxMinutes past the cap writes stopped: time cap to result.json and run_end, and exits 1', async () => {
    const { iso, repo, cleanup } = await setup();
    try {
      const cfgPath = path.join(iso.home, '.adversarial-review', 'config.json');
      const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
      await fs.writeFile(cfgPath, JSON.stringify({ ...cfg, review: { maxMinutes: 0.00001 } }));
      const r = spawnSync(process.execPath, [CLI, 'run', '--route', 'spawn', '--backend', 'custom'], { cwd: repo.root, env: iso.env, encoding: 'utf8' });
      assert.equal(r.status, 1, r.stderr);
      assert.match(r.stdout, /Stopped: time cap \([\d.]+ of 0\.00001 minutes\) before (FIND|TABLE|LAST CALL)\. Narrow the material, or raise review\.maxMinutes\./);
      const [dir] = allRunDirs(iso.home);
      const result = JSON.parse(readFileSync(path.join(dir, 'result.json'), 'utf8'));
      assert.equal(result.stopped, 'time cap');
      assert.equal(result.gateVerdict, 'BLOCK');
      assert.equal(result.ruling, null);
      assert.ok(Array.isArray(result.candidates));
      const events = readFileSync(path.join(dir, 'events.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
      assert.equal(events.filter((e) => e.event === 'run_end').at(-1).stopped, 'time cap');
    } finally { await cleanup(); }
  });

  it('a finished run writes judgeOrder with the --seed value to result.json', async () => {
    const { iso, repo, cleanup } = await setup();
    try {
      const r = spawnSync(process.execPath, [CLI, 'run', '--route', 'spawn', '--backend', 'custom', '--seed', 's1'], { cwd: repo.root, env: iso.env, encoding: 'utf8' });
      const [dir] = allRunDirs(iso.home);
      const result = JSON.parse(readFileSync(path.join(dir, 'result.json'), 'utf8'));
      assert.ok(result.ruling, r.stderr);
      assert.equal(result.judgeOrder.seed, 's1');
      assert.deepEqual([...result.judgeOrder.ids].sort(), result.raw.findings.map((f) => f.id).sort());
    } finally { await cleanup(); }
  });

  it('a pause at --until find does not count toward the cap: resume restarts the clock from the used time', async () => {
    const { iso, repo, cleanup } = await setup();
    try {
      const r = spawnSync(process.execPath, [CLI, 'run', '--route', 'spawn', '--backend', 'custom', '--until', 'find'], { cwd: repo.root, env: iso.env, encoding: 'utf8' });
      assert.equal(r.status, 0, r.stderr);
      const [dir] = allRunDirs(iso.home);
      const reqPath = path.join(dir, 'request.json');
      const paused = JSON.parse(readFileSync(reqPath, 'utf8'));
      assert.equal(typeof paused.pausedElapsedMs, 'number');
      // Pretend the run started 3 hours ago and used 1 second before the pause.
      await fs.writeFile(reqPath, JSON.stringify({ ...paused, startedAt: Date.now() - 3 * 3600000, pausedElapsedMs: 1000 }, null, 2));
      const before = Date.now();
      const res = spawnSync(process.execPath, [CLI, 'run', '--resume', dir], { cwd: repo.root, env: iso.env, encoding: 'utf8' });
      const result = JSON.parse(readFileSync(path.join(dir, 'result.json'), 'utf8'));
      assert.equal(result.stopped, undefined, res.stdout + res.stderr);
      const req = JSON.parse(readFileSync(reqPath, 'utf8'));
      assert.equal(req.pausedElapsedMs, undefined);
      assert.ok(req.startedAt >= before - 1000 - 50, 'the clock restarts from the used time');
    } finally { await cleanup(); }
  });
});
