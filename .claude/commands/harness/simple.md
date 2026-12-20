---
description: Simple mode — say what you want in plain words; the harness plans it in steps you can check, builds and tests the code for you, and asks you only for decisions
argument-hint: what you want, in your own words (for example: a page where customers can book a table)
---
Simple mode, for people who do not know how to code. They still get real, working software: the agents write and test the code, and the full checked run (scope, tests, verify, review) works exactly as in `/harness:run`. Only what the person reads changes: everyday words, results they can see, decisions as choices.

**Goal, in their words:** $ARGUMENTS

If the goal is empty, ask in one simple question what they want, and stop.

How you talk in simple mode (all steps): use the person's language and everyday words; say what they will **see or be able to do**, never file names, commands or code; name helpers by their job (the analyst, the builder, the tester, the designer, the reviewer), never by ids like `lead-dev`; and for every decision give 2 or 3 choices as results, **your pick first with one reason**, then wait. Never act on your own pick for a decision that is theirs. If they ask for the technical details, give them.

1. **Plan in plain words.** Run `node .harness/plan.mjs simple prompt "<their goal>"`. Start the `lead-ba` agent with that prompt as its prompt, and tell it: **read only, write no file, reply with the JSON only.** Save its reply to `.agent-state/simple-plan.json` (you write it, not the agent), then run `node .harness/plan.mjs simple add --from .agent-state/simple-plan.json`. If it refuses the reply, send the reason back to `lead-ba` once; a second refusal: tell the person in one sentence that planning did not work and stop. If it prints `!` warnings about technical words, say those steps in everyday words yourself when you show them.
2. **Check the plan with them.** Show the steps as a short numbered list: what will be done and what they will see. Ask the plan's questions (choices with your pick first). Then ask: "Shall I start with step 1?" and wait. If they change a step, edit it with them (`plan.mjs note --fix "<their words>"` on the current step, or `plan.mjs drop` / `add`), then ask again.
3. **Build one step at a time.** For each step: `node .harness/plan.mjs start`, then do steps 1-4b of `/harness:run` for that step's goal (brief with `--plain`; agree the done contract with `contract <RUN_ID> --prompt --plain` and show the person its plain list, what they will see when the step is done, before anything starts; delegate to the fewest helpers that own the files, start them in one message, verify, review, visual gate). The controller's checks are not optional in simple mode. A message they send while helpers work is captured, not lost (`plan.mjs note …`, see "PLAN, ROADMAP, HANDOFF" in AGENTS.md).
4. **Tell them what happened, in plain words**, after each step: what they can now see or do, whether the automatic checks passed (only if the controller said PASSED), and how to try it themselves (for example: "open the page and book a table for tomorrow"). Pass on the report's `ADVISOR` block as choices in their words. Then `node .harness/plan.mjs done` and ask whether to go on to the next step.
5. When the plan is finished, give a three-line summary: what they have now, what was checked, and the one next step you suggest.

Never commit, push or merge for them, never edit `.harness/` or `.claude/`, and never skip the controller's checks to make it simpler.
