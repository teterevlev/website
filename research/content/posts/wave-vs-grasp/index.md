---
title: "Wave a hand — five minutes. Pick up a ball — infinity"
# Same day as the PID post: the time only fixes the order (this one first)
date: 2026-11-23T12:00:00-03:00
lastmod: 2026-11-23T12:00:00-03:00
draft: false
image: cover.jpg
image_alt: "A simulated Unitree G1 humanoid. Left: it waves with nothing in the way. Right: its three-fingered hand meets an orange ball on a table."
description: "A wave moves through empty air; a grasp must balance forces on an object the robot knows only roughly. Friction, compliance, touch and an idealised calculation."
summary: "Why is picking up a ball so much harder for a humanoid robot than waving? A wave is a path through empty air; a grasp is a physical agreement with an object the robot knows only roughly. Holding a 60 g ball takes less than one newton per finger — placement, friction and touch decide whether it works."
---

{{< theme-cover light="cover.jpg" dark="cover-dark.jpg" alt="A simulated Unitree G1 humanoid. Left: it waves with nothing in the way. Right: its three-fingered hand meets an orange ball on a table." >}}

*Why is picking up a ball so much harder for a humanoid robot than waving?*

*Published: 23 November 2026 · Updated: 23 November 2026*

**In short:** A wave is a path through empty air. A grasp is a physical agreement between a hand and an object the robot knows only roughly. Holding a 60 g ball takes less than one newton per finger. The hard part is applying it in the right place, through friction you cannot see, and correcting it before the ball falls. At a friction coefficient of 0.5, gripping 16 mm too high makes holding impossible at any force.

**Key takeaways**

- Force is rarely the problem: two well-placed fingers need 0.59 N each to hold a 60 g ball at friction 0.5 (author's idealised calculation).
- Placement is. Past a limit set by friction, squeezing harder only pushes the ball out.
- Stiff fingers turn millimetres of position error into newtons of unwanted force, so hands need compliance.
- People react to small slips in 60–80 ms and keep only a small safety margin[^johansson-1984]. That skill depends on touch.
- Touching, holding, carrying and releasing are separate problems, each with its own way to fail.

---

**How strong is each claim?** *Established* marks basic mechanics. *One study* marks a single published result. *Idealised calculation* marks my own model, which has not been tested on hardware. *Field experience* marks a practitioner's observation, not a measured failure rate. *Illustration* marks made-up numbers that show scale.

## What is Moravec's paradox?

Moravec's paradox is the observation that skills people find effortless can be the hardest to give a machine. In *Mind Children* (1988), Hans Moravec contrasted adult-level test performance, which is comparatively easy for computers, with "the skills of a one-year-old" in perception and mobility[^moravec].

A humanoid robot puts both sides of the paradox in one body. It can greet you across the room with a fluid wave. Then you hand it a ball. To show the contrast, this article uses a simulated Unitree G1 with three-fingered Dex3 hands, a table and a ball 7 cm across.

## Why is waving the easy part?

Waving is easy because nothing outside the robot has to cooperate. The robot knows its own joint angles and the length of its limbs. It can plan a smooth path, and small errors stay small: a wave that ends 1 cm off is still a wave.

Balance still matters on a real humanoid, and a fast arm disturbs the whole body. But the target is forgiving. No unknown object has a say in whether the motion succeeds.

A grasp removes that comfort. Neville Hogan made the point in 1985. Manipulation couples the robot to the object, so the robot can no longer be treated as an isolated system. In his words:

> "Control of position or force alone is inadequate; control of dynamic behavior is also required."
> — Neville Hogan, then Associate Professor of Mechanical Engineering at MIT, *Impedance Control*, 1985[^hogan]

## Is touching the ball the same as grasping it?

No. Touching requires one contact; grasping requires forces that balance. The fingers must cancel each other's push, carry the weight through friction, and keep doing both when the hand moves. A robot can touch a ball with every finger and still not be holding it.

{{< figure-svg src="opposition.svg" caption="Contact is the same in all three pictures. Only the direction of the forces changes." >}}

Robotics describes this with the friction cone. A finger can push at an angle to the surface, but only up to a limit set by friction. If the forces available inside those cones can balance any disturbance, the grasp has *force closure*. Analysing such contacts is a research field of its own, reviewed by Antonio Bicchi and Vijay Kumar[^bicchi].

## What did my own calculations show?

They showed that placement limits a grip before force does. For a 7 cm ball held by two symmetric fingers, no force is enough beyond 10.1 mm above the centre at friction 0.3. The limit is 15.7 mm at 0.5 and 24.7 mm at 1.0. *Idealised calculation, author, 2026; not a robot experiment.*

### The model

- **Ball:** rigid, 60 g, radius R = 35 mm.
- **Fingers:** two rigid point contacts, symmetric, at height *e* above the centre, in one vertical plane.
- **Friction:** Coulomb, with coefficient μ of 0.3, 0.5 or 1.0. These values are assumptions, not measurements.
- **Motion:** none. The grip only has to balance gravity.

With contact angle α = arcsin(*e*/R), each finger needs a force N ≥ mg / (2(μ cos α − sin α)). The expression has no solution once tan α ≥ μ, so the limit is *e* = R sin(arctan μ).

### The results

{{< figure-svg src="grip-force.svg" caption="Idealised calculation, author, 2026. Beyond each dashed line, no force is enough." >}}

| Friction coefficient | Force per finger, centred | 5 mm too high | 9 mm too high | No force is enough beyond |
| --- | --- | --- | --- | --- |
| 0.3 | 0.98 N | 1.91 N | 8.98 N | 10.1 mm |
| 0.5 | 0.59 N | 0.84 N | 1.30 N | 15.7 mm |
| 1.0 | 0.29 N | 0.35 N | 0.41 N | 24.7 mm |

Near the centre, the task is gentle. Near the limit, a small error costs a lot of force. Past it, the intuitive reaction, "grip harder", makes things worse.

Perception has to fit inside that budget. *One study:* in 2017, an object detector trained only in simulation reached 1.5 cm accuracy on real images[^tobin]. That was enough for grasping in clutter with the hardware used there. In this model it would exceed the friction-0.3 limit before the arm added any error of its own. And friction cannot be read reliably from a picture.

### The limits of the model

Real fingertips deform, touch over an area and may number three or more. Sideways error, motion and spin are left out. The numbers show how the limit behaves; they are not limits of the Dex3.

## Why can't a robot simply close its fingers to the right position?

Because a stiff finger turns a small position error into a large force. In a linear model, extra force equals stiffness times error. If a fingertip is commanded 2 mm too deep, a soft 0.2 N/mm finger adds 0.4 N. A stiff 20 N/mm finger adds 40 N.

| Fingertip stiffness (illustration) | Extra force from a 2 mm error |
| --- | --- |
| 0.2 N/mm | 0.4 N |
| 2 N/mm | 4 N |
| 20 N/mm | 40 N |

*Illustration:* those are not Dex3 measurements. They show the scale: the ball needs about half a newton, and an ordinary error can produce eighty times that.

The answer is compliance: fingers that yield in a controlled way. It can come from soft materials, from the mechanism, or from control. Hogan's impedance control regulates the relation between motion and force[^hogan]. Unitree describes the Dex3 as combining force and position control, with 7 degrees of freedom: three in the thumb, two in each finger[^dex3].

## How does a hand know the ball is slipping?

In people, largely through touch. *One study:* in 1984, Roland Johansson and Göran Westling measured people lifting small objects between finger and thumb. Grip force followed load force, with a relatively small safety margin. The more slippery the object, the harder people gripped[^johansson-1984].

The details are humbling. Frictional information influenced the forces about 0.1 s after first contact. Small slips triggered a correction in 0.06–0.08 s. Experiments with local anaesthesia showed that the adaptation depended on signals from the skin[^johansson-1984]. A later review describes how people use contact events to monitor and update a task[^johansson-2009].

Time is short because a ball in free fall (*established* mechanics) covers about 18 mm in 60 ms and 31 mm in 80 ms. Real slips start slower, since friction still resists. That early, partial slip is the window in which a controller can act.

A camera can miss it, because the fingers cover the contact. A robot needs tactile sensing, or some other signal of slip, and a controller fast enough to use it. It also has to choose its margin. Too little and the ball drops; too much and a ripe tomato would not survive.

## Why is carrying and putting down a problem too?

Because a grasp that works at rest can fail in motion. Accelerating upwards at 5 m/s² raises the needed grip force by about half. Turning the wrist changes which contacts carry the weight. A bump adds a force nobody planned.

Release is its own manoeuvre. The robot must detect that the table has taken the load, then remove force evenly. If one finger leaves first, the other one pushes. If the hand opens before the table carries the ball, the ball drops and rolls.

So "pick up and put down" is at least five tasks: locate, reach, establish a stable grip, maintain it, and let go. Errors travel forward. A slightly wrong estimate becomes a slightly wrong contact, and the failure may appear only during the carry.

## What breaks most often on real hardware?

In practice, two things broke most: the gripper itself, from hitting surrounding objects, and the electric and pneumatic lines along the arm. The lines failed from constant stretching and twisting. *Field experience:* mine, from warehouse robots over several years of deployment.

Neither failure is about the ball. A gripper has to enter a crowded space to reach an object, so it meets everything around that object first. And each reach moves the arm's joints, which the cables and hoses have to follow. A grasp that works once is a demonstration. One that keeps working also has to survive its surroundings and its own wiring.

## Can simulation or learning make the problem disappear?

They help, but they do not remove it. Contact is hard to model exactly. MuJoCo, a widely used physics engine[^mujoco], uses a soft contact model and documents how that differs from rigid contact[^mujoco-docs]. Real skin, dust, wear and deformation add effects that a model may not include.

One answer is to train for uncertainty. *One study:* OpenAI trained a policy to reorient objects with a physical five-fingered hand. It randomised friction and other properties in simulation, and the policy transferred to the real robot[^openai-hand]. OpenAI reported about one hundred years of simulated experience collected in 50 hours[^openai-dexterity].

Another is to narrow the task. *One study:* Dex-Net 2.0 planned grasps from depth images with a 93% success rate on eight known objects with adversarial geometry. The trials used an ABB YuMi robot, and the figure belongs to that setup[^dexnet]. Data suggest that a simple gripper on a defined task can do very well. A general hand in an open kitchen is a different problem.

## What does my own demo show, and what doesn't it show?

It shows how easily a finished-looking animation can hide the hard part. I animated a G1 in MuJoCo. The gestures are scripted. During the pick-up, the ball is simulated, but the fingers follow a script and a hidden constraint carries the ball after contact.

{{< video src="take-wave-put.mp4" poster="hero-wave-vs-grasp.webp" caption="A staged demonstration: scripted hand, simulated ball, hidden constraint during the lift, direct attachment while carrying. [GIF version](take-wave-put.gif)." >}}

The video contains no perception, tactile feedback or grip-force control. Those are exactly the problems described above. It is a useful picture of the task and no evidence of solving it. Whether simulated force-controlled fingers can hold this ball is the subject of part two.

## What is still uncertain?

- **The calculation is untested.** I have not compared it with a physical hand or a force-controlled simulated one. That test belongs to part two.
- **Friction in practice is unknown here.** I measured neither a fingertip nor the ball.
- **Success rates do not transfer.** A number from one gripper, object set and laboratory says little about another.

## FAQ

**Why not just use rubber fingertips?** They help: more friction widens the tolerance, and softness spreads the contact. They do not tell the robot where the ball is or when it slips.

**Would a suction cup or two-finger gripper be easier?** Often, for a suitable object. They trade generality for a simpler contact problem.

**Is a ball easier than a cup?** A ball looks the same from every side, so orientation matters less. But it rolls, so a push before the grip is established moves the target.

**Are robots bad at grasping today?** Not uniformly. Constrained settings can work well[^dexnet]. Reliable handling of unfamiliar objects in open settings is harder; a 2019 review surveys progress and challenges[^billard].

*How this was made:* drafted with an AI assistant; the calculation and its charts can be rebuilt with `make_physics_figures.py`. The robot model is from [MuJoCo Menagerie](https://github.com/google-deepmind/mujoco_menagerie/tree/main/unitree_g1). Conflict of interest: none. Next review: May 2027.

[^johansson-1984]: Johansson, R. S., Westling, G. ["Roles of glabrous skin receptors and sensorimotor memory in automatic control of precision grip when lifting rougher or more slippery objects."](https://doi.org/10.1007/BF00237997) *Experimental Brain Research* 56, 550–564, 1984.
[^moravec]: Moravec, H. [*Mind Children: The Future of Robot and Human Intelligence.*](https://www.ri.cmu.edu/publications/mind-children-the-future-of-robot-and-human-intelligence) Harvard University Press, 1988, pp. 15–16.
[^hogan]: Hogan, N. ["Impedance Control: An Approach to Manipulation: Part I—Theory."](https://doi.org/10.1115/1.3140702) *Journal of Dynamic Systems, Measurement, and Control* 107, 1–7, 1985.
[^bicchi]: Bicchi, A., Kumar, V. ["Robotic grasping and contact: a review."](https://doi.org/10.1109/ROBOT.2000.844081) *ICRA 2000*, 348–353.
[^tobin]: Tobin, J. et al. ["Domain Randomization for Transferring Deep Neural Networks from Simulation to the Real World."](https://arxiv.org/abs/1703.06907) 2017.
[^dex3]: Unitree Robotics. [Dex3-1](https://www.unitree.com/Dex3-1/).
[^johansson-2009]: Johansson, R. S., Flanagan, J. R. ["Coding and use of tactile signals from the fingertips in object manipulation tasks."](https://doi.org/10.1038/nrn2621) *Nature Reviews Neuroscience* 10, 345–359, 2009.
[^mujoco]: Todorov, E., Erez, T., Tassa, Y. ["MuJoCo: A physics engine for model-based control."](https://doi.org/10.1109/IROS.2012.6386109) *IROS 2012*, 5026–5033.
[^mujoco-docs]: MuJoCo documentation. [Physical realism and soft contacts](https://mujoco.readthedocs.io/en/stable/computation/index.html#physical-realism-and-soft-contacts).
[^openai-hand]: OpenAI et al. ["Learning Dexterous In-Hand Manipulation."](https://arxiv.org/abs/1808.00177) 2018.
[^openai-dexterity]: OpenAI. ["Learning dexterity."](https://openai.com/index/learning-dexterity) 2018.
[^dexnet]: Mahler, J. et al. ["Dex-Net 2.0: Deep Learning to Plan Robust Grasps with Synthetic Point Clouds and Analytic Grasp Metrics."](https://arxiv.org/abs/1703.09312) 2017.
[^billard]: Billard, A., Kragic, D. ["Trends and challenges in robot manipulation."](https://doi.org/10.1126/science.aat8414) *Science* 364, eaat8414, 2019.
