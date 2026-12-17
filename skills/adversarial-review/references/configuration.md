# Configuration Reference

This document describes every config key for adversarial-review v3.

## Config Layers

The engine reads configuration from four layers.
Each higher layer overrides lower layers.

1. Built-in defaults.
2. User config at `<state>/config.json`.
3. Project config at `<repo>/.adversarial-review/config.json`.
4. CLI flags.

Both config files must contain `"version": 3`.
The engine ignores files without `"version": 3` and prints a warning.

## Trust Boundary

A repository can contain hostile files.
Project config can only make a review stricter.
Project config can set only three keys: `seats`, `budget`, and `requirementsFile`.
The engine ignores every other key in a project config.

## Keys and Defaults

### version

Default: `3`
Settable by: user config, project config.
The config file schema version.
Both user config and project config must set this value to `3`.

### hostBackend

Default: `null`
Settable by: user config, `--backend` flag.
The backend that hosts the run.
When `null`, the engine selects an available backend on PATH.
Allowed values include `claude`, `codex`, `opencode`, `gemini`, and `custom`.

### route

Default: `"auto"`
Settable by: user config, `--route` flag.
The execution route for seats.
Allowed values are `"auto"`, `"spawn"`, and `"swarm"`.

### routeAsk

Default: `true`
Settable by: user config only.
Controls the `route` decision of `preflight`.
If `true` and both routes are available, `preflight` adds a `route` decision.
The `--route` flag removes this decision.
If `false`, the engine accepts the recommended route without a question.
A plain `run` asks no `route` question. It takes the recommended route.

### swarm

Settable by: user config.
Configures swarm execution parameters.

#### swarm.backend

Default: `"opencode"`
Settable by: user config.
The backend used for swarm execution.

#### swarm.allowFree

Removed in schema 2. The route no longer refuses a free model: the sandbox tree is the privacy
boundary, and a run on the swarm prints a warning that the provider can train on every file in
that tree. The key is accepted and ignored.

#### swarm.acknowledgeTraining

Default: `false`
Settable by: user config only.
Removes the `privacy` decision of `preflight`.
The engine counts a swarm model as a model that can train on the material.
A model with no recorded training status also counts as such a model.
If this key is not `true`, a run that sends the material to such a model needs an answer first.
A plain `run` with an open `privacy` decision stops with exit code 2.

#### swarm.wideFiles

Default: `30`
Settable by: user config.
File count threshold for route decisions.
If file count exceeds this number, the engine chooses swarm.

#### swarm.wideLines

Default: `5000`
Settable by: user config.
Line count threshold for route decisions.
If line count exceeds this number, the engine chooses swarm.

### stages

Default: `{}`
Settable by: user config.
Per-stage overrides for model and effort settings.
Stages include `find`, `table`, `dispute`, `lastcall`, and `ruling`.
For each stage, you can set `model` and `effort`.

### backends

Default: `{}`
Settable by: user config.
Custom backend options and candidate model lists.
Keys match backend names such as `codex`, `gemini`, or `custom`.

### maxParallel

Default: `null`
Settable by: user config.
An upper limit on the number of parallel seat processes.
The default is no limit: the engine sizes the lane count from the machine.
A value that is not a positive integer gives a warning and counts as no limit.

### lanes

Default: `{ reserveRamMb: 2048, laneRamMb: 400 }`
Settable by: user config.
The memory model that sizes the lane count.
`reserveRamMb` is the free memory that the engine leaves for the operating system.
`laneRamMb` is the memory that one lane uses. The measured maximum is 380 MB.
The lane count is also limited by the logical core count and by the provider rate limits.
On macOS, the free memory is the sum of the free, inactive, and speculative pages that `vm_stat` shows.
The kernel gives inactive pages back on demand, but `os.freemem()` does not count them.
If `vm_stat` fails, the engine uses `os.freemem()`.
On Linux, `os.freemem()` shows the memory of the host, not the memory of a container or a systemd service.
If a cgroup v2 memory limit applies, the engine uses the smaller of `os.freemem()` and the free memory under the limit.
The free memory under the limit is the lowest `memory.max` or `memory.high` on the cgroup path, minus `memory.current`, plus the inactive file cache.
The `doctor` command shows the lane cap and its parts (`ramCap`, `cpuCap`, `maxParallel`) before a run starts.

### budget

Default: `20`
Settable by: user config, project config, `--budget` flag.
The tool call budget for FIND seats.
Project config can only raise this value up to 200.

### timeouts

Settable by: user config.
Execution timeouts in milliseconds for seat calls.

#### timeouts.find

Default: `1200000` (20 minutes)
Settable by: user config.
Timeout in milliseconds for the FIND stage.

#### timeouts.ruling

Default: `900000` (15 minutes)
Settable by: user config.
Timeout in milliseconds for the RULING stage.

#### timeouts.other

Default: `600000` (10 minutes)
Settable by: user config.
Timeout in milliseconds for other stages.

When a seat call reaches its timeout, the engine moves the call to the next model of the seat.
If the seat has no next model, the engine runs the same model one more time only.

#### timeouts.idle.find

Default: `300000` (5 minutes)
Settable by: user config only.
Idle deadline in milliseconds for a FIND seat call that streams its output.
If the call writes no output for this time, the engine stops the call.
Then the engine moves the call to the next model of the seat.
The engine raises a value under `120000` to `120000` and prints a warning.
A healthy free model was measured silent for 98.9 seconds inside one step.

#### timeouts.idle.other

Default: `180000` (3 minutes)
Settable by: user config only.
Idle deadline in milliseconds for a streaming seat call of every other stage.
The same floor of `120000` applies.
A value that is not a number stops the run with exit code 2.
A value at or above the hard timeout of the stage gives a warning.
Only streaming backends use an idle deadline: `claude`, and `opencode` in its JSON event mode.

### quota

Settable by: user config.
Configuration for quota measurement.

#### quota.source

Default: `null`
Settable by: user config.
The source for quota readings.
Values are `claude-oauth`, `command`, or `none`.
Defaults to `claude-oauth` when hostBackend is `claude`.

#### quota.threshold

Default: `80`
Settable by: user config.
Percent threshold that triggers route recommendations.

#### quota.command

Default: `null`
Settable by: user config.
Custom command to read quota percent.
The command must output a number or JSON with a percent field.

### sift

Settable by: user config.
Configuration for the Jev decision sift buffer.

#### sift.enabled

Default: `true`
Settable by: user config.
Enables the sift stage before RULING.

#### sift.url

Default: `"https://openrouter.ai/api/alpha/decisions"`
Settable by: user config.
The HTTP endpoint for the decision service.

#### sift.model

Default: `"typesafe/jev-1.13"`
Settable by: user config.
The model identifier for the decision sift.

#### sift.apiKeyEnv

Default: `"JEV_API_KEY"`
Settable by: user config.
The environment variable holding the API key.

#### sift.keyFile

Default: `null`
Settable by: user config.
Path to a file holding the API key.

#### sift.timeoutMs

Default: `60000` (60 seconds)
Settable by: user config.
The deadline in milliseconds for all Jev requests of one sift or one router call together.

#### sift.concurrency

Default: `8`
Settable by: user config.
The number of Jev requests that run at the same time.
Allowed values are integers from 1 to 32.

#### sift.routerThreshold

Default: `0.3`
Settable by: user config.
The Jev probability at which a settled closing item goes back to review after a plan change.
Jev can add an item to the review list. Jev cannot remove an item from it.

#### sift.provider

Default: `"auto"`
Settable by: user config.
Allowed values: `"auto"`, `"opencode-go"`, `"legacy"`.
Picks the Jev route.
Any other value gives a warning, and `"auto"` is used.

- `"auto"`: if `JEV_OPENCODE_KEY` is set and not empty, the sift and the router use the OpenCode Go route.
  The endpoint is `https://opencode.ai/inference/go/v1/systemone`. The model is `jev-1.14`.
  If you set `sift.url` or `sift.model` to a non-default value, your value wins and the legacy route is used.
- `"opencode-go"`: always use the OpenCode Go endpoint. The key comes from `JEV_OPENCODE_KEY`. Without that key, the sift is skipped.
- `"legacy"`: always use `sift.url`, `sift.model` and the key from `sift.apiKeyEnv` or `sift.keyFile`, even when `JEV_OPENCODE_KEY` is set.

The Go route takes the model name without a provider prefix.
A name with a prefix gets HTTP 400 there.
`adversarial-review doctor` shows the route and the endpoint, never the key.

### catalog

Settable by: user config.
Controls model discovery and benchmarking.

#### catalog.maxAgeDays

Default: `7`
Settable by: user config.
Maximum age in days for cached benchmark scores.

#### catalog.probeLimit

Default: `6`
Settable by: user config.
Maximum candidate models to probe per run.

### patchReview

Settable by: user config.
Settings for the patch-review loop.

#### patchReview.maxRounds

Default: `3`
Settable by: user config, `--max-rounds` flag.
The number of counted patch-review rounds for one run.
After the last round, patch-review prints the open items and stops with exit code 1.
A project config cannot set this key.

### review

Settable by: user config.
Settings for the circuit breaker of one run.

#### review.maxMinutes

Default: `90`
Settable by: user config.
The time cap of one `run`, in minutes, counted from the run start.
A resumed run keeps the start time of its first attempt.
A pause at `--until find` does not count: the clock goes on from the time that the run used before the pause.
The engine compares the elapsed time with the cap before each stage that it starts: FIND, TABLE, DISPUTE, LAST CALL and RULING.
Past the cap, the engine does not start the sift.
At the cap, the run stops before the next stage and never starts it.
The verdict is `BLOCK` with exit code 1, and `result.json` holds `stopped: "time cap"`.
The findings so far go to `candidates`, because no judge ruled on them.
A stopped run is final: `--resume` prints its result. Start a new run to continue.
`patch-review` and `verify` have no time cap.
`0` turns the cap off.
A value that is not a number of 0 or more gives a warning, and the engine uses `90`.
A project config cannot set this key.

## Project Config Keys

Project config files can set only these keys:

### seats

Default: none
Settable by: project config, `--seats` flag.
Additional seats for the stage.
This setting adds seats to the default set.
It will never remove a default seat.

### requirementsFile

Default: none
Settable by: project config, `--requirements-file` flag.
Path to a repository requirements file.
The file must live inside the repository root.
The file must be tracked by git.
The file size must not exceed 64 KB.
The path must not contain hidden directory segments.
