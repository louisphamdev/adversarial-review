# After the ruling

The ruling gives a closing list. This file tells how to act on it. Read it before you edit.

## Open the evidence yourself

For every critical and important finding, open the `file:line` that it cites. Do this before you act.
A finding survived an attack at the table, but a model can still quote a line that does not hold the claim.
Drop a finding whose citation is not there. Do not send it back to the table.

## Stance by source of feedback

| Source | Stance |
|--------|--------|
| The user points at a mistake | Assume first that you are wrong. Find the root cause, admit it in one sentence, and fix it. Do not ask again about what the user already named. |
| A table ruling | The finding survived an adversarial attack. Do not convene the table again. Open each critical and important `file:line` yourself, then act. |
| An outside reviewer, a linter, or a lane report | A suggestion to evaluate, not an order. Ask if it is correct for this code, if it breaks existing behavior, and if the current code has a reason. |

## An unclear item stops all edits

If one item is unclear, edit nothing yet. Items can relate, and a partial reading gives a wrong change.
Ask about the most decisive unclear item first. Ask one question at a time, with your recommendation.

## Fix by cutting first

Remove or simplify the mechanism before you add a new one. A new flag, mode, or helper is new surface for the next round.
Fix in this order: blocking items, simple fixes, complex fixes. Test each fix on its own, then look for regressions.
Do not state agreement with a reviewer in a long phrase. Write what changed and where.
When you object, give one or two sentences with a technical reason. Then the user decides.

## Claim and evidence

Make no claim of success without a command that you ran in this turn and its output.

| Claim | Needs | Not enough |
|-------|-------|------------|
| Tests pass | The test output with 0 failures | An earlier run, or "should pass" |
| A regression test works | Write it, run it (pass), revert the fix, run it (it must fail), restore the fix, run it (pass) | One passing run |
| A fix is done | The original symptom tested again | The code changed |
| An agent completed | You ran the build and the targeted tests again and read the diff | The agent reports success |
| A fan-out finished | Every expected seat reported, and the gaps and logs are read | The seat count that you passed in |
| The requirements are met | A line-by-line list against the plan | Passing tests |

A green run can hide skipped work, a cached result, or a test that asserts nothing. Ask what else gives the same output.
Verification is not permission to commit or push. Those need their own request.
