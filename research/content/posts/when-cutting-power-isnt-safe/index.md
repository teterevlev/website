---
title: "When cutting power isn't safe, part 1: a ROS 2 safety supervisor that listens for silence"
date: 2026-09-30
lastmod: 2026-12-24
draft: false
image: cover.jpg
image_alt: "A ground robot and a drone with a cut power cable and charging pad"
description: "How a ROS 2 safety supervisor detects a failed node by heartbeat silence, sets thresholds from physics and classifies nodes by who can still stop the hardware."
summary: "Most robot safety designs quietly assume that removing power is a safe default. On a ground robot it is. On a drone it's a free fall. Part 1 of two: how a ROS 2 safety supervisor detects failure by heartbeat silence measured in its own clock, why thresholds come from physics rather than the publish rate, and how criticality classes keep what must stop separate from how to stop it."
card_summary: "On a ground robot, cutting power is a safe default; on a drone it's a free fall. Part 1: how a ROS 2 safety supervisor detects a silent node and decides what must stop."
---

{{< theme-cover light="cover.jpg" dark="cover-dark.jpg" alt="A ground robot and a drone with a cut power cable and charging pad" >}}

**In short:** A ROS 2 safety supervisor should detect a failed node by the *absence* of its heartbeat, measured in the supervisor's own clock, because a failing node can't be trusted to report its own failure. Thresholds come from how much damage can happen in the interval, not from the publish rate. Each node gets a criticality class that answers one question: if it goes silent, is anyone else left to stop the hardware safely? On the reference ground robot, the software path from last-known-good to a safe command on the bus takes roughly 200 ms, and detection dominates it.

**Key points:**

- Build detection on silence, measured in the observer's clock. A failing node can't be trusted to tell you it's failing.
- Push heartbeats on a topic; don't request them through a service, which a hung node can accept and never answer.
- Derive thresholds from physical consequence: 100–200 ms for actuator-facing bridges, 5 s for logging.
- Treat a node that has never reported as a readiness gate, not as healthy.
- Classify nodes by one question, *is anyone else left to stop the hardware?*, and keep that classification separate from the action it triggers.

This is part 1 of two. [Part 2](/posts/when-cutting-power-isnt-safe-part-2/) covers how the supervisor stops the robot: the graded stop, lifecycle transitions, the drone case where cutting power is the one thing it must not do, and testing.

{{< update date="24 December 2026" >}}
The original article was split in two: the stop path, the UAV case and testing moved to [part 2](/posts/when-cutting-power-isnt-safe-part-2/). This part also got a short answer, question headings, a limits section and an FAQ. The facts, numbers and code are unchanged.
{{< /update >}}

## What should a robot do when one of its nodes goes silent?

Most robot safety designs rest on an assumption nobody writes down: when in doubt, cut the power. On a ground robot that's a sound default — the wheels stop turning, the vehicle coasts to a halt. On a drone, the same decision is a free fall.

I've written firmware for power-plant measurement modules and warehouse robots, and control software for UAVs. In all of them the interesting question was never *whether* something fails, but what the machine does in the few hundred milliseconds after. This post describes a safety supervisor for a ROS 2 robot built around that question, and then puts it on an aerial platform — the case that breaks the power-off assumption and shows which parts of the design were really platform-independent.

Try it before reading on: the same bridge goes silent on two robots, and you decide what "safe" means for the second one.

{{< demo src="safe-stop-demo.html.txt" >}}

## What principles does the safety supervisor follow?

- **Silence is the signal.** A failing node can't be trusted to report its own failure. Detection is built on the *absence* of an expected heartbeat, not on the arrival of an error message.
- **The producer of a status doesn't decide its consequences.** A node reports what it observes; the supervisor decides what the system does about it.
- **Criticality and action are separate axes.** "Hard" means there's no one left to delegate a safe stop to. It does not, by itself, mean "cut power" — the action bound to a class is platform-specific.
- **Protection layers are independent.** A watchdog must not be able to die from the same cause as the thing it watches.
- **No automatic recovery.** A component that shut itself down after repeated faults stays down until an external authority brings it back.

The setting: ROS 2 Humble with Fast DDS, every node a lifecycle (managed) node[^lifecycle], heartbeats at 10–50 Hz, and a system requirement to detect a silent node within 500 ms. There's an independent watchdog microcontroller that shares no clock with the companion computer, and a hardware emergency stop. Safety has priority over every other subsystem — no functional module may override a safety decision.

## How many protection layers does it need, and who watches the watchman?

The architecture has three layers, each independent of the ones above it, so the failure of a higher layer doesn't disable the one below.

| Layer | Implemented as | Responsibility |
|---|---|---|
| Node | Logic inside each managed node | Detects its own faults, escalates status, shuts itself into a locally safe state on repeated failures. |
| System | Dedicated safety supervisor node | Aggregates heartbeats and diagnostics, holds the criticality policy, decides whether and how to stop the system. |
| Hardware | Independent microcontroller | Watches the supervisor itself. Own regulator, no ROS 2, minimal firmware. Acts when the software stack has stopped responding. |

The node level is the fastest and most specific: it knows what its own hardware is doing and can act within one control cycle. The system level is the only place with a whole-system view, and the only place allowed to order a system-wide stop. The hardware level answers the one question the software layers can't answer about themselves: is the supervisor still alive?

{{< figure-svg src="fig1-safety-tree.svg" caption="Leaf colour is the criticality class, height is the protection layer. The dashed line is the path the hardware layer takes when the supervisor goes silent." >}}

The supervisor is a single point of failure by construction, so it's kept minimal — policy evaluation and timers only, no planning, no perception. It sends its own heartbeat to the hardware layer, which doesn't interpret it at all: it only measures the interval, and if the heartbeat stops, it falls back to a pre-programmed profile with no ROS 2 input.

## Why detect a failed node by silence?

### Pushed on a topic, not requested through a service

The heartbeat is something a node *pushes* on a topic, not something the supervisor *asks for* through a service. The closest everyday analogue is the systemd watchdog: a service with `WatchdogSec=` has to keep sending `WATCHDOG=1` via `sd_notify()`, and systemd acts when the notifications stop[^systemd]. A Kubernetes liveness probe is the opposite shape — the kubelet sends a request and waits for an answer[^k8s] — and that request/response shape is exactly what this design avoids.

A request can reach a hung node that accepts it and never answers. A pushed message has no such failure mode: a node that has stopped executing simply stops publishing, any number of observers can listen without coordinating with each other or with the node, and silence becomes directly measurable. The supervisor tracks the time since the last message and compares it with a per-node threshold — the one mechanism that still works on a node that can no longer report anything.

A service-based check also carries a concrete trap. A synchronous service call made from inside a callback on a single-threaded executor deadlocks: the executor can't process the response while it's blocked waiting for it. The fix is a reentrant callback group or a dedicated caller node. A topic sidesteps the whole class of problem.

DDS has two lower-level mechanisms that overlap with this, Liveliness QoS and Deadline QoS[^qos], and neither replaces the heartbeat. Liveliness is a property of the DDS writer, not of the application logic above it: a wedged callback thread can keep asserting liveness while doing no useful work. Deadline QoS is used, but as a refinement on the *command* topic — reliable, with the deadline contracted to the write-cycle period and missed deadlines folded into diagnostics:

```python
command_qos = QoSProfile(
    depth=10, reliability=ReliabilityPolicy.RELIABLE,
    deadline=Duration(seconds=1.0 / self.write_rate_hz),
)
```

The heartbeat topic itself stays best-effort with depth 1, so a transport hiccup is absorbed by the polling window instead of being retried into extra delay.

ROS also has its own two-way liveness package, `bond_core`[^bond]. It would remove some hand-rolled plumbing and add something this design lacks — a node noticing that the *supervisor* has disappeared. But it couples detection to response, which this architecture deliberately keeps apart, and it's built for pairwise connections rather than one supervisor watching many nodes against a shared policy. In a production stack, reusing it is a reasonable call; here, the smaller explicit mechanism makes the design easier to see.

### Measured in the observer's clock

The heartbeat carries the node's lifecycle state and a coarse self-assessed health level. Liveness, though, is measured in the *observer's* clock: the supervisor records when each heartbeat arrives and compares the elapsed time against the threshold.

That's the opposite of the rule for diagnostic data. The freshness of a measurement is a property of when it was taken, so a diagnostic sample carries a publisher timestamp. Liveness is a property of the observer — how long has *this* monitor gone without hearing from a node? — and answering it in the observer's clock makes detection immune to clock skew. That matters here, because the watchdog microcontroller has no synchronised clock at all.

The price is that a slow sender and a slow transport look the same at this level. For the safety decision they mean the same thing, so telling them apart is left to diagnostics, which do carry timestamps. Detailed diagnostics travel separately on `/diagnostics` as `diagnostic_msgs/DiagnosticArray`; the heartbeat stays small and fixed-cost, so its publication is never delayed by a node busy assembling a large status report.

### Thresholds come from physics, not from the publish rate

Thresholds are per node class and derived from physical consequence. The question isn't how many messages were missed, but how much damage can happen in the interval.

| Node class | Threshold | Rationale |
|---|---|---|
| Actuator-facing bridges | 100–200 ms | Bounded by how far an uncommanded mechanism can travel before intervention. |
| State estimation, sensors | 200 ms | Set by the control loop's own stability margin. |
| Planning, navigation | 500 ms | A lower layer can hold a safe state, but this node is still in the safety chain. |
| Diagnostics, logging | 5 s | In no actuation path — a deliberate deviation. |

Every class that takes part in executing or informing a safe stop meets the 500 ms requirement. Diagnostics is the exception on purpose: it sits in no actuation path, its silence doesn't reduce the system's ability to stop, and a 500 ms bound on a 1–10 Hz reporting channel would only produce false alarms with no safety content.

I use a time-based threshold rather than a consecutive-miss counter. A counter mixes two variables — publish rate and tolerable outage — so two nodes with the same "three misses" rule but different rates end up with different real exposure, and the rule silently changes meaning whenever someone retunes a rate. The same logic appears at the node level, where a bridge deactivates itself once its last successful write is too old:

```python
age_s = (self.get_clock().now() - self.last_success_time).nanoseconds / 1e9
if age_s >= self.fault_timeout_s:
    self.trigger_deactivate()
```

The supervisor's own polling rate isn't independent of the thresholds either. Worst-case detection latency is the threshold plus one polling interval, so the polling period is derived from the tightest threshold in the loaded policy rather than fixed:

```python
tightest_ms = min(c['heartbeat_timeout_ms'] for c in self.policy.values())
check_period_s = (tightest_ms / POLLING_MARGIN) / 1000.0
self.create_timer(check_period_s, self.check_liveness)
```

Every number above holds only if that timer actually fires on schedule. The reference implementation is plain `rclpy` on a general-purpose scheduler — no core pinning, no elevated priority — so a GC pause or a burst of callbacks could delay a poll. The hardware watchdog confirms that the supervisor is *alive*, not that its loop is keeping pace: a supervisor that is scheduled but consistently late would keep heartbeating to the hardware while quietly missing its own detection bounds. On a real platform this is the first place I'd spend real-time effort.

### STALE is not ERROR, and "never heard from" is not healthy

The supervisor keeps the last known state of every node. A node that stops publishing is marked STALE once its threshold elapses. STALE is different from ERROR: ERROR is self-reported by a node that is still running and has found a problem; STALE is inferred from silence. ERROR means the reporting path is intact. STALE means it isn't — and only STALE implies the node could be in an arbitrary state.

```python
if criticality == 'hard':
    self.get_logger().error(msg)
elif criticality == 'soft':
    self.get_logger().warn(msg)
else:
    self.get_logger().info(msg)
del self.last_seen[node_name]
```

The `del` matters as much as the log level. Once a node is reported STALE, it's dropped from `last_seen` instead of keeping an expired timestamp, so the next poll doesn't re-escalate the same silence; the node simply reads as never-seen until its next heartbeat.

A node that has *never* published can't be judged by a timeout — there's no interval to measure. Treating that as benign would make a renamed, misconfigured or crashed-on-startup node indistinguishable from a healthy one. Silence from a node that never reported isn't missing information; it *is* the information, and it's handled as a readiness gate:

```python
missing = [n for n in self.required if n not in self.last_seen]
self.armed = not missing
```

`self.required` holds only the hard- and soft-class nodes. Requiring every node in the policy would let a failed logger ground the machine — collapsing the classification exactly where it's most useful. The gate demands the nodes that can execute or inform a safe stop, and no others. For the gate to work, the heartbeat must start at *configure*, not at *activate*: a node that only reports once it's active can't be checked before arming.

## Why is the safety policy configuration, not code?

The mapping from node to criticality is loaded by the supervisor at startup and evaluated at runtime. Adding a node or retuning a threshold doesn't touch the supervisor:

```yaml
safety_policy:
  nodes:
    can_bridge:
      criticality: hard
      heartbeat_timeout_ms: 150
      on_timeout: platform_safe_stop

    led_bridge:
      criticality: informational
      heartbeat_timeout_ms: 5000
      on_timeout: log_only
```

### What "criticality" actually measures

Criticality isn't a measure of how important a node feels. It answers one question: *if this node stops responding, is there another live component that can execute a safe stop on its behalf?*

- **Hard** — no. The node is the last link to the physical mechanism; there's nothing below it to delegate to. Requires the platform-level safe stop.
- **Soft** — yes. A lower layer is still running and can be commanded into a safe state.
- **Informational** — in no actuation path. Loss is reported and logged; the system keeps working.

That's why an actuator bridge is hard while a planner is soft, even though the planner is more complex and more central to the mission: a failed planner leaves an intact chain of control below it, a failed bridge doesn't.

This is a severity classification, not a probability one — *what* happens, not *how likely* — and it plays the same role as the severity axis of a formal risk assessment (ISO 12100, ISO 13849[^iso], or the severity column of an FMEA). A full assessment would also rate likelihood and detectability per node; what's here is the severity axis alone.

## How long does it take from silence to a safe command?

Detection is only part of the story. The number that matters is the time from the physical event to the actuator reaching a safe state:

| Stage | Bound | Source |
|---|---|---|
| Detection (heartbeat silence → STALE) | ≤ 180 ms | 150 ms threshold + one 30 ms poll (`POLLING_MARGIN = 5`) |
| Classification and dispatch | < 1 ms | In-process function call |
| Command transport to actuator (CAN write cycle) | 20 ms | `1 / write_rate_hz` at 50 Hz |
| Actuator physical response | device-dependent | not modelled |

Summed, the software side takes roughly 200 ms from last-known-good to a safe command on the bus, and detection dominates it — which is why the thresholds get the attention, not transport or dispatch, which are an order of magnitude smaller.

The last row is left unmodelled on purpose rather than filled with a placeholder. How long an actuator takes to physically reach its safe state depends on its mechanics — inertia, bandwidth, travel — and is a per-device parameter (the drone's hover offset in [part 2](/posts/when-cutting-power-isnt-safe-part-2/) is one instance), not a constant. A made-up end-to-end total would be less useful than naming what's excluded.

## What can't a heartbeat detect?

- **Wrong-but-live answers.** Every mitigation here is single-channel: one supervisor, one estimator, one watchdog. A node producing plausible garbage still passes a liveness check. Catching that needs redundancy with voting, such as a second estimator with disagreement detection or dual supervisors reconciled by majority. That's out of scope here, and it's the natural next layer.
- **A late supervisor.** The reference implementation is plain `rclpy` on a general-purpose scheduler, so a polling timer that runs late can miss the detection bounds while the supervisor still looks alive to the hardware watchdog.
- **Likelihood and detectability.** The criticality classes are the severity axis of a risk assessment alone.
- **The actuator's own response time.** It's a per-device parameter and isn't in the latency budget above.

## What happens after the supervisor detects silence?

Detection decides *whether* to stop. How to stop depends on which layer went silent and on the platform: on a ground robot, removing power from the drive stage is a sound default; on a drone, the same decision is a free fall. [Part 2](/posts/when-cutting-power-isnt-safe-part-2/) covers the graded stop, the lifecycle transitions that make a stop commandable, the UAV case and how to test all of it.

## FAQ

**Why push heartbeats on a topic instead of polling a service?** A request can reach a hung node that accepts it and never answers. A node that has stopped executing simply stops publishing, so silence becomes directly measurable. A synchronous service call from a callback on a single-threaded executor can also deadlock.

**Why a time-based threshold instead of counting missed heartbeats?** A miss counter mixes publish rate and tolerable outage. Two nodes with the same "three misses" rule but different rates end up with different real exposure, and the rule changes meaning whenever someone retunes a rate.

**Why is an actuator bridge hard-class while the planner is only soft?** A failed planner leaves an intact chain of control below it that can be commanded into a safe state. A failed bridge is the last link to the mechanism, with nothing below it to delegate to.

**What happens to a node that never sent a heartbeat?** It can't be judged by a timeout, so it's handled as a readiness gate: the supervisor doesn't arm until every hard- and soft-class node has reported. That's why the heartbeat starts at configure, not at activate.

[^lifecycle]: [Managed nodes](https://design.ros2.org/articles/node_lifecycle.html) — ROS 2 design article.
[^systemd]: [`WatchdogSec=`](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html#WatchdogSec=) in systemd.service and [`sd_notify()`](https://www.freedesktop.org/software/systemd/man/latest/sd_notify.html).
[^k8s]: [Configure liveness, readiness and startup probes](https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/) — Kubernetes documentation.
[^qos]: [Quality of Service settings](https://docs.ros.org/en/humble/Concepts/Intermediate/About-Quality-of-Service-Settings.html) — ROS 2 Humble documentation.
[^bond]: [`bond_core`](https://github.com/ros/bond_core) — ROS bond package.
[^iso]: [ISO 12100:2010](https://www.iso.org/standard/51528.html), Safety of machinery — risk assessment and risk reduction; [ISO 13849-1:2023](https://www.iso.org/standard/73481.html), Safety-related parts of control systems.
