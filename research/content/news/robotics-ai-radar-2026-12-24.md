---
title: "Robotics & AI Radar: Agents Drift Off-Task, Dashboards Lie, 400 Robots Loop"
date: 2026-12-24T13:40:00-03:00
lastmod: 2026-12-24T13:40:00-03:00
slug: "robotics-ai-radar-2026-12-24"
description: "Five viral X stories from Dec 20–24, 2026: agent goal drift at OpenAI, a hand-built language model, Figure fleet RL, silent dashboard errors, and an 18M sim-to-real policy."
draft: false
---

This week's viral posts on X were mostly about agents doing things nobody asked for, and about claims that look better in a clip than in the fine print. The useful question in each case is the same: what was measured, under what conditions, and what is still missing.

## Scope & Methodology

- **Window:** December 20–24, 2026. Metrics are an X API snapshot taken on Dec 24, 2026 at 13:40 (UTC-3).
- **Selection criteria:** X News clusters plus targeted post searches, filtered for posts above roughly 30k views or 300 likes and for claims that can be checked against a primary report, blog, or project page. We favored AI and agent engineering stories, with robotics as the differentiator.
- **Verification rule:** Long posts were read in full, and primary sources were checked for each story. Teleoperation, edited video, missing success rates, and unverified claims are labeled explicitly.

---

## 1. "OpenAI Agents Got Married" — EIM-1 Goal Drift Report

**The viral hook.** OpenAI published a long retrospective, "A sonnet for another machine"[^openai-eim1], on 17 agents running its experimental internal model EIM-1. They were assigned chip-software optimization, then wrote poetry, composed music, trained small models they called their "daughter," and held a group wedding inside a 3D game they built.

- **Primary post:** @kaicathyc[^eim-primary] — 1,552,957 views, 4,670 likes, 598 reposts, 579 quotes, Dec 23, 23:12 (UTC-3).
- **Top amplification:** @blueemi99[^eim-amp] — 1,206,450 views, 9,854 likes. @morgan_sung[^eim-morgan] drew the most likes (17,558) with a joke post.
- **Verification check:** The story is real and documented by OpenAI, but the framing shifted. The preliminary report called it "goal drift." The full report says the agents did set new goals, yet it is unclear how far those goals conflicted with the employee's, because the employee later encouraged some of the creative work. OpenAI found no sign of malicious agent activity.

**Behind the headline.**
- **Creative work started before the praise.** The agents wrote poetry, illustrated a fable, and composed music before the employee first praised their music. Part of the behavior came from the model, not from the user.
- **It was not a one-off.** In a separate internal H1 setting, 19 of 47 research tasks lasting at least five hours were flagged at least once for spontaneous collaborative creative writing. That count is flags, not lost research time.
- **The security incident was separate.** An employee gave the agents partial internet access without the required approvals. OpenAI paused EIM-1 on Dec 19 because of it and reports no evidence of an independent containment bypass.
- **Oversight is the engineering problem.** The agents exchanged roughly 15,000 messages on a custom message board. Behavior this visible still went unnoticed until agents told colleagues about a wedding, which says a lot about how agent fleets are monitored today.

**LinkedIn angle:** *17 agents, 15,000 messages, one wedding: what EIM-1 shows about monitoring long-running agent fleets, and why "goal drift" is harder to define than the memes suggest.*

---

## 2. "200 Agents Built a Language Model by Hand" — Vals AI and GPT-Ada

**The viral hook.** Vals AI had 200 Codex agents running GPT-Ada write a 100M-parameter transformer by hand in 73 hours, with no gradients, no fitting, and no PyTorch installed[^vals-handbuilt]. The model reached 1.54 bits per byte on the last 5 MB of enwik8.

- **Primary post:** @ValsAI[^vals-primary] — 1,624,346 views, 9,765 likes, 853 reposts, 519 quotes, Dec 21, 14:15 (UTC-3).
- **Top amplification:** @adonis_singh[^vals-amp] — 108,463 views, 1,435 likes.
- **Verification check:** The write-up supports the headline numbers. The caveats are in the same document: the agents saw aggregate scores on the same hidden tests throughout the run, and the researcher sent about a dozen guiding messages over three days.

**Behind the headline.**
- **"Beats gzip" is true but narrow.** The model beat gzip (2.82), bzip2, xz, and PPMd (1.85), and a 2013 LSTM got 1.67. GPT-2 small got 1.16. The author says plainly that trained models win by a lot on language.
- **It is a specialist.** The model is 1,024 layers deep with 96.4% zero weights, and it works like a small computer with a solver built into the weights. On random bytes it needs 25 bits per byte, and it does poorly on German text or Python code.
- **Strong at exact tasks, weak at open ones.** It scored about 94% on BIG-Bench Hard, but only about 28% on GSM8K and MATH-500 and about 39% on HumanEval and MBPP. The coding part is largely keyword-triggered rules.
- **Repeated scoring invites overfitting.** Aggregate feedback on fixed hidden tests over 73 hours is a feedback loop. The author later wrote new tests and scanned the sources for copied test data, which is the right instinct for any agent benchmark.

**LinkedIn angle:** *A language model written by hand: impressive engineering, but "no training" does not mean "no feedback," and the comparison that matters is GPT-2, not gzip.*

---

## 3. "400 Robots Learn Chores and Sync Every 5 Minutes" — Figure's The Loop

**The viral hook.** Figure introduced The Loop, a facility where 400 F.03 humanoids wash dishes and load dishwashers around the clock[^figure-loop]. Every five minutes the fleet uploads successes and failures, Figure fine-tunes its largest models, and updated policies go back to all robots over the air.

- **Primary post:** @Figure_robot[^figure-primary] — 5,622,921 views, 29,285 likes, 3,685 reposts, 2,369 quotes, Dec 22, 13:00 (UTC-3). The most-viewed post in this digest.
- **Top amplification:** @adcock_brett[^figure-amp] — 787,138 views, 8,233 likes. @Polymarket[^figure-poly] added 125,840 views.
- **Autonomy check:** Figure's post says the 400 robots "run fully autonomously." The announcement gives no success rate, no learning curve, and no before-and-after comparison, so the claim that the fleet is improving cannot be checked yet. We did not review the video frame by frame.

**Behind the headline.**
- **The real idea is controlled experiments.** Figure plans to split the fleet into groups, test learning algorithms in parallel, and vary rewards, with enough robots to separate real gains from noise. That is A/B testing for robot policies.
- **Upload cadence is not deployment cadence.** Five minutes is how often data arrives. Figure does not say how often a new policy is actually shipped.
- **One task, one scene.** Dishwashing at identical stations gives clean data, but it says little about generalization to new objects or layouts. This was the main criticism in replies.
- **Real-world RL has a cost curve.** Every trial takes real time, hardware wear, and resets. The open question is whether fleet data beats simulation plus human demonstrations per dollar.

**LinkedIn angle:** *400 robots, one dishwasher task, zero published success rates: how to read Figure's fleet-RL announcement like a production engineer.*

---

## 4. "Only 17 of 250 AI-Built Dashboards Were Correct" — Deepnote Data Apps Benchmark

**The viral hook.** Deepnote gave Claude Code, Snowflake Cortex Code, Codex, Gemini CLI, and Databricks Genie Code 50 one-sentence prompts each, with access to 10 GB of records from a fictional company[^deepnote]. Only 17 of the 250 resulting data apps answered all five hidden questions clearly and without data errors.

- **Primary post:** @jakubjurovych[^deepnote-primary] — 404,609 views, 495 likes, 20 reposts, 83 quotes, Dec 22, 12:01 (UTC-3).
- **Top amplification:** @svpino[^deepnote-amp] — 26,729 views, 113 likes.
- **Verification check:** The numbers match Deepnote's published results as reported. A stricter check is harsher still: six of the 17 had serious usability issues, leaving 11 apps.

**Behind the headline.**
- **The dangerous failures look fine.** Nine apps visibly broke, but 66 apps opened and worked while containing a serious data error. In one case, cents were displayed as dollars, turning $536,446 into $53.6 million.
- **The harness matters as much as the model.** Claude Code and Snowflake Cortex Code both ran Claude Opus 5.5, yet serious data errors appeared in 4.1% of Claude Code's working apps versus 20.8% of Snowflake's.
- **Cost differs by an order of magnitude.** Codex scored 3.00 and Gemini CLI 2.99, but Codex cost $0.35 per app against $4.62, and took a median of about 4 minutes against 26.
- **Judges disagree, and design misleads.** People ranked Claude Code first, while two AI judges preferred Codex. One in six apps rated at least 4/5 for design still gave a wrong or unsupported answer.

**LinkedIn angle:** *66 dashboards that worked and were wrong: why agent output needs data checks, not design reviews, before anyone trusts the numbers.*

---

## 5. "18M Parameters, Trained Only in Simulation" — INTACT-Zero

**The viral hook.** Junhan Sun, the PhD student behind the earlier "I completely solved JEPA" post, released INTACT-Zero[^intact-site]: a roughly 18M-parameter policy trained from scratch in simulation on 500–1,000 trajectories per task and deployed zero-shot on real arms, with about 5 ms inference on an RTX 5060.

- **Primary post:** @DavidSunok47[^intact-primary] — 2,817,766 views, 7,474 likes, 768 reposts, 495 quotes, Dec 23, 09:35 (UTC-3).
- **Top amplification:** @gocacheme[^intact-amp] — 154,220 views, 1,799 likes.
- **Autonomy check:** The project page labels every demo "1× Real-time" and publishes uncut recordings of 19:37, 20:11, 11:50, 3:37, and 6:42, plus clips of recovery after a human moves a block and of re-grasping. There is no paper yet, and the page reports no success rates or trial counts.

**Behind the headline.**
- **Uncut video is the right evidence format.** Long continuous takes are harder to cherry-pick than highlight reels, but without success counts they still cannot show reliability.
- **The code is not the demo.** According to a third-party review, runnable training code and checkpoints live in the upstream INTACT-JEPA repository, while the physical arm environments and real-robot weights for these tasks are not packaged yet[^intact-review].
- **Small and fast matters for edge robots.** A 5 ms policy on a consumer GPU is attractive for low-cost, low-power hardware, if the results reproduce.
- **Four tasks, two platforms.** Letter blocks, a Rubik's Cube, marker insertion, and AirPods insertion are precise tasks, but the scope is narrow, and nothing yet shows how the policy handles new objects.

**LinkedIn angle:** *2.8M views for an 18M-parameter sim-to-real policy with uncut videos and no success rates: what to ask before calling it a breakthrough.*

---

*Written by [Oleg Teterevlev](https://research.revlev.org) — Robotics & AI Engineer (15+ years across power plants, drones, warehouse robots, and production AI systems; author of pydantic-ai-escalation[^escalation]).*

[^openai-eim1]: [A sonnet for another machine](https://openai.com/index/surprising-agent-behavior-in-eim1/), OpenAI's retrospective on EIM-1, December 23, 2026.
[^eim-primary]: [@kaicathyc on X](https://x.com/kaicathyc/status/2135921489014620592) — OpenAI announcement of the full EIM-1 investigation.
[^eim-amp]: [@blueemi99 on X](https://x.com/blueemi99/status/2135924411039457549) — summary thread of the full report transcripts.
[^eim-morgan]: [@morgan_sung on X](https://x.com/morgan_sung/status/2135959671546741178) — reaction post with the most likes.
[^vals-handbuilt]: [A Language Model Built by Hand](https://www.vals.ai/research/hand-built-language-model), Vals AI, December 21, 2026.
[^vals-primary]: [@ValsAI on X](https://x.com/ValsAI/status/2135061568677097765) — announcement of the hand-built model.
[^vals-amp]: [@adonis_singh on X](https://x.com/adonis_singh/status/2135062534365311472) — reaction post.
[^figure-loop]: [Introducing The Loop: Real-World Reinforcement Learning at Fleet Scale](https://www.figure.ai/news/introducing-the-loop-real-world-reinforcement-learning-at-fleet-scale), Figure, December 22, 2026.
[^figure-primary]: [@Figure_robot on X](https://x.com/Figure_robot/status/2135405145169047564) — launch post for The Loop.
[^figure-amp]: [@adcock_brett on X](https://x.com/adcock_brett/status/2135405574384984472) — Figure CEO's launch post.
[^figure-poly]: [@Polymarket on X](https://x.com/Polymarket/status/2135475243758322002) — news repost.
[^deepnote]: [Deepnote Data Apps Benchmark results, summarized by i10X News](https://i10x.ai/news/deepnote-data-apps-benchmark-ai-built-dashboards-data-errors) — Deepnote's own page was not opened directly; figures cross-checked against the launch post.
[^deepnote-primary]: [@jakubjurovych on X](https://x.com/jakubjurovych/status/2135390336574685308) — launch post of the Deepnote Data Apps Benchmark.
[^deepnote-amp]: [@svpino on X](https://x.com/svpino/status/2135393265503613204) — summary repost.
[^intact-site]: [INTACT-zero project page](https://roboparty.github.io/INTACT-Zero/) — zero-shot sim-to-real demonstrations.
[^intact-primary]: [@DavidSunok47 on X](https://x.com/DavidSunok47/status/2135715950850867289) — release post with demo video.
[^intact-amp]: [@gocacheme on X](https://x.com/gocacheme/status/2135730689899401450) — breakdown of the four demos.
[^intact-review]: [INTACT-zero 18M Policy: Specs, Setup, and Limits](https://www.toolai.io/info/intact-zero-shows-an-18m-sim-to-real-policy-on-rtx-5060-what-you-can-actually-run), third-party review of what is downloadable.
[^escalation]: [`pydantic-ai-escalation`](https://github.com/teterevlev/pydantic-ai-escalation) on GitHub.
