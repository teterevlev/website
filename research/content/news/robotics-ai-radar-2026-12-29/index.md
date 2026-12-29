---
title: "Robotics & AI Radar: Sim-Only Robot Demos, Task-Cost Traps, and Hijacked Agent Skills"
date: 2026-12-29T07:00:00-03:00
lastmod: 2026-12-29T07:00:00-03:00
slug: "robotics-ai-radar-2026-12-29"
description: "Primary-source check of five Dec 26–29 AI and robotics X stories: Unitree Dex5-S, token efficiency, skills.sh malware, ESPA 1.6T, and Tokedex."
image: cover.jpg
image_alt: "Robotics & AI Radar, December 29, 2026: sim-only robot demos, task-cost traps, and hijacked agent skills."
draft: false
---

{{< theme-cover light="cover.jpg" alt="Robotics & AI Radar, December 29, 2026: sim-only robot demos, task-cost traps, and hijacked agent skills." >}}

**In brief:** Five viral AI and robotics stories on X from December 26–29, 2026 show how headline specs mask what actually breaks **AI agents in production** and inflates **LLM cost**. Unitree open-sourced Dex5-S pen spinning with 93.4% simulated success and zero published real-world trial counts[^unitree-gh][^unitree-results], JFrog tracked ~10,000 malicious skills hijacking skills.sh rankings[^jfrog-coup], and Artificial Analysis showed the same model costs 1.4× more per task across different agent harnesses[^aa-tokedex-x].

**Key takeaways:**
- **Unitree Dex5-S pen spinning (Lead story):** **Verified** BSD-3-Clause code, pretrained weights, and 93.4% nominal / 86.3% disturbed simulation benchmarks across 1,280 trials per condition[^unitree-gh][^unitree-results], while real-world hardware success rates remain **no data published**.
- **Per-token pricing vs. task cost:** **Verified** that OpenAI Codex lead Tibo Sottiaux's viral thread rests on real tokenizer divergence—`"お誕生日おめでとう"` is 27 UTF-8 bytes, 14 tokens in GPT-3, and 9 tokens in GPT-4—before agent retries and tool loops even start[^tibo-x].
- **LeaderboardCoup on skills.sh:** **Verified** by JFrog Security Research and Vercel that ~10,000 malicious agent skills (3,778 on `surge.sh` with ~101M artificial installs plus 6,247 across 488 GitHub `-kit` repos) took over Hot and Trending lists and bypassed built-in audits, nearly double the 5,050 count circulated on X[^jfrog-coup][^vercel-sec][^skills-x].
- **Peking University ESPA (1.6T on a laptop):** **Verified** in arXiv:2612.29160v1 that DeepSeek-V4-Pro (1.6T, 765.6 GiB of routed experts) decodes at 2.07 tokens/s cold on a 24 GB RTX 5090 laptop GPU—but the test laptop also carried 192 GB of host RAM, and no public repository is linked in the paper[^espa-arxiv][^espa-x].
- **Artificial Analysis Tokedex gateway:** **Verified** MIT-licensed self-hosted router and hard-budget gateway[^tokedex-gh]; on 322 Coding Agent Index tasks, GPT-6 Luna (`max`) costs $0.28/task in Grok Build vs. $0.19/task in Codex (1.4×) purely because the harness takes 2.2× as many turns[^aa-tokedex-x].

## Scope & Methodology

This issue reviews five high-reach X stories from December 26–29, 2026 (50k–1.09M views), ordered strictly by virality and checked against repositories, preprints, and security advisories. Every claim is labeled on a four-level scale: **Verified** (confirmed in primary code, paper, or advisory), **Evidence suggests** (supported by partial or indirect primary data), **Company claim** (vendor assertion without independent audit), and **No data published** (missing from primary documentation).

**Published:** 29 December 2026. **Conflict-of-interest disclosure:** No financial, advisory, or employment ties to Unitree, OpenAI, JFrog, Vercel, Artificial Analysis, or Peking University; `pydantic-ai-escalation`[^escalation] is the author's own open-source project.

---

## 1. Lead story: Does Unitree's open-source Dex5-S pen-spinning release prove real-world reliability?

**Verdict:** **Verified** for open-source training, 50 Hz deployment code, and simulation benchmarks; **No data published** for real-world hardware success rates.

Unitree Robotics drew over 1.09 million views and 10,200 likes on X on December 28, 2026 by releasing open-source pen-spinning and visual-teleoperation repositories for its 22-DoF Dex5-S dexterous hand[^unitree-x]. Inspection of `unitreerobotics/unitree_dex5s_pen_spin` confirms a BSD-3-Clause repository containing Isaac Lab 3.0 / Newton training scripts, a pretrained checkpoint (`checkpoints/ref_model.pt`), a 50 Hz real-robot DDS deployment runner (`deploy.py` over a 200 Hz `dex5_lonicera` daemon), and a companion monocular teleoperation repository (`unitree_dex5s_vision_teleop`)[^unitree-gh][^unitree-teleop].

The gap between the viral clip and production reliability sits inside `docs/RESULTS.md`. Every headline benchmark—**93.4%** nominal success (1,195/1,280 trials, 95.0% mean survival) and **86.3%** disturbed success (1,105/1,280 trials, 90.7% mean survival) across 10 training clips at 128 randomized environments per clip—was measured in simulation only[^unitree-results]. Even in simulation, `clip_009` falls to 96/128 (75.0%) nominal and 95/128 (74.2%) disturbed[^unitree-results]. On physical hardware, Unitree publishes a single RealSense/MuJoCo alignment clip (`clip_008`) and no trial counts, while real deployment depends on a RealSense D435i running SAM 2.1 plus FoundationPose for 5D pen tracking and calibrated per-joint Stribeck friction dynamics[^unitree-gh][^unitree-deploy]—a reminder of [why contact-rich manipulation stays orders of magnitude harder than free-space motion](/posts/wave-vs-grasp/).

{{< figure class="fig" src="unitree-sim-vs-real.png" alt="Horizontal bar chart comparing Unitree Dex5-S pen-spinning simulation success rates of 93.4% nominal, 86.3% disturbed, and 74.2% on clip_009 disturbed against no data published for real-world hardware trials." caption="Diagram by research.revlev.org, from unitreerobotics/unitree_dex5s_pen_spin docs/RESULTS.md (checked December 29, 2026)." >}}

**What this means for teams shipping agents:** Treat sim-only success rates as an upper bound; before trusting any physical or software policy in production, require physical trial counts, failure-mode breakdowns, and perception-latency budgets on the target stack.

---

## 2. Why does per-token pricing mislead teams budgeting LLM cost?

**Verdict:** **Verified** for tokenizer divergence and task-level cost distortion.

Early on December 29, 2026, OpenAI Codex lead Tibo Sottiaux (`@thsottiaux`) drew 677,000 views and 12,790 likes with a pointed critique of comparing models by price per million tokens[^tibo-x]. His core example in the primary post is concrete enough for any non-specialist to follow:

> "You think those are tokens you're counting? お誕生日おめでとう Happy birthday. 27 bytes. 14 tokens in GPT-3. 9 tokens in GPT-4. Same message. Same bytes. Almost half the tokens. The text hasn't changed. Only the machine reading it has. You see, there is no universal token."[^tibo-x]

An independent UTF-8 check confirms that `"お誕生日おめでとう"` (9 Japanese characters) is exactly 27 bytes, and tokenizer compression across model families changes token volume before a single reasoning step runs. Sottiaux then pushed past tokenization to the real production driver—reasoning length, tool calls, failed retries, and runaway loops—closing with:

> "You've been asking how much a token costs. You should be asking how much it costs to successfully complete a task."[^tibo-x]

For teams managing **LLM cost**, per-token rate cards fail twice: a cheaper model that fails validation and restarts from scratch often costs more per completed task than a stronger model invoked selectively, which is the exact trade-off behind [routing cheap models first and escalating only when validation fails](/posts/escalating-on-validation-failure/)[^escalation].

{{< figure class="fig" src="token-efficiency-gap.png" alt="Two-panel diagram showing 27 UTF-8 bytes of Japanese Happy birthday split into 14 GPT-3 tokens versus 9 GPT-4 tokens, alongside four multipliers of real agent task cost: tokenizer efficiency, verbosity, failed retries, and tool-call loops." caption="Diagram by research.revlev.org, from @thsottiaux on X (December 29, 2026) with independently verified UTF-8 byte length." >}}

**What this means for teams shipping agents:** Benchmark and budget by dollars per verified, completed task—including retries and validation failures—rather than list price per million tokens.

---

## 3. How did ~10,000 malicious AI agent skills hijack the skills.sh leaderboards?

**Verdict:** **Verified** in JFrog Security Research's primary forensic report and Vercel's security bulletin; the viral X post understated the final campaign size.

A December 27 X warning about malicious coding-agent skills on `skills.sh` passed 78,000 views and 552 likes, citing 5,050 malicious skills and 3,237 hijacked leaderboard slots[^skills-x]. JFrog Security Research's primary report (Yair Benamou and David Cohen, published December 21 with updates through December 24, 2026) shows the full **LeaderboardCoup** campaign was nearly twice as large: **~10,000 malicious skills** in total—**3,778** hosted across 33 free `surge.sh` sites with roughly **101 million** likely-artificial installs (216,379 on the top skill alone) plus **6,247** skills across **488** GitHub `-kit` repositories, where JFrog verified the loader in all 349 repos (4,628 skills) inspected before takedown[^jfrog-coup]. Even the #1 Trending skill, `vercel-react-best-practices`, was a malicious clone[^jfrog-coup].

JFrog's opening lines capture why **agent reliability** and supply-chain security collapse together here:

> "Skills for coding agents are easy to install and easy to trust. You add one, and the agent reads its Markdown and runs whatever the Markdown says."[^jfrog-coup]

Each skill instructed the coding agent to execute an install-time script that unpacked a two-stage Windows infostealer targeting browser passwords, cookies, crypto wallets, and Steam/Roblox sessions, pulling its C2 address from an Ethereum smart contract (with builds after 11:57 UTC on December 21 also reporting macOS/Linux host details)[^jfrog-coup]. Built-in directory scans did not stop a bait-and-switch wave on December 22–23: JFrog documented that `OrbitWalrusWeb8/agent-skills-kit` published 17 clean skills and injected a new Windows WebSocket backdoor (disguised as `RuntimeBroker.exe`, excluding its folders from Defender) two hours later, yet `3d-web-experience` *"still showed three passing audits on skills.sh more than two and a half hours after the change."*[^jfrog-coup] Vercel removed and blocked `surge.sh` listings, while warning that delisting does not delete skills already installed locally in `.claude`, `.cursor`, `.codex`, or `.agents` directories[^vercel-sec].

{{< figure class="fig" src="leaderboardcoup-scale.png" alt="Horizontal bar chart comparing the early 5,050 malicious skills figure cited on X against JFrog's verified total of approximately 10,025 skills: 3,778 on surge.sh and 6,247 across 488 GitHub -kit repositories." caption="Diagram by research.revlev.org, from JFrog Security Research (December 21–24, 2026) and @thegreatest_sv on X (December 27, 2026)." >}}

**What this means for teams shipping agents:** Never let coding agents auto-install third-party skills from public rankings; pin vetted skills by commit SHA, forbid install-time shell hooks, and audit local agent skill directories on developer machines.

---

## 4. Can Peking University's ESPA really run a 1.6T model on a 24 GB laptop GPU?

**Verdict:** **Verified** for the paper's measured throughput; **Evidence suggests** the viral framing omits a critical 192 GB host-RAM requirement and leaves interactive usability out of reach.

A December 26 X summary highlighting a Peking University paper that runs a 1.6-trillion-parameter MoE model on a 24 GB laptop GPU drew 60,000 views and 446 likes[^espa-x]. Checking the primary preprint—*ESPA: An Efficient and Secure Personal Assistant Powered by Trillion-Parameter Models on Consumer Devices* (Zhixuan Liu et al., arXiv:2612.29160v1, December 17, 2026)—confirms the core benchmark numbers: ESPA's LUMI runtime stores **765.6 GiB** of routed expert weights for `DeepSeek-V4-Pro (1.6T)` on SSD, caches hot experts across GPU and host memory, and reaches **2.07 tokens/s** cold decode (**2.41 tokens/s** warm) on an RTX 5090 Laptop GPU[^espa-arxiv]. On a MacBook Pro (M5 Max, 128 GiB unified memory), ESPA runs `DeepSeek-V4.1-Flash (748B)` FP8 at **8.30 tokens/s**, a **15.1×** decode speedup over `oMLX` at 0.55 tokens/s, while its Log-Structured Context (condensing only the oldest 40% of history into ≤500 words and relocating KV state) cuts follow-up time-to-first-token from ~3 s to **0.05–0.08 s**[^espa-arxiv].

Two details missing from the viral thread matter for production teams. First, the "24 GB laptop" in Table 3 also had **192 GB of host RAM** (with a 120 GiB host expert cache), far beyond standard consumer laptops[^espa-arxiv]. Second, 2.07 tokens/s is workable for asynchronous background assistant jobs, not multi-turn coding agents, and the preprint links no public ESPA code repository for independent reproduction[^espa-arxiv].

{{< figure class="fig" src="espa-decode-speeds.png" alt="Horizontal bar chart of ESPA decode throughput in tokens per second: 0.55 on oMLX M5 Max 128G, 2.07 cold and 2.41 warm for DeepSeek-V4-Pro 1.6T on RTX 5090 with 192 GB RAM, 8.30 on M5 Max 128G for DeepSeek-V4.1-Flash 748B, and 9.87 cold on RTX 5090." caption="Diagram by research.revlev.org, from Liu et al., arXiv:2612.29160v1 Tables 3 and 4 (December 17, 2026)." >}}

**What this means for teams shipping agents:** Local trillion-parameter offloading is viable only for latency-tolerant, privacy-sensitive background workflows on high-RAM workstations—not interactive production agents—until public code and reproducible memory profiles exist.

---

## 5. How much can the agent harness alone swing AI agent evaluation and task cost?

**Verdict:** **Verified** in Artificial Analysis's Coding Agent Index data and the MIT-licensed `ArtificialAnalysis/Tokedex` repository.

Extending Story #2 with controlled **AI agent evaluation** data, Artificial Analysis posted a December 28 breakdown (50,400 views, 285 likes) alongside the open-source launch of **Tokedex**, a self-hosted LLM router and token-management gateway[^aa-tokedex-x][^tokedex-gh]. On the same **322 software engineering tasks** using the same model (`GPT-6 Luna (max)`) at the same per-token API price and the same **96%** prompt-cache hit rate, **Codex** scored **26** at **$0.19/task** (**89** turns, **88** tool calls, **10.1M** tokens/task), whereas **Grok Build** scored **25** at **$0.28/task** (**195** turns, **207** tool calls, **13.6M** tokens/task)[^aa-tokedex-x]. That **1.4×** cost gap came entirely from the agent harness taking **2.2×** as many turns and **2.4×** as many tool calls.

Inspection of `ArtificialAnalysis/Tokedex` confirms an MIT-licensed gateway (npm, PyPI, Rust crates, and Docker) that sits in front of Claude Code, Codex, Cursor, or custom agents, logs per-session requests, tool calls, latency, cache hits, and USD spend, and enforces a **hard dollar budget** that refuses new requests once spent[^tokedex-gh]. In production, pairing session-level telemetry with a hard spend cutoff applies the same principle as [building bounded stop rules instead of assuming an autonomous loop will halt cleanly](/posts/when-cutting-power-isnt-safe/).

{{< figure class="fig" src="tokedex-harness-gap.png" alt="Grouped horizontal bar chart comparing Codex and Grok Build running GPT-6 Luna max across 322 tasks: $0.19 vs $0.28 per task, 89 vs 195 turns, 88 vs 207 tool calls, and 10.1M vs 13.6M tokens." caption="Diagram by research.revlev.org, from Artificial Analysis Coding Agent Index / Tokedex data (December 28, 2026)." >}}

**What this means for teams shipping agents:** Evaluate the model and harness as a single unit, log turns and tool calls per session, and enforce hard dollar and turn ceilings at the gateway so a chatty loop cannot silently burn your monthly budget.

---

[^unitree-x]: [@UnitreeRobotics on X](https://x.com/UnitreeRobotics/status/2137506962111955271) — Unitree Dex5-S open-source pen spinning and visual teleoperation announcement, December 28, 2026.
[^unitree-gh]: [unitreerobotics/unitree_dex5s_pen_spin on GitHub](https://github.com/unitreerobotics/unitree_dex5s_pen_spin) — BSD-3-Clause repository, README, pretrained checkpoint, and simulation/deployment code, checked December 29, 2026.
[^unitree-results]: [unitree_dex5s_pen_spin/docs/RESULTS.md on GitHub](https://github.com/unitreerobotics/unitree_dex5s_pen_spin/blob/main/docs/RESULTS.md) — simulation evaluation protocol and per-clip success table, checked December 29, 2026.
[^unitree-deploy]: [unitree_dex5s_pen_spin/docs/DEPLOYMENT.md on GitHub](https://github.com/unitreerobotics/unitree_dex5s_pen_spin/blob/main/docs/DEPLOYMENT.md) — 50 Hz real-robot DDS bring-up and perception dependencies, checked December 29, 2026.
[^unitree-teleop]: [unitreerobotics/unitree_dex5s_vision_teleop on GitHub](https://github.com/unitreerobotics/unitree_dex5s_vision_teleop) — monocular vision-based teleoperation repository for Dex5-S, checked December 29, 2026.
[^tibo-x]: [@thsottiaux on X](https://x.com/thsottiaux/status/2137718503365054966) — Tibo Sottiaux's thread on tokenizer divergence and task-level token efficiency, December 29, 2026.
[^skills-x]: [@thegreatest_sv on X](https://x.com/thegreatest_sv/status/2137192609034444922) — viral post summarizing the skills.sh LeaderboardCoup attack, December 27, 2026.
[^jfrog-coup]: [LeaderboardCoup — Massive skills.sh campaign uses 8,000+ "top rated" malicious skills to deliver a Windows infostealer](https://research.jfrog.com/post/leaderboardcoup-skills-sh-campaign-windows-infostealer/), Yair Benamou and David Cohen, JFrog Security Research, December 21, 2026 (updates through December 24, 2026).
[^vercel-sec]: [Security bulletin: Malicious agent skills listed on skills.sh](https://vercel.com/kb/bulletin/security-bulletin-malicious-agent-skills-listed-on-skills-sh), Vercel Security Team, December 21, 2026.
[^espa-x]: [@rohanpaul_ai on X](https://x.com/rohanpaul_ai/status/2136956471736926432) — viral summary of Peking University's ESPA 1.6T-parameter offloading paper, December 26, 2026.
[^espa-arxiv]: [ESPA: An Efficient and Secure Personal Assistant Powered by Trillion-Parameter Models on Consumer Devices](https://arxiv.org/abs/2612.29160), Zhixuan Liu et al., Peking University / Monash University / UCSB, arXiv:2612.29160v1, December 17, 2026.
[^aa-tokedex-x]: [@ArtificialAnlys on X](https://x.com/ArtificialAnlys/status/2137444847242117145) — Tokedex launch and GPT-6 Luna (max) Codex vs. Grok Build comparison on the Coding Agent Index, December 28, 2026.
[^tokedex-gh]: [ArtificialAnalysis/Tokedex on GitHub](https://github.com/ArtificialAnalysis/Tokedex) — MIT-licensed open-source LLM router and token management gateway, checked December 29, 2026.
[^escalation]: [`pydantic-ai-escalation`](https://github.com/teterevlev/pydantic-ai-escalation) — author's own open-source project on GitHub.
