# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.2.0] - 2026-12-17

### Added
- `run --seed <value>` sets the seed of the judge order. Without it, the seed is a hash of the sorted finding ids, so a resumed run gives the same order.
- `review.maxMinutes` in the user config (default 90, `0` turns it off). See `references/configuration.md`.
- `sift.provider` in the user config: `auto` (default), `opencode-go`, or `legacy`. The OpenCode Go route uses the endpoint `https://opencode.ai/inference/go/v1/systemone`, the model `jev-1.14`, and the key in `JEV_OPENCODE_KEY`. The OpenRouter and TypeSafe routes stay.
- `doctor` prints `Sift key: found (<provider>, <endpoint>)` or `Sift key: not found`. The endpoint is the origin and the path of the URL only.
- Rule 9 in `references/table-rules.md`: a seat that cannot decide asks the advisor once, or marks the item `PLAUSIBLE` when it has no advisor.
- Rule 10 in `references/table-rules.md`: use a code index before grep when one exists.
- Every seat has a section "When you cannot decide". The breaker, edge, and skeptic seats have a section "Method traps". The attacker seat has a list of root causes and a "Which layer answered" bullet.
- `references/review-discipline.md`, `references/spec-hardening.md`, `references/after-the-ruling.md`, and `references/security-root-causes.md`. The last file is adapted from Claude-BugHunter (CC BY 4.0).
- `SKILL.md` has a section "Review Discipline" that links these files.

### Changed
- CAUTION: A run with `--stage plan` exits with code 2 when the material holds two or more files named `*-plan.md`. A file that the diff deletes does not count. This holds for `run` and `preflight`. The exit happens before any seat starts. No flag turns it off. Review one phase plan per table with `--target <file>`.
- CAUTION: A run stops at `review.maxMinutes` (default 90 minutes) before the next stage. The verdict is `BLOCK`, the exit code is 1, and `result.json` holds `stopped: "time cap"`, `nextStage`, and the unjudged `candidates`. A pause at `--until find` does not count. Set `review.maxMinutes: 0` to turn the cap off.
- The RULING stage reads the findings in a seeded shuffle. The prompt says that the list is shuffled and that its order carries no rank. `judgeOrder` in `result.json` holds the seed and the ids. Finding ids, events, and the closing list keep the seat order.
- The VERIFY rules tell seats to quote the changed text for a new defect and to put anything outside the change on a "next time" list.
- A plain `run` with `sift.provider: auto` uses the OpenCode Go route when `JEV_OPENCODE_KEY` is set. A non-default `sift.url` or `sift.model` keeps the legacy route.

## [3.1.2] - 2026-10-06

### Fixed
- `verify` on a one-file run (`--target <file>`) used the git diff of the repository. A spec in an
  ignored directory, for example `temp/`, was not in that diff. The seats then verified the closing
  items against unrelated code changes, and the verdict could be PASS. `verify` now compares the
  file with the text that the seats read (`material.txt`). `--base` on such a run exits 2.

## [3.1.1] - 2026-10-05

### Fixed
- On macOS, the lane count was 1 on a machine with free memory in inactive pages, so the FIND
  seats ran one after the other. `os.freemem()` on macOS counts only free pages. The engine now
  reads the free, inactive, and speculative pages from `vm_stat`. If `vm_stat` fails, the engine
  uses `os.freemem()`.
- On Linux, the lane count ignored a cgroup v2 memory limit, for example a container or a systemd
  `MemoryMax`. `os.freemem()` shows the memory of the host, so a small container on a large host
  started too many lanes. The engine now uses the smaller of `os.freemem()` and the free memory
  under the lowest cgroup limit.

### Added
- `doctor` shows the lane cap and its parts: `ramCap`, `cpuCap`, `maxParallel`, and the free memory.

## [3.1.0] - 2026-10-05

### Changed
- CAUTION: `routeAsk: true` adds a `route` decision to `preflight` only. A plain `run` with no
  `--route` flag asks no route question. It takes the recommended route, as in 3.0.2.
- CAUTION: A swarm model counts as a model that can train on the material. A plain `run` whose
  route sends the material to one stops with exit code 2, unless the user config sets
  `swarm.acknowledgeTraining: true`. With `preflight`, the user answers the `privacy` decision.
- CAUTION: Schema version 2. A 3.0.2 run paused with `--until find` cannot resume under 3.1.
- CAUTION: The command file moved from `bin/adversarial-review.js` to `cli/adversarial-review.js`,
  because claude.ai refuses a plugin with a top-level `bin/` directory. The command names do not
  change. A script that calls the file by its path must use the new path.
- CAUTION: The swarm sandbox copies the files that `git ls-files` lists and the files that the
  diff headers name. It does not walk the directory. If `git ls-files` fails, for example outside
  a git repository, the swarm route stops with exit code 2.
- A hard timeout moves a seat call to the next model of the seat. One model gets one retry only.
- Patch review keeps a state for each closing item. A settled item is not sent again. A plan change that touches a settled item sends it back. A judge demand blocks only with a seat objection on the same item in the same round. Patch review stops after `patchReview.maxRounds` rounds (default 3).
- The patch plan has one `## C<n>` section per closing item and an optional `## Cross-cutting` section. A plan with another shape stops with exit code 2.
- `verify` sends only the findings behind the closing items. A second `verify` run sends only the items that are not met, with the changes since the last `verify` run. A final pass reads the final diff for every item.
- The sift sends one Jev request for each finding, with only the cited lines of the reviewed material. A file outside the reviewed material is never sent.
- Round records of `patch-review` and `verify` carry the engine version 3.1.0. A record from 3.0.2 does not count as a 3.1 round.

### Removed
- `sift.lowConfidence`. The reading order now comes from the `happens` and `survives` decisions.

### Upgrade note
- A run with patch-review records from 3.0.2 cannot continue patch review. Start a new run.

### Added
- Swarm lanes on opencode 2. Each lane runs with `--standalone` in a sandbox copy of the
  repository, with its own configuration directory. A lane cannot edit a file, run a shell
  command, use the web, start a subagent, or read outside its sandbox. A canary run tests the
  profile before FIND.
- The engine records a baseline of the tracked files. If a tracked file changes during the run,
  the run stops with exit code 3.
- Free models come from price data, not from the model name. The swarm uses the free opencode
  zen models by default. Another model runs only when the user names it.
- The lane count follows free memory, logical cores, and the rate limit of each provider.
- Each seat gets a context pack of excerpts. Secret files, for example `.env` and credential
  files, stay out of the pack, the sandbox, and the sift.
- Seat prompts differ by stage (code, spec, plan, debug), by pass (first pass, re-review), and by
  model capability (strong, weak).
- Patch seats and the patch judge propose a cut before an addition.
- Exit cleanup. Every exit path of `run`, `patch-review`, and `verify` stops the lane process
  trees, removes the lane configuration, and records the sweep in `events.jsonl` and in
  `result.json` (`cleanup`). On Windows, the sweep also stops the children of a lane that exited.
- Claude seats stream their output and keep `--strict-mcp-config`.
- CI runs `claude plugin validate --strict`. The plugin manifest has a display name, a license,
  a homepage, and a repository.
- On Linux and macOS, the opencode lookup also tries `~/.opencode/bin/opencode`.
- Live seat events in `events.jsonl`: `stage_start`, `call_start` with model and attempt,
  `seat_output`, `seat_stalled`, `seat_failover`, `seat_done` per FIND seat with its findings,
  `stage_end`, and `run_end`.
- `watch <run-dir> [--since n] [--timeout sec] [--json]` stops at the next important event.
- `preflight` writes a decision bundle with a hash. `preflight --answer-bundle` records the
  answers. `run --from-preflight` runs the answered plan with no further question.
- Idle failover: `timeouts.idle.find` and `timeouts.idle.other` stop a silent streaming call
  and move it to the next model of the seat.
- `status` shows the model, the attempt, and the idle time of each call, and a hung owner.
- `preflight` and `run` measure the material. Above 4000 changed lines or 30 files, they write a warning. The warning gives the line count of each top-level directory and advises one table per subsystem. The bundle keeps it in `warnings`. The warning does not stop the run.
- `patch-review` and `verify` records carry `converging`. It is false when a round has as many blocking items as the round before, or more. The command then prints a `Not converging` line that tells the host to stop and cut scope.

### Fixed
- `run --resume` never takes over a lock whose pid is alive, also when the lock is old.
  `run --resume --detach` returns 0 only after the new owner holds the lock.
- `run --detach --until find` now stops at FIND: the run stores `until` in `request.json`.
- A line inside a diff hunk could name a file outside the repository, and the sandbox copied it.
  Paths now come from the diff headers only, and each path must stay inside the repository.
- A command that found the run lock busy removed the lane configuration and the result of the
  run that held the lock.
- A seat retry could start a new lane after the exit sweep began.
- A finding id such as `breaker-2` was read as item 2. An id with letters now names an item only
  as `C<n>`, `Item <n>`, or `#<n>`.
- A `verify` re-review did not accept an answer that used the item id.
- The re-review judge did not see the regression list.

## [3.0.2] - 2026-09-24

### Fixed
- `adversarial-review --version` and `result.json` reported `3.0.0` in 3.0.1. The engine
  version, the Claude Code plugin version, and the package version are now one value.
- The README warning said not to run the `adversarial-review` command. It now says to type the
  full package name `adversarial-review-gate` with `npx`.
- CONTRIBUTING named `npm run doctor`, which did not exist. The script is now defined.
- The Claude Code plugin and the marketplace now use the package description.

### Added
- A consistency test binds the version, the description, the npm scripts named in the docs,
  both registry names, and the repository links across every file.

## [3.0.1] - 2026-09-24

### Fixed
- The README told users to run npx with the bare name `adversarial-review`. That npm name
  belongs to a different package. The docs now use the real package, `adversarial-review-gate`, and a
  test stops the bare name from coming back.
- The README has an npm install section and badges.

### Added
- The package is also published to GitHub Packages as `@louisphamdev/adversarial-review-gate`.

## [3.0.0] - 2026-09-23

CAUTION: The Stop hook and the SessionStart hook are removed in version 3.0.0.
Run `adversarial-review uninstall --v2-hooks` to remove hooks from project settings files.
Run `adversarial-review uninstall --v2-hooks --global` to remove hooks from user settings files.

### Added

- Multi-agent adversarial review roundtable architecture.
- Specialist review seats with independent lenses.
- Seven review stages: FIND, TABLE, DISPUTE, LAST CALL, RULING, PATCH REVIEW, and VERIFY.
- Clean-context judge that delivers the final gate ruling.
- Sift gateway support to identify important claims before the ruling.
- Two execution routes: spawn on the local host CLI and swarm across headless coding agents.
- Automatic route recommendation based on quota and change size.
- Multi-host installer supporting Claude Code, OpenCode, Codex, and Gemini CLI.
- New CLI commands: `run`, `recommend`, `install`, `uninstall`, `doctor`, `models`, and `quota`.

### Changed

- Replaced v2 background stop hooks with explicit skill and CLI workflows.
- Material under review is now strictly treated as untrusted data.
- Reviewer seats run with read-only permissions and cannot run shell commands.

### Removed

- Removed v2 Stop and SessionStart background hooks.
- Removed legacy python scripts and v2 orchestrators.

## [2.4.0] - 2026-06-21

### Changed
- **Coding-agent working directories are excluded from review scope.** Changes
  inside an agent's own config / session / cache / memory directories are agent
  housekeeping, not a reviewable project change, so they no longer count as edit
  evidence, appear in `changedFiles`, or trigger a review suggestion. Excluded
  dirs (at any depth, tracked or untracked): `.claude`, `.opencode`, `.codex`,
  `.cursor`, `.serena`, `.windsurf`, `.gemini`, `.continue`, `.cline`, `.roo`,
  `.kilocode`, `.augment`, `.github-copilot`, and `.aider*` (versioned caches).
  This complements the existing dependency/cache skips (`node_modules`, `.venv`,
  `.cache`, …). Add more via the trusted `runtime.extraSkipDirs`. A real project
  change alongside agent-dir churn is still reviewed — only the agent paths are
  dropped from the suggestion.

## [2.3.0] - 2026-06-21

### Changed
- **The native self-review gate is now ADVISORY in every mode.** Instead of
  hard-blocking until a change passes review, the Stop gate emits a review
  *suggestion*: it lists every reviewable changed file with its reason (code /
  sensitive) and the suggested level, then lets the coding agent decide whether
  to run the bundled self-review orchestrator or skip. This applies in `soft`,
  `enforced`, and `strict-ci` alike. (External reviewers, when explicitly
  configured per host, keep enforcing their verdict — opting into one is opting
  into its gate.)
- **Operational coverage limitations no longer hard-block.** An unbuildable /
  corrupted-repo diff, a git-output truncation (>64 MiB), and per-file or
  unmappable diff truncation are surfaced as advisory warnings in all modes
  rather than blocking in `enforced`/`strict-ci`.

### Added
- **Agent-discretion skip marker.** The coding agent may decline review for a
  change it judges trivial by ending its reply with a line
  `[adversarial-review:skip] <brief reason>`. The gate honors it only when it
  appears in an assistant turn AFTER the most recent edit (freshness), so a stale
  skip never carries over and the gate can never read its own echoed instruction
  as a skip.

### Security
- **Detected secrets remain a hard block in every mode**, including the native
  self-review path (newly secret-scanned) and a docs-only change that touches a
  sensitive path. A secret cannot be bypassed by the agent skip marker.

## [2.2.9] - 2026-06-19

### Fixed
- **Ignored working-tree artifacts no longer make the gate unusable.** Git
  repositories now honor `.gitignore` for untracked files by default, preventing
  caches, build output, virtual environments, logs, and scratch files from
  permanently overflowing the synthesized diff and fail-closed blocking every
  Stop. Tracked files remain covered even when their paths match an ignore rule,
  and all non-ignored untracked files remain covered.

### Added
- **Trusted `runtime.respectGitignore` control.** The default is `true`; users
  performing exhaustive audits of untrusted repositories can set it to `false`
  in `~/.adversarial-review/config.json` to restore the previous
  review-everything-present posture. The runtime block is user/global-only, so a
  cloned project cannot enable ignored-file exclusion. The gate reports how many
  ignored untracked files were skipped.

## [2.2.8] - 2026-06-16

Stops the gate from blocking on files that are not part of the workspace — a usability
complaint after a day of real use ("it catches temp files outside the repo").

### Fixed
- **An edit to a file OUTSIDE the workspace blocked every Stop.** Edit-evidence detection
  (`scanKeys`) counted EVERY file the agent touched via Edit/Write — including a temp
  scratch script written to `/tmp` or a sibling directory. That out-of-scope edit made the
  gate see "edit evidence" while the workspace-scoped diff was empty, so in enforced mode
  it fail-closed BLOCKED ("edit evidence but no reviewable diff"). `scanKeys` is now
  cwd-scoped: only an edit whose target is WITHIN the workspace counts. An edit outside
  cwd is correctly ignored — the gate reviews the workspace, not arbitrary system files.

### Added
- **`runtime.extraSkipDirs` (trusted config):** a user/global config can now list extra
  workspace directory names to exclude from review (in addition to the built-in
  `node_modules`/`.venv`/`.spec-workflow`/… set) — useful for a tool's scratch dir or an
  IDE dir that a NON-git workspace cannot otherwise ignore. It lives in the `runtime`
  block, which load-config pins entirely to the trusted baseline, so a cloned/untrusted
  PROJECT config can NEVER add a skip dir to hide code from review (a fail-open); only the
  user/global config can set it. Each entry is validated to a single safe path segment,
  and the set is recorded in the baseline so the SessionStart snapshot and the Stop diff
  always use the same exclusions.

## [2.2.7] - 2026-06-15

Makes CI actually green for the first time (a latent test bug only surfaced once the
`npm ci` install step was fixed in 2.2.3), and fixes a second non-git "block every turn"
trigger.

### Fixed
- **CI test step failed on Node 20/22 — a hook test left a pending promise.** The stdin /
  transcript read timeouts in the Stop hook were `unref()`'d, relying on the stdin pipe
  to keep the event loop alive until the timeout fires. A test's mock stdin (and a
  non-pipe real stdin) does NOT keep the loop alive, so on Node 20/22 the unref'd timer
  was skipped when the loop drained and the read promise hung forever — which Node's test
  runner reports as a failure and which would be a fail-OPEN under the real host. The
  timeouts are no longer unref'd (they are still cleared on the fast path, so a normal
  read is never delayed). Verified green on Node 20, 22, and 26, Linux + Windows.
- **`.spec-workflow` scaffolding caused the gate to block every Stop on a non-git
  workspace.** The MCP `spec-workflow` server writes template/spec files into the
  workspace at SessionStart — after the gate's baseline snapshot — so on a non-git
  workspace they read as permanently "added" in every diff and the gate blocked every
  turn (even no-op turns). `.spec-workflow` is now in the built-in skip list (alongside
  `node_modules`, `.venv`, etc.), so this tool-generated scaffolding is excluded from
  review on both the filesystem and git-untracked paths.
- **FIFO/device transcript path hung the Stop hook on POSIX.** Reading a `transcript_path`
  that is a FIFO/device opened a stream whose `open()` BLOCKS forever in libuv's thread
  pool (a FIFO open waits for a writer) and could not be cancelled by the abort timeout —
  the read promise resolved on the timeout but the leaked thread kept the hook process
  alive so it never exited (the host then killed it: a fail-OPEN). The transcript reader
  now `stat()`s the path first (stat never blocks) and treats any non-regular file as
  empty, skipping the dangerous open entirely.

### CI / tests
- **The test suite had never run in CI** (every run failed at `npm ci` before 2.2.3), so
  it had accumulated latent platform/environment failures that only surfaced once the
  install + hook-hang issues were fixed. Cleaned up so the suite is green on the full CI
  matrix (Linux + Windows, Node 20/22): a `resolveHomeDir` test used a Windows-only
  absolute path (not absolute on POSIX); a custom-reviewer stub read the wrong `argv`
  indices; an install test required the `codex` CLI to be present (now uses a
  no-binary reviewer); and a wall-clock, background-process-timing test is skipped under
  CI (its soft-mode behavior is also covered deterministically elsewhere). Verified
  green on Node 20/22 (Linux, via Docker) and Node 20/22/26 (Windows).

## [2.2.6] - 2026-06-15

Fixes a hard `RangeError` that made the gate unusable on workspaces containing a large
virtualenv whose name was not exactly `.venv`.

### Fixed
- **`buildReviewDiff` threw `RangeError: Invalid string length` → gate failed closed
  every turn.** `SKIP_DIRS` only matched the literal `.venv`, so a virtualenv with a
  variant name (`.venv-mcp`, `venv311`, `virtualenv`, …) was not skipped: every file in
  it (a torch install is >1 GB) was synthesized into the diff, and the final
  `chunks.join("\n")` exceeded V8's ~512 MiB max string length. The throw made
  `evaluateGate` see `diff === null` and block every turn with a misleading "repository
  may be corrupted". The skip list now matches common virtualenv name **variants** (in
  both the filesystem walk and the git-untracked filter), kept precise so a real source
  directory is never skipped (`venvironment`, `env`, `myvenv` are NOT matched).

### Robustness
- **Total-diff byte budget (defense-in-depth).** Any pathological large untracked/added
  tree (not just a virtualenv) now degrades to the coverage-limitation sentinel — the
  gate fails closed with a clear "diff too large, review manually" message — instead of
  crashing on an over-long string. The synthesized diff can no longer overflow V8's
  string limit.
- **`isUnderSkipDir` now matches only PARENT path segments**, so a real source file
  literally named like a skip directory (e.g. `venv.py`, `node_modules`) is still
  reviewed rather than silently skipped (a basename match was a latent fail-open).

### Hardened in review (GPT-5.5-xhigh, dogfooded via opencode)
An adversarial review of this fix surfaced four more issues, all fixed + tested before
release:
- **Virtualenv match made precise** — the first regex was too broad and would have
  SKIPPED real source directories like `venv-api`, `venv_src`, `virtualenv.config` (a
  fail-open). It now matches dotted `.venv*` broadly but a non-dotted name only when
  unambiguous (`venv`, `venv311`, `virtualenv`).
- **Newline-in-filename fail-open closed** — git output is now parsed NUL-delimited
  (`ls-files -z`, `diff --name-status -z`); previously a file named `src/evil\n.js` was
  split into fake paths and its real content hidden from the reviewer.
- **Huge single file no longer OOMs the gate** — synthesized diffs now read at most the
  per-file cap (+1) instead of loading the whole file, so one 900 MB untracked text file
  can't crash the gate before the cap applies.
- **Byte budget covers the base git diff too** — if the committed/working/staged diffs
  alone exceed the cap (with no untracked files), the coverage sentinel still fires.

## [2.2.5] - 2026-06-15

`doctor` now recognizes a gate armed via the Claude Code **plugin** — closing a
false-negative health verdict.

### Fixed
- **`doctor` falsely reported "not enforced" for a plugin-armed gate.** Its hook-
  registration check only read `.claude/settings.json`, but Claude Code loads a
  plugin's hooks from the installed plugin manifest at runtime and never writes them
  into settings.json. So a gate armed purely by the plugin made `doctor` warn "hooks
  NOT registered" and exit non-zero (a CI step would fail on a gate that IS enforcing).
  `doctor` now also reads Claude Code's on-disk plugin state — `installed_plugins.json`
  (install records + paths), `enabledPlugins` across settings scopes, and the installed
  manifest's hooks — and counts the gate as enforced when the plugin is **installed AND
  enabled AND its manifest provides valid canonical SessionStart + Stop hooks**.

### Security / accuracy
- The plugin path counts as enforced ONLY when all three conditions hold, so an
  installed-but-**disabled** plugin, or one whose installed manifest hooks are
  stale/broken (e.g. the pre-2.2.4 flat-string schema), is still reported as NOT
  enforcing — no false "enforced" confidence. `doctor`'s warning now names the precise
  cause (disabled vs. stale manifest vs. not installed) and the exact remediation.
- An adversarial review (GPT-5.5-xhigh, dogfooded via opencode) of this change closed
  two FALSE-POSITIVE vectors before release: (1) the canonical hook matcher now
  requires `type:"command"`, so a leaf carrying our command string under a non-command
  type (which Claude Code never executes) is no longer counted as registered; (2) the
  plugin detector now verifies the installed manifest's `name` matches our plugin, so a
  stale/impersonating install record keyed as ours cannot fake an enforced gate.

## [2.2.4] - 2026-06-15

A fix to the **Claude Code plugin manifest** itself — the channel that had silently
kept the gate from arming on a fresh marketplace install.

### Fixed
- **Plugin manifest `hooks` had an INVALID schema → plugin failed to load → gate
  silently OFF.** `.claude-plugin/plugin.json` declared its hooks as a FLAT STRING
  (`"SessionStart": "node …"`) instead of the nested
  `[{ "hooks": [{ "type": "command", "command": "…" }] }]` array Claude Code
  requires. A `marketplace add`/`update` re-clone would fail validation and load no
  hooks, so the Stop gate never fired — the worst failure mode for a security gate
  (silently disabled). The manifest now uses the correct nested schema (matching the
  installer's own output), with the Stop hook's 300s timeout preserved so a real
  review is not killed mid-flight.
- **Plugin manifest version drift:** `plugin.json` was pinned at `2.1.0` while the
  package had moved several patches ahead. It now tracks the package version, and a
  new meta-test (`test/meta/plugin-manifest.test.js`, run in CI and `prepublishOnly`)
  fails the pipeline on any future version drift OR a regression back to the invalid
  flat-string hooks schema — so a broken manifest can never ship again.

## [2.2.3] - 2026-06-14

A sixth review round driven by **GPT-5.5 (xhigh reasoning)**, one monitor subagent
per outsourced reviewer shell. It surfaced gaps the previous five rounds missed —
two Windows command-search RCE vectors, an unguarded `HOME`/`USERPROFILE`, and a
handful of filesystem-baseline / quoting fail-opens — plus the reason **CI had been
red on every recent commit**. All confirmed findings reproduced, fixed fail-closed,
and regression-tested. 713 tests, 705 pass, 8 platform-skips.

### CI
- **Every recent CI run was failing before the test step:** the workflow runs
  `npm ci`, which REQUIRES a `package-lock.json`, but none was committed (`npm ci`
  errors out without a lockfile). A minimal lockfile (the package has zero runtime
  deps) is now checked in, so `npm ci` — and therefore the whole pipeline — runs.

### Security
- **Windows reviewer RCE via bare `cmd.exe` / `taskkill` (two vectors):** spawning a
  batch (`.cmd`/`.bat`) reviewer wrapper used a bare `cmd.exe`, and the watchdog's
  force-kill used a bare `taskkill` — both resolved by `CreateProcess` from the
  UNTRUSTED repo's working directory first, so a repo-local `cmd.exe`/`taskkill.exe`
  could execute and break the read-only reviewer isolation. Both now anchor to an
  absolute `%SystemRoot%\System32\…` path.
- **`HOME`/`USERPROFILE` could relocate the trusted user base into the repo:** the
  round-6 fix guarded only the dedicated `ADVERSARIAL_REVIEW_HOME` override against
  pointing inside `cwd`. A repo-controlled wrapper setting `HOME=$PWD` /
  `USERPROFILE=%CD%` could still move the trusted config/policy/pass-cache into the
  project-writable tree. The same inside-`cwd` guard now applies to `HOME`/
  `USERPROFILE`, with an env-independent `os.userInfo()` fallback for the
  (poisoned-`os.homedir()`) edge.
- **Filesystem-baseline fail-opens (non-git workspaces):** an unreadable directory
  was silently skipped (a change inside it vanished), an unreadable same-size file
  read as "no change", and an unrecognized/corrupted baseline shape returned a
  vacuous empty diff. All three now fail closed (coverage-limitation sentinel /
  thrown detection failure → block in enforced).
- **Hook/wrapper command broke open on `'` or glob chars:** a bin path containing a
  single quote (unterminated POSIX quote → the Stop hook fails to emit a block) or a
  glob char (`* ? [ ]`, expands to the wrong/no executable) was emitted unquoted.
  These are now double-quoted (inert inside double quotes); `$`/backtick stay
  hard-rejected.
- **`check` reviewed nothing on a non-git workspace:** it snapshotted the current
  tree as its own baseline, so already-present (possibly malicious) code passed as
  clean. `check` now reviews a non-git workspace against an empty baseline.
- **Project could null out a user-pinned reviewer entry** to drop its
  models/required-dimensions/timeout back to weaker defaults; a corrupted (null/
  scalar/array) reviewer entry is now restored from the trusted baseline.
- **AWS STS temporary keys (`ASIA…`) added to the secret scanner** (only the
  long-lived `AKIA…` prefix was matched before).
- **Session-state temp file uses a random UUID** instead of `pid`+`Date.now()`, so
  two writes in the same process+millisecond can no longer collide.

## [2.2.2] - 2026-06-14

A fifth review round using yet another model family (Google **Gemini 3.5**,
plus GPT-5.5 / DeepSeek / GLM / Kimi), each driven by its own monitor subagent.
It found parser bypasses and gaps in the round-5 fixes themselves. All confirmed
findings reproduced, fixed fail-closed, and regression-tested. 690 tests, 682
pass, 8 platform-skips.

### Security
- **Verdict parser — two forged-PASS bypasses closed:** a present `findings`
  field that is NOT an array (e.g. an object hiding a Critical) is now rejected
  instead of silently coerced to `[]`; the markdown code-fence detector now tracks
  the fence delimiter char + length (CommonMark), so a longer outer fence with a
  shorter inner fence can no longer expose a quoted forged verdict block.
- **Hook/wrapper command-substitution rejected:** a bin path containing `$` or a
  backtick (which expand even inside double quotes on POSIX) is now refused at
  install time in BOTH the Claude Code hook and the wrapper instructions, instead
  of emitting a command that could execute injected shell code or fail open.
- **Corrupted-repo fail-open closed:** a `git diff` that exits non-zero (e.g. a
  corrupted `.git/index`) is now treated as a detection failure — `buildReviewDiff`
  throws and the gate blocks in enforced/strict — rather than returning an empty
  diff that read as a clean, change-free workspace.
- **Reviewer process-group kill (POSIX):** reviewers are spawned in their own
  process group and the whole group is signalled on timeout, so a reviewer that
  forks a descendant can no longer leave orphaned processes after the watchdog
  fires (Windows already tree-killed via `taskkill /T`).
- **Truncation detection fail-closed:** a per-file truncation marker whose diff
  header cannot be parsed (e.g. a filename containing a newline) now blocks in
  enforced instead of being silently skipped.
- **Config trust floor:** an absolute `ADVERSARIAL_REVIEW_HOME` /
  `ADVERSARIAL_REVIEW_STATE_DIR` that resolves INSIDE the workspace is now ignored
  (a repo-controlled env must not relocate the trusted user base or pre-seed the
  pass cache).
- **Install no longer reads the legacy config from the untrusted cwd during a
  `--user`/`--global` install** (it reads from the scope base / home), closing a
  legacy-config laundering vector into the trusted machine-wide config.

## [2.2.1] - 2026-06-14

A fourth independent review round — driven by deliberately DIFFERENT model
families (DeepSeek / GLM / Kimi / GPT), each monitored by its own subagent — found
issues the earlier (Qwen-dominant) rounds missed, including a **fail-open on the
default install**. All confirmed findings were reproduced, fixed fail-closed, and
regression-tested. 673 tests, 667 pass, 6 platform-skips.

### Security
- **Default install no longer fails open (critical):** the Stop-hook/wrapper bin
  command for the common `npx adversarial-review-gate` invocation was quoted as a
  single token (`"npx adversarial-review-gate"`), so the shell could not find it,
  the hook errored, and — emitting no block — the change was ALLOWED. Composite
  invocations are now tokenized and quoted per-token (the launcher stays bare).
- **Install no longer launders untrusted config:** the installer derives the
  written policy-floor mode from trusted inputs only (default `enforced` / an
  existing user floor / a new `--mode` flag), never the untrusted project config,
  and whitelist-sanitizes the written config (stripping `command`/`args`/`type`/
  `trusted`/`skipPatterns`/unknown keys).
- **Fail-open on detection failure closed:** when gate evaluation OR diff/baseline
  detection fails (e.g. a corrupted `.git` that yields an empty diff without
  throwing), the gate now BLOCKS in enforced/strict instead of allowing
  `fail_open_no_evidence`; `check.js` treats a baseline-capture failure as a block;
  `run` blocks an unobservable (persistently-unbuildable) workspace; `--host=` with
  an empty value is rejected (it had silently downgraded to un-reviewed self-review).
- **Verdict parser:** a finding whose `severity` is non-string / unrecognized is now
  treated as BLOCKING (was silently ignored, letting a smuggled Critical pass).
- **Gate:** a whole-`git-diff`-output truncation (>64 MiB) now blocks in enforced
  (the per-file cap marker missed it); the pass cache stores the validated verdict
  and re-validates on every hit (a pre-written bare-`true` cache entry no longer
  forges a pass).
- **Config trust floor:** a truthy non-boolean `trusted` (`1`/`"true"`) is coerced
  to false; a project cannot change a reviewer's adapter `type` or inject
  `command`/`args`; `version` and `runtime` are pinned; a project config whose real
  path escapes the workspace (a committed symlink) is ignored.
- **Filesystem snapshot:** Windows junctions / escaping directories are no longer
  walked (workspace-escape guard); entries are sorted for a deterministic diffHash.
- **Reviewer timers:** `sanePositiveSec` is clamped so a huge configured timeout
  cannot overflow `setTimeout` to 1 ms (a self-DoS); custom-reviewer temp files are
  owner-only; atomic writes use an unguessable name + `O_EXCL`.

### Added
- `install --mode <soft|enforced|strict-ci>`: explicitly set the written policy
  floor (tighten-only; never below `enforced`).
- Documented the **monitor-subagent-per-reviewer-shell** outsourcing strategy in
  the self-review orchestrator prompt (the agent-host equivalent of the Node
  adapter's watchdog + model-fallback chain).

## [2.2.0] - 2026-06-13

Reviewer resilience plus a deep security-hardening pass driven by an independent,
multi-model adversarial audit of the whole codebase.

### Added
- **Reviewer model fallback chain** (`reviewers.<id>.models`): an optional,
  model-agnostic ordered list. On a transient / rate-limit failure the gate
  retries the next model; a real verdict or a security stop ends the chain. It is
  honored from the **user** config only (a project cannot pin a weak model). The
  plugin ships **no** vendor defaults — unset means a single default invocation.
- **Inactivity-watchdog reviewer timeout**: `reviewers.<id>.timeoutSec` is now an
  *inactivity* window — the reviewer is force-killed only after that long with
  **no output** (the timer resets on every chunk), so a slow-but-streaming
  reviewer is never killed mid-review. A new `reviewers.<id>.maxTimeoutSec` is the
  absolute hard-cap backstop so the gate can never hang. stderr is drained for
  every reviewer (no >64 KB pipe deadlock).

### Security
Hardened against an untrusted (cloned-repo) project config and other adversarial
inputs (each finding was reproduced, fixed, and covered by a regression test):

- **Fail-open on malformed project config fixed (critical):** a `{"policy":null}`
  or `{"privacy":"x"}` scalar no longer crashes config loading (which previously
  produced no block, so the gate failed OPEN). Malformed sub-objects are coerced
  back to safe defaults.
- **Project config is now tighten-only for security:** `mode`, the
  `onReviewerError`/`onInternalError`/`onBlockCap` actions, `allowSkip`,
  `allowAdvisoryHosts`, `reviewScope`, and `privacy.*` are clamped to the trusted
  user/default baseline. A project can tighten `enforced → strict-ci` but never
  loosen `enforced → soft` or `block → allow`. A non-canonical `mode`
  (`"Enforced"`, garbage) falls closed to `enforced`.
- **Host → reviewer mapping is pinned** to the trusted baseline; a project can no
  longer redirect or downgrade which reviewer runs.
- **Reviewer `models` / `requiredDimensions` / `timeoutSec` are user-config-only;**
  a project cannot shrink the review dimensions or set a 0-second timeout.
- **Classifier fails closed:** zero-width / format-unicode filenames, unknown
  non-empty extensions, and dot-prefixed runtime files (`.npmrc`, `.bashrc`, …)
  are now treated as REVIEWABLE instead of slipping through unreviewed.
- **Coverage bypass fixed:** a reviewer citation no longer "covers" a distinct
  unexamined file via speculative `a/`/`b/` prefix stripping or `:line`
  over-stripping; junk coverage above the per-file cap is rejected.
- **Verdict parser hardened:** duplicate JSON keys, prototype-named dimensions,
  and whitespace/case/unicode-lookalike severities can no longer downgrade a
  Critical finding past the forced-fail net.
- **Secret scanner** now catches ED25519 / ENCRYPTED / OPENSSH PEM keys and
  `"password": "…"` JSON/YAML forms, and scans **every** changed path (not only
  the reviewable subset).
- **Non-ASCII paths** (`café.js`, `日本.js`) are no longer mangled by git
  `core.quotePath` (every git call uses `-c core.quotePath=false`); synthesized
  diffs preserve CRLF vs LF so the hash binding is byte-faithful.
- **Stop hook no longer hangs** on an open-but-never-closed stdin; the
  subagent-skip is gated on the authoritative `SubagentStop` host event, not on
  spoofable session-id / path hints; Windows workspace state keys are
  case-normalized.
- **Truncated reviewable content blocks** (enforced) / warns (soft): if a
  reviewable file's diff is capped at the size limit, the reviewer never saw the
  full change, so a pass is not accepted.
- **doctor** reports `native-enforced` only when the Stop hook is actually present
  and untampered, and exits non-zero when a configured native host is not actually
  enforced; **uninstall** removes only the exact hooks we installed; **install**
  writes a tighten-only user policy floor so a cloned repo cannot downgrade the
  chosen mode.
- Self-review now binds payload-hash + full coverage in **every** mode; the
  external-reviewer path re-validates the reviewer's verdict object.

### Changed
- `reviewers.<id>.timeoutSec` is now an inactivity window (was a fixed wall-clock
  deadline); use the new `maxTimeoutSec` for the absolute cap.

## [2.1.1] - 2026-06-13

### Fixed
- Custom-reviewer trust boundary, a `runWithTimeout` timer leak, a coverage
  basename ambiguity, and Windows `PATH`-vs-`Path` env-case resolution.

## [2.1.0] - 2026-06-13

Public-release perfection pass: hardening, machine-wide install, and docs.

### Added
- `install --global` (alias `--user`): machine-wide install that writes the
  host/reviewer defaults to `~/.adversarial-review/config.json` and merges the
  Claude Code `SessionStart` + `Stop` hooks into the user-level
  `~/.claude/settings.json`.
- `uninstall` command (`uninstall [--user]`): removes the hooks this tool wrote
  and the install-registry entry, for both project and machine-wide installs.
- `install` now merges into an existing Claude Code `settings.json` (preserving
  other keys) instead of replacing it.
- Additional `doctor` checks for the merged settings, the opencode read-only
  agent, and reviewer isolation.
- CI workflow (`.github/workflows/ci.yml`): tests on
  `ubuntu-latest`/`windows-latest` x Node 20/22, plus `npm run pack:dry-run`.
- `SECURITY.md`, `CONTRIBUTING.md`, and this `CHANGELOG.md`.
- README badges (npm version, CI, license, node) and documentation for the new
  install flags and `uninstall`.

### Changed
- The installed Claude Code `Stop` hook now carries a **300-second timeout** so a
  debate-tier review is not aborted mid-run.
- Hardened reviewer isolation: enforced/strict-ci modes reject any reviewer that
  is not `readOnly && noEdit`.
- More robust coverage parsing in verdict handling.
- Deduplication of changed-file scope so a file is not reviewed twice.
- `package.json`: added `prepublishOnly` (test + pack dry-run) and
  `publishConfig.access = public`; added `CHANGELOG.md` to the files allowlist.

### Fixed
- `skills/adversarial-review-setup/SKILL.md` referenced the wrong package name
  (`adversarial-review` instead of `adversarial-review-gate`).

## [2.0.3] - 2026-06-13

### Fixed
- A fresh install now produces a working `enforced` + opencode gate out of the
  box: the installer creates the read-only opencode `adversarial-reviewer` agent
  (idempotent), writes `reviewers.opencode.readOnlyConfig: true`, and skips the
  install-time agent-existence check so a clean machine can bootstrap.

## [2.0.2] - 2026-06-13

### Added
- A package-name-matching `adversarial-review-gate` bin so `npx
  adversarial-review-gate` resolves correctly.

## [2.0.1] - 2026-06-13

### Fixed
- Installer bin name corrected to `adversarial-review-gate`.

## [2.0.0] - 2026-06-13

### Added
- Initial NodeJS multi-tool adversarial-review gate, replacing the previous
  Python/Claude-plugin implementation.
- Multi-host support (Claude Code native Stop hook; codex, opencode,
  github-copilot-cli, antigravity via wrapper) with configurable reviewer
  mappings and self-review (`none`) orchestration.
- Policy modes `soft` / `enforced` / `strict-ci`, layered config
  (default < user < project) with a tighten-only user policy floor.
- `install`, `check`, `run`, `doctor`, and `hook` commands.

[2.2.9]: https://github.com/louisphamdev/adversarial-review/releases/tag/v2.2.9
[2.1.0]: https://github.com/louisphamdev/adversarial-review/releases/tag/v2.1.0
[2.0.3]: https://github.com/louisphamdev/adversarial-review/releases/tag/v2.0.3
[2.0.2]: https://github.com/louisphamdev/adversarial-review/releases/tag/v2.0.2
[2.0.1]: https://github.com/louisphamdev/adversarial-review/releases/tag/v2.0.1
[2.0.0]: https://github.com/louisphamdev/adversarial-review/releases/tag/v2.0.0
