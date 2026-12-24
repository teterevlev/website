---
title: "Custom AI agent development, with evals and safeguards from day one"
seo_title: "Custom AI Agent Development and Evaluation | Oleg Teterevlev"
description: "Custom AI agents and agentic workflows built to order, with validation, model routing, evals and monitoring. 15 years on failure-sensitive systems."
lead: "I design and build AI agents and agentic workflows to order: agents that call your tools and APIs, process documents and run multi-step tasks. Every agent ships with output validation, model routing, regression evals and monitoring, so you know when it works and what it costs."
terms: "Timeline and price on request."
---

## What goes wrong when AI agents reach production?

Most agents work in the demo. The trouble starts with real inputs, real volume and nobody watching.

- **The demo passed, production doesn't.** The agent was tuned on a handful of examples and breaks on the inputs real users send.
- **Wrong answers look right.** The output is well-formed, so nothing fails loudly, and errors surface only when a customer finds them.
- **Every request goes to the most expensive model.** Nobody measured which requests a cheaper model handles, so the bill grows with traffic.
- **Nobody can tell whether a change helped.** A new prompt or model version ships without regression tests, and old bugs come back.
- **The no-code prototype hit its limits.** It was quick to build, but hard to test, version and debug once the workflow got serious.
- **No one on the team has shipped an agent before.** Hiring takes months, and the first attempts teach the expensive lessons.

## What do you get with a custom AI agent?

An agent that does one job in your process reliably, and the tooling to show that it does.

- **A working agent, not a prototype.** It runs on your data and your tools, with the steps, rules and hand-offs to people that your process needs.
- **Checked outputs.** Each response is validated against a schema and your business rules. A failed check triggers a retry or a hand-off instead of a silent error.
- **Lower cost per request.** A cheaper model handles what it can, and a stronger one steps in only when validation fails. I built and open-sourced a library for this pattern, [pydantic-ai-escalation](/posts/escalating-on-validation-failure/).
- **Evals you can rerun.** Real test cases with expected results run on every change of prompt, model or code, so "better" is a measurement, not an impression.
- **Visibility.** Logs and traces for every step, so a failure shows up in monitoring before it shows up in a complaint.
- **A safe way to stop.** If a component goes silent, the system falls back to a defined safe state. That matters most for agents that act on real systems, and it's the subject of my [ROS 2 safety supervisor series](/posts/when-cutting-power-isnt-safe/).

{{< cta text="Have a process you want an agent to run? Send me a short message: what goes in, what should come out, and what a mistake costs you. I'll get back to you with how I'd approach it, a timeline and a price." >}}

## How does a custom build compare with the alternatives?

Each option fits a different situation. Here's where each one tends to fall short.

{{< plain-table headers="Option,Works well when,Where it falls short" >}}
No-code agent builders|You need a prototype or a simple linear flow|Hard to test, version and debug; little control over cost and model behaviour as the workflow grows
Hiring an in-house team|Agents are your core product for years to come|Months to hire, and the first agent is built while the team is still learning what fails
Freelancers and general dev shops|The task is small and fully specified|Often deliver the happy path; validation, evals and monitoring are extra or missing
**Custom build with me**|You need an agent that holds up in production without building a team first|One engineer, so I take on one focused system at a time rather than a large multi-team program
{{< /plain-table >}}

## How does a project work?

1. **You send a message on LinkedIn** describing the process, its inputs and outputs, and what a mistake costs.
2. **We scope it together.** I map the workflow, data and tools, and we agree on what "correct" means as a set of test cases.
3. **You get an estimate:** a timeline and a price for that scope.
4. **I build the agent with its evals:** tools, validators, model routing, regression tests and logging, in small steps you can review.
5. **It goes into your environment with documentation,** so your team can run and change it.

## Who builds your agent?

I'm Oleg Teterevlev, a software engineer focused on LLM-based and agentic systems that have to be reliable and cost-efficient in production. For 15 years I worked on systems where failure is expensive: power plants, drones, warehouse robots. I hold two master's degrees, in robotic systems and in control in technical systems, and I maintain the open-source library pydantic-ai-escalation.

{{< author-proof >}}

### Articles that show the approach

- [Cheap model first, stronger model when it matters](/posts/escalating-on-validation-failure/): retrying with the validation error and escalating in Pydantic AI, and the production traps the tests caught.
- [A ROS 2 safety supervisor that listens for silence](/posts/when-cutting-power-isnt-safe/) and [part 2, graded stop and the drone case](/posts/when-cutting-power-isnt-safe-part-2/): how to detect a failed component and choose a safe way to stop.
- [How AI read Napoleon's 1809 cipher, and how we checked it](/posts/how-ai-read-napoleons-1809-cipher/): an independent offline check of a published AI result.
- [What is a PID controller?](/posts/pid-controller-raspberry-pi/): feedback control explained on a Raspberry Pi fan, with a one-hour trace.
- [Wave a hand, five minutes. Pick up a ball, infinity](/posts/wave-vs-grasp/): why grasping is so much harder for a robot than waving.

## Frequently asked questions

**What is a custom AI agent?** An AI agent is a program built around a language model that carries out steps on its own: it calls tools and APIs, reads documents, makes decisions within rules you set, and hands a case to a person when it can't finish it. A custom agent is built around your process, data and systems, instead of being a general-purpose chat assistant.

**How much does custom AI agent development cost?** It depends on the scope: how many steps and tools are involved, how strict the checks must be, and where the agent runs. Timeline and price are on request. Send a short description on LinkedIn and I'll reply with an estimate.

**How do you evaluate an AI agent?** With real cases. Before building, we collect inputs together with the results you expect. They become a test set that runs on every change of prompt, model or code, alongside schema and rule checks on each output and monitoring in production.

**Can you improve an AI agent we already have?** Yes. I can add validation, evals and monitoring to an existing agent, find where it fails or overspends, and work on the fixes.

**Which models and frameworks do you use?** Usually Python with Pydantic AI, MCP for access to tools, and the LLM APIs that fit your cost, latency and data requirements. Choosing models is part of the design: routing sends each request to the cheapest model that handles it well.

**Do you build agents for robotics and hardware?** Yes. I work with ROS 2 and MAVLink, and an agent that acts on a physical system gets the same treatment as any safety-critical component: a defined safe state and a tested way to reach it.

**How do I start?** Send me a message on LinkedIn with the process you want an agent to run, what goes in and out, and what a mistake costs. That's enough for a first answer.

## Ready to talk about your agent?

{{< cta text="Tell me about the process you want to automate. Timeline and price on request." button="Message me on LinkedIn" >}}
