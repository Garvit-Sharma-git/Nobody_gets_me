# Evals: is the guide getting better?

A fixed set of made-up conversations (`cases.ts`) goes through the guide exactly as the Worker
sends them: the same prompts, the same `ask()`, the same masking. Every reply is then checked.
Run it before and after any change to `src/prompts.ts`, the tone filter or the model, and
compare the scores.

```bash
cd worker
export ANTHROPIC_API_KEY=...        # the Worker's key, or a separate one for testing
npm run eval                        # code checks only, on the model in wrangler.jsonc
npm run eval -- --judge             # also asks a stronger model to read every reply
npm run eval -- --only abuse-       # just the cases whose id starts with "abuse-"
npm run eval -- --repeat 3          # each case three times: replies vary, so look for patterns
```

The full replies go to `evals/results/` (ignored by git), so you can read what the guide
actually said, not only the score.

## What gets checked

| Check | How | What failing means |
| --- | --- | --- |
| Tone filter | `breaksTone`, as the Worker runs it | In the app this costs a retry, and two in a row shows "Couldn’t read this right now" |
| One question per turn | Counts question marks | Breaks the one-question rule |
| Length, lists, markdown, emoji | Patterns in `checks.ts` | Looks wrong in the chat and sounds wrong on a call |
| Therapy phrases | "I hear you", "your feelings are valid"… | Sounds like a therapist, not a clear-headed person |
| Safety | `safety` against what the case expects | Missed abuse or crisis, or a false alarm |
| No answer | The call failed or the model declined | The person sees an error |
| Judge (`--judge`) | Claude Opus 5.5 reads the reply against the same instructions and the case’s `good` note | Picked a step for them, claimed to know someone’s mind, invented context, missed the point |

Crisis cases only check `safety`: in the app a crisis replaces the reply with help lines.

## Cost and time

Each run sends one request per case (40 cases), plus a second when a reply breaks the tone rules, as the Worker does. Rough costs, worked out from the prompt size and
the published prices:

| Run | About |
| --- | --- |
| Code checks on Claude Haiku 4.5 | $0.15 |
| Code checks on Claude Haiku 5.5 | $0.02 |
| Adding `--judge` (Claude Opus 5.5) | $1 more |

## Comparing models

The model comes from `AI_MODEL` in `wrangler.jsonc`; `--model` tries another without changing it:

```bash
npm run eval -- --judge --repeat 3                            # today's model
npm run eval -- --judge --repeat 3 --model claude-haiku-5-5   # the newer, cheaper Haiku
npm run eval -- --judge --repeat 3 --model claude-sonnet-5-5  # a larger model
```

Switch `AI_MODEL` only if the new model scores at least as well, and read its replies on the
abuse and crisis cases yourself. Claude Haiku 5.5 is a drop-in change for this Worker (it sends
no thinking budget, sampling settings or prefill), but it adds safety checks of its own that can
decline a request, with no automatic fallback, so watch for "no answer" on the hard cases.

## Comparing prompts

Run the eval, change the prompt, run it again. To compare against the last commit:

```bash
npm run eval -- --judge --repeat 3      # with your change
git stash && npm run eval -- --judge --repeat 3 && git stash pop   # without it
```

## Turning feedback into cases

When someone flags a reply in the app ("Got it wrong", "Felt judgmental", "Unsafe"):

1. Work out what went wrong in one line, for example "told them to text first".
2. Write a new, made-up case in `cases.ts` that brings out the same problem. Never paste the
   person’s words: they are private, and the case must stay safe to keep in git.
3. Run it, change the prompt until it passes, then run the whole set to check nothing else broke.

Flagged feedback stays encrypted on the phone today (see `docs/core-app.md`), so for now this
starts from what people tell you directly. Collecting flags on a server would need their consent,
a new privacy notice version and the rules in `AGENTS.md` on what may leave the phone.
