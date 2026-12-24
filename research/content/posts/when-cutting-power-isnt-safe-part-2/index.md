---
title: "When cutting power isn't safe, part 2: graded stop, lifecycle and the drone case"
date: 2026-09-30T12:00:00-03:00
lastmod: 2026-12-24
draft: false
image: cover.jpg
image_alt: "A ground robot and a drone with a cut power cable and charging pad"
description: "How a ROS 2 safety supervisor stops a robot: a graded stop, lifecycle transitions, and why a drone needs a bounded descent instead of a power cut."
summary: "On a ground robot, cutting power is a safe default. On a drone it's a free fall. Part 2 of two: how the ROS 2 safety supervisor chooses a stop by which layer went silent, why lifecycle deactivate must command a safe state, how the same code runs on a UAV with a different safe value, and a hardware fallback that takes over the propulsion signal for a bounded descent."
card_summary: "Part 2: how the ROS 2 safety supervisor stops a robot, and why on a drone a hardware fallback takes over the propulsion signal for a bounded descent instead of cutting power."
---

{{< theme-cover light="cover.jpg" dark="cover-dark.jpg" alt="A ground robot and a drone with a cut power cable and charging pad" >}}

**In short:** The safety supervisor chooses the stop by *which layer went silent*: a silent soft-class node gets a lifecycle deactivate, a silent hard-class node gets a platform safe stop, and a silent supervisor hands over to an independent hardware watchdog. What "safe stop" means is configuration. On a ground robot it removes power from the drive stage; on a drone that would be a free fall, so the same executable gets a different `safe_command`, and the watchdog takes over the propulsion signal to command a fixed offset below hover thrust: a bounded descent.

**Key points:**

- Only the supervisor issues lifecycle transitions, and nothing re-activates automatically.
- `on_deactivate` must *command* a safe state and clear the setpoint, not just stop sending commands.
- Put the safe value in configuration, never in source: a copied bridge with a hard-coded zero would cut thrust in flight.
- Make every switch default to the platform's safe state: a pull-down on EN for a ground robot, a multiplexer that falls back to a hover-offset descent for a UAV.
- Kill nodes with SIGKILL in tests, and validate the hardware fallback on a bench, not in software.

This is part 2 of two. [Part 1](/posts/when-cutting-power-isnt-safe/) covers detection: heartbeat silence, thresholds and criticality classes.

{{< update date="24 December 2026" >}}
This part was split out of the original article, now [part 1](/posts/when-cutting-power-isnt-safe/), and got a short answer, question headings, a limits section and an FAQ. The facts, numbers and code are unchanged.
{{< /update >}}

## How does the supervisor decide how hard to stop?

The stop path is graded, and the grade is chosen by *which layer went silent*, because that determines what can still be trusted. Here's the same logic on the ground robot, now with a work light on an informational bridge — and a decision for you to make:

{{< demo src="graded-stop-demo.html.txt" >}}

| Trigger | Response | Precondition |
|---|---|---|
| Soft-class node silent | Lifecycle deactivate of the affected subsystem; the lower layer holds a safe state. | The layer below is confirmed alive by its own heartbeat. |
| Hard-class node silent | Platform safe stop, executed by the supervisor. | The supervisor itself is alive. |
| Supervisor silent | The hardware layer executes its pre-programmed fallback. | None — the entire software stack is assumed untrustworthy. |

### Only the supervisor issues transitions

Lifecycle transitions are ordinary ROS 2 services, so by default any node that knows the service name can trigger them. Without arbitration, a perception node could activate an actuator subsystem behind the supervisor's back.

So functional modules never call `change_state` on managed nodes directly. They submit requests to the supervisor, which checks them against the current safety state and issues the transition itself — the same pattern as the Nav2 lifecycle manager[^nav2]. Where enforcement matters more than convention, SROS 2[^sros2] permissions restrict which participants may call the transition services at all, turning "must not" into "cannot".

Those permissions come from one DDS-Security plugin, Access Control, which governs who may call a service or publish to a topic. It says nothing about *Authentication*, the separate plugin that verifies a participant is who it claims to be. Without it, Access Control enforces rules on an identity nothing has checked, and a compromised participant could forge a heartbeat under another node's name. SROS 2 packages both; only Access Control is configured here, and that gap should be closed before anything flies.

### No automatic re-activation

A node that deactivated itself after repeated faults doesn't try to come back on a timer. Nothing has shown that the fault is cleared, and a retry loop burns attention and log volume at exactly the worst moment. Re-activation is an explicit decision by the supervisor or an operator, made with knowledge the failing node doesn't have.

## Why must every node be a managed lifecycle node?

Making every node a managed node is what lets the safety architecture command state changes at all. A managed node separates acquiring resources from acting on them — `on_configure` allocates and connects, `on_activate` starts doing things — so a subsystem can be held ready-but-inert, stopped and restarted without repeating expensive initialisation.

{{< figure-svg src="fig4-lifecycle.svg" caption="The heartbeat spans configure to cleanup: every state in which the process is alive is observable." >}}

| Transition | Safety role |
|---|---|
| `on_configure` | Acquire hardware handles, establish links, start the heartbeat. A failure here prevents ever reaching active. |
| `on_activate` | Start the control cycle. The node was already observable before this point. |
| `on_deactivate` | Stop the control cycle and command the locally safe state — the soft-stop path, an ordered shutdown. |
| `on_cleanup` | Release hardware resources and stop the heartbeat. Not part of an emergency response. |

A lifecycle deactivate is cooperative: it assumes a live process receives the request and reports success. That makes it the right mechanism for an ordered stop and the wrong one when nothing is left to receive the request — that case belongs to the hardware layer alone.

`on_deactivate` has to *command* a safe state, not just stop sending commands. A mechanism left at its last commanded value isn't safe, it's arbitrary. What "safe" means is per device: a payload actuator retracts to a stowed pose; a gripper holds rather than releases if dropping the load is worse than keeping it.

```python
self.send_command(self.safe_command)
self.desired_command = self.safe_command
self.destroy_timer(self.write_timer)
```

Clearing the setpoint matters as much as sending the command. Otherwise the safe value only holds until the next write-cycle tick, and re-activation would resume from whatever was requested before the fault.

The heartbeat timer is deliberately left alone here — created at configure, released at cleanup, alive in every state where the process is. A deactivated node must keep asserting liveness, or an ordered stop would look like a crash; a configured node must report before activation, or the readiness gate has nothing to check.

## Why is cutting power unsafe on a drone?

Everything so far is platform-independent. The action bound to the hard class isn't.

On a ground robot, "remove power from the drive stage" is a sound default: the vehicle decelerates and stops, a short coast at worst. It doesn't even need a contactor on the high-current line. The stop signal pulls the EN pin of the drive-stage power supply low — a logic-level signal, no arc to suppress — and with a pull-down on EN, a stop line that goes dead reads as "off" too. The default state of the switch *is* the platform's safe state.

On an aerial platform the assumption inverts. Removing power from propulsion in flight isn't a stop, it's an uncontrolled descent. "Hard" still means nobody is left to delegate to, but the action it maps to becomes "terminate the flight as safely as possible", not "cease actuation".

## Why is the drone's propulsion bridge the same code as the ground robot's?

The separation isn't rhetorical. In the reference implementation, the ground robot's drive bridge and the drone's propulsion bridge are the same executable; everything that differs is configuration:

```yaml
# drive.yaml (ground robot)
safe_command: 0.0

# propulsion.yaml (UAV)
safe_command: 0.42
```

Had the safe value been written into source as a literal zero, the propulsion bridge would most likely have been created by copying the drive bridge — and would have inherited a command that cuts thrust in flight.

## How do criticality classes map to actions on an aerial platform?

| Node | Class | Action on timeout |
|---|---|---|
| Flight controller bridge | hard | Controlled descent; power removal is never the in-flight response. |
| State estimator / IMU | hard | Controlled descent — no stabilisation without state feedback. |
| Ground control link | hard | Autonomous return-to-home; a known, survivable condition. |
| Battery monitor (critical) | hard | Immediate landing while reserve energy remains. |
| Actuator bridge (payload) | soft | Safe pose autonomously; the flight loop is informed, not interrupted. |
| Diagnostics aggregator | informational | Logged only. |

## What should a drone do when a payload actuator fails?

The payload actuator has moderate influence on stability: enough that its state matters to the flight loop, not enough that its failure alone is an emergency. That produces a two-part response, separated in time and place.

Locally and immediately, the actuator node drives the mechanism to its safe pose without waiting for a decision from above — waiting would leave the mechanism indeterminate longer than necessary, and the local node is the only thing that can act within one control cycle.

Upward, the actuator reports degradation as *status*, not as a command. The flight loop isn't obliged to abort on that alone; it might fly less aggressively, shorten the mission or return home early. If the payload were critical to stability rather than merely influential, the same status would map to an immediate landing. The mechanism is identical either way; only the policy differs — which is the separation this whole architecture is built around.

## How does the hardware fallback keep the drone from falling?

The watchdog runs on a dedicated microcontroller with its own regulator. It draws from the main battery but is electrically isolated from the companion computer's supply rail. That's partial independence: it protects against brownouts from other loads and against software crashes on the main computer, but not against losing the battery itself — that case is handled by voltage monitoring and a pre-emptive return-to-home. A fully independent second battery would cover it, at a mass cost the platform pays on every flight.

### Why must the fallback take over the propulsion signal?

The fallback controller has to actively take over the propulsion command path. If it simply fell silent along with the flight controller, most ESCs would apply their own signal-loss behaviour — typically motor shutdown, the exact outcome being avoided.

So a PWM multiplexer sits between the flight controller and the ESCs, passing the flight controller's signal through unchanged in normal operation. On watchdog timeout, the microcontroller drives the select line and generates the command itself. The switched signal is low-current, so this is a small analogue switch — none of the arc problems of switching the propulsion supply.

The multiplexer is itself a single point of failure, introduced by solving the supervisor's. Stuck in passthrough, it defeats the takeover entirely; stuck in fallback, it forces a nuisance descent with a healthy flight controller — the safer of the two failures. So the switch defaults to fallback when there's no valid select signal, rather than requiring one to be asserted. It's the same rule as the EN pull-down on the ground robot, applied to a platform with a different safe state.

### What does the fallback command instead of zero thrust?

It's open-loop by necessity: if the state estimator has gone silent, no attitude or altitude feedback can be trusted. And it doesn't command zero thrust — zero thrust is free fall. It commands a fixed offset below hover thrust, producing a bounded descent instead of an uncontrolled one. The offset is a calibration parameter of the specific airframe (mass, propellers, battery state); the real design decision is the reference point — hover thrust rather than zero — not the number.

### Why does the manual E-STOP command zero thrust?

The watchdog answers "the software went silent". A physical stop button answers a different question — "someone wants this stopped now, whatever the software thinks" — because an operator may need to stop a perfectly responsive system. So it's a separate input, wired straight to the multiplexer select line and OR-ed with the watchdog output, with no software or firmware in between. A button that only *informs* software of intent inherits every failure mode of that software.

Unlike the watchdog path, the button commands zero thrust, not the hover offset. That isn't a contradiction. The button is on the airframe, so nobody can physically press it in flight: it's only reachable on the ground or on a test bench. And if someone is reaching for it, a person is within arm's length of spinning propellers — a more serious situation than anything the software was doing. On the ground, zero thrust *is* the safe state. The same drone has two safe states, and which one applies depends on where it is — which is the point of keeping criticality and action apart.

## How do you test a safety supervisor?

A safety supervisor that has only been reviewed hasn't been tested, and testing it is a subject of its own. A few points that shape how it's done:

- **Kill with SIGKILL, not SIGINT.** A node stopped with SIGINT runs its shutdown path and may still report. SIGKILL leaves the supervisor with nothing but silence — the exact condition the mechanism exists to detect. Detection latency is then *measured* across repeated runs, not asserted once.
- **The hardware fallback can't be validated in software.** It needs a bench rig with propulsion replaced by instrumented loads, the companion computer powered down, and the multiplexer switchover measured directly.
- **Some things testing can't establish.** A bench confirms that the fallback produces the configured hover offset; it can't confirm the offset is right for the airframe. That's a flight-test activity, and treating it as covered would be false assurance.
- **The last line of defence shouldn't change by accident.** The fallback firmware is built separately, shares no toolchain with what it guards, and is updated through a deliberately inconvenient procedure.

And the likeliest real-world failure of this architecture isn't in the design at all. It's a deployment mistake: a renamed topic that silently drops a node out of monitoring — indistinguishable from a monitor with nothing to report. How to test for that, and for everything above, deserves a separate post.

## What is still open?

- **Authentication.** Only SROS 2 Access Control is configured. Without Authentication, a compromised participant could forge a heartbeat under another node's name; that gap should be closed before anything flies.
- **Losing the battery.** The watchdog draws from the main battery, so its independence is partial; that case is handled by voltage monitoring and a pre-emptive return-to-home.
- **The right hover offset.** A bench confirms the configured offset; only flight tests can confirm it's right for the airframe.
- **Wrong-but-live answers.** A single-channel design can't catch a node producing plausible garbage; [part 1](/posts/when-cutting-power-isnt-safe/) explains why that needs redundancy with voting.

## FAQ

**Why not just cut power to the motors when the software fails?** In flight, removing propulsion power isn't a stop, it's an uncontrolled descent. The fallback commands a fixed offset below hover thrust instead.

**What happens if the watchdog simply goes silent along with the flight controller?** Most ESCs would apply their own signal-loss behaviour, typically motor shutdown. That's why the watchdog actively takes over the command path through the multiplexer.

**Is the fallback descent closed-loop?** No. It's open-loop by necessity: if the state estimator has gone silent, no attitude or altitude feedback can be trusted.

**Why does the E-STOP button cut thrust when the watchdog doesn't?** The button is on the airframe, so it's only reachable on the ground or on a bench, and someone reaching for it is within arm's length of spinning propellers. On the ground, zero thrust is the safe state.

**Does a node come back by itself after it shut down on repeated faults?** No. Re-activation is an explicit decision by the supervisor or an operator.

[^nav2]: [Lifecycle Manager](https://docs.nav2.org/configuration/packages/configuring-lifecycle.html) — Nav2 documentation.
[^sros2]: [Introducing ROS 2 security](https://docs.ros.org/en/humble/Tutorials/Advanced/Security/Introducing-ros2-security.html) — ROS 2 Humble documentation.
