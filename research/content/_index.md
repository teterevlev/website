---
title: "Custom AI agent development, starting with a free review of your process"
seo_title: "Custom AI Agent Development and Evaluation | Oleg Teterevlev"
description: "Custom AI agents built to order, with validation, evals and monitoring. Start with a free written review of the manual process you want to automate."
lead: "Find out whether an AI agent can take over a manual process in your team: what it would cost per month and where it would fail. Describe the process, and you get a written review back. Free, and no call needed unless you want one."
request: "To ask for a review, message me on LinkedIn with the word **REVIEW**, or with your answer to the first question: *What work do people on your team do by hand today?*"
second_opinion: "Already have an agent that works in the demo and breaks on real data?"
terms: "Building the agent itself: timeline and price on request."
---

## What goes wrong when AI agents reach production?

Most agents work in the demo. The trouble starts with real inputs, real volume and nobody watching.

- **The demo passed, production doesn't.** The agent was tuned on a handful of examples and breaks on the inputs real users send.
- **Wrong answers look right.** The output is well-formed, so nothing fails loudly, and errors surface only when a customer finds them.
- **Every request goes to the most expensive model.** Nobody measured which requests a cheaper model handles, so the bill grows with traffic.
- **Nobody can tell whether a change helped.** A new prompt or model version ships without regression tests, and old bugs come back.
- **The no-code prototype hit its limits.** It was quick to build, but hard to test, version and debug once the workflow got serious.
- **No one on the team has shipped an agent before.** Hiring takes months, and the first attempts teach the expensive lessons.

## What's in the free review?

You describe the process; I send back a short written answer to the questions that decide whether an agent is worth building.

- **Can an agent do it?** Which parts of the process an agent can take over, and which should stay with people.
- **What will the models cost?** A rough estimate of the monthly model bill at your volume, with a cheaper model handling what it can.
- **Where would it fail?** The inputs and cases where an agent is likely to make mistakes, and how those mistakes would be caught.
- **What is the first step?** The smallest piece worth trying first, so you can see results before committing to a full build.

If you already have an agent, the review works the same way: what causes the errors or the cost, what to change first, and whether it is worth rebuilding.

{{< cta text="Message me on LinkedIn with the word **REVIEW**, or answer the first question: what work do people on your team do by hand today?" button="Get my process reviewed" >}}

## What do you get with a custom AI agent?

An agent that does one job in your process reliably, and the tooling to show that it does.

- **A working agent, not a prototype.** It runs on your data and your tools, with the steps, rules and hand-offs to people that your process needs.
- **Checked outputs.** Each response is validated against a schema and your business rules. A failed check triggers a retry or a hand-off instead of a silent error.
- **Lower cost per request.** A cheaper model handles what it can, and a stronger one steps in only when validation fails. I built and open-sourced a library for this pattern, [pydantic-ai-escalation](/posts/escalating-on-validation-failure/).
- **Evals you can rerun.** Real test cases with expected results run on every change of prompt, model or code, so "better" is a measurement, not an impression.
- **Visibility.** Logs and traces for every step, so a failure shows up in monitoring before it shows up in a complaint.
- **A safe way to stop.** If a component goes silent, the system falls back to a defined safe state. That matters most for agents that act on real systems, and it's the subject of my [ROS 2 safety supervisor series](/posts/when-cutting-power-isnt-safe/).

## How does a custom build compare with the alternatives?

Each option fits a different situation. Here's where each one tends to fall short.

{{< plain-table headers="Option,Works well when,Where it falls short" >}}
No-code agent builders|You need a prototype or a simple linear flow|Hard to test, version and debug; little control over cost and model behaviour as the workflow grows
Hiring an in-house team|Agents are your core product for years to come|Months to hire, and the first agent is built while the team is still learning what fails
Freelancers and general dev shops|The task is small and fully specified|Often deliver the happy path; validation, evals and monitoring are extra or missing
**Custom build with me**|You need an agent that holds up in production without building a team first|One engineer, so I take on one focused system at a time rather than a large multi-team program
{{< /plain-table >}}

## How does a project work?

1. **You message me on LinkedIn** with the word REVIEW, or with your answer to "What work do people on your team do by hand today?"
2. **I ask a few short questions** about volume, where the data lives and what a mistake costs you.
3. **You get the free written review:** whether an agent can do it, rough monthly model costs, where it would fail and the first step.
4. **If you want to go ahead, we scope the build together.** We agree on what "correct" means as a set of test cases, and you get a timeline and a price.
5. **I build the agent with its evals:** tools, validators, model routing, regression tests and logging, in small steps you can review.
6. **It goes into your environment with documentation,** so your team can run and change it.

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

**How much does custom AI agent development cost?** The first review is free. The build depends on the scope: how many steps and tools are involved, how strict the checks must be, and where the agent runs. Timeline and price for the build are on request, after the review.

**How do you evaluate an AI agent?** With real cases. Before building, we collect inputs together with the results you expect. They become a test set that runs on every change of prompt, model or code, alongside schema and rule checks on each output and monitoring in production.

**Can you improve an AI agent we already have?** Yes. I can add validation, evals and monitoring to an existing agent, find where it fails or overspends, and work on the fixes. It starts with the same free written review.

**Which models and frameworks do you use?** Usually Python with Pydantic AI, MCP for access to tools, and the LLM APIs that fit your cost, latency and data requirements. Choosing models is part of the design: routing sends each request to the cheapest model that handles it well.

**Do you build agents for robotics and hardware?** Yes. I work with ROS 2 and MAVLink, and an agent that acts on a physical system gets the same treatment as any safety-critical component: a defined safe state and a tested way to reach it.

**What do I get in the free review?** A written answer on whether an agent can take over the process, which parts stay with people, a rough estimate of monthly model costs, where it would fail and the first step to try. No call is needed unless you want one.

**How do I start?** Message me on LinkedIn with the word REVIEW, or with your answer to the first question: what work do people on your team do by hand today? I'll follow up with a few short questions.

## Ready to find out if an agent fits your process?

{{< cta text="Message me on LinkedIn with the word **REVIEW** and get a free written review of the process you want to automate." button="Get my process reviewed" >}}
