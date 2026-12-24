---
title: "What Is a PID Controller? A Raspberry Pi Fan Example"
date: 2026-11-23T11:00:00-03:00
draft: false
image: cover.jpg
image_alt: "Raspberry Pi Active Cooler: PWM fan on the heatsink, four control wires visible"
description: "PID control in plain words: what P, I and D each do, and why a PID loop keeps a Raspberry Pi fan at 35% instead of jumping between 51% and 75%. With code and a one-hour trace."
summary: "A Raspberry Pi fan is usually switched on and off or stepped through fixed levels. With fixed steps, my fan kept jumping between 51% and 75% under load. A PID controller with a 55 °C setpoint held it at 35% and ~52 °C for most of an hour. I explain what each of the three letters does, when PID is worth it and when steps are enough, and what happens if the controller crashes."
---

{{< theme-cover light="cover.jpg" dark="cover-dark.jpg" alt="Raspberry Pi Active Cooler: PWM fan on the heatsink, four control wires visible" >}}

**In short:** A PID controller compares the temperature with a target once a second and smoothly adjusts how hard the fan should spin. The usual Raspberry Pi fan setups can't do that: the fan is either switched on and off or moved between preset steps. With steps, my fan kept jumping between 51% and 75% under load. With PID and a 55 °C target, it ran at 35% and ~52 °C for most of an hour.

**Key points:**

- PID adds up three reactions to the deviation from the target: to its size (P), to its accumulated history (I) and to how fast it is changing (D).
- On/off and step modes don't calculate the fan power; they look it up in a table. If the temperature sits on a boundary, the fan keeps flipping.
- In a one-hour trace, PID kept the fan at 35% for 62% of the time. When the board heated up, it went to 100% and then came back down.
- Raw D on a stepped SoC thermometer chatters; an EMA on the temperature used for D (`FAN_D_ALPHA`) cleans that up without weakening P and I.
- The same algorithm runs in 3D printers, sous-vide cookers, drones and cruise control. A fan is the cheapest test bench for learning it.

The code, device tree overlay and systemd unit are in the [raspberry-fan-pid](https://github.com/teterevlev/raspberry-fan-pid) repository.

## Why would an ordinary fan need a PID controller?

A PID controller lets the fan spin exactly as fast as needed instead of at the nearest step in a table. With a stepped setup, my Raspberry Pi kept its fan at 51% under sustained load and every now and then pushed it to 75%. You could hear the hum across the room. What annoyed me most was not the volume but the constant changes.

Yes, for a fan this is overkill. But working in quiet turned out to be noticeably nicer, and the fan no longer wears itself out with constant speed jumps.

Even if you don't care about fans, a fan is still useful as a test bench. It is slow and safe, and every value is visible in Linux files. A bad coefficient here costs you a few minutes of noise, not a burnt-out 3D printer heater.

## What is a PID controller?

A PID (proportional–integral–derivative) controller is an algorithm that takes the difference between the target and the current value and computes a control output from three terms: proportional, integral and derivative. The target is called the setpoint, and the difference between the setpoint and the current value is the error.

The easiest way to picture it is a driver holding 100 km/h on a highway. They don't choose between "half throttle" and "three-quarter throttle". They see how far below the speed they are (P), remember they have been falling short for a minute already (I), and notice the car slowing down on a hill (D). They move the pedal gradually and continuously.

The fan works the same way:

- **Setpoint:** 55 °C.
- **Measurement:** CPU temperature, once a second.
- **Output:** the fan's PWM duty cycle, i.e. the share of time the control wire is driven active. 100% means full speed[^intel].

As a formula, it is the sum of three terms:

```
output = Kp × error + Ki × (sum of errors over time) + Kd × (rate of change of error)
```

The coefficients Kp, Ki and Kd set how much each term contributes. The defaults in my `pid.py` are Kp = 8, Ki = 0.25, Kd = 12. The error is the temperature minus 55 °C. The output is a number from 90 to 255 written to the fan driver's `pwm1` file, where 255 means 100%[^pwmfan].

## What does each part of a PID controller do?

Each of the three parts of a PID controller looks at the error differently, and each one has a weak spot when used alone.

**P, the proportional part,** reacts to the error right now: the more degrees above the setpoint, the faster the fan. With Kp = 8, every degree above 55 °C adds 8 units out of 255 to the output, about 3%. The weak spot: P alone never quite reaches the target. The fan only spins if there is some error, so the temperature settles slightly above the setpoint.

**I, the integral part,** accumulates the error over time. If the CPU sits at 56 °C for five minutes, the sum grows and the fan speeds up bit by bit until the temperature reaches 55 °C. The I part is what removes P's shortfall. The danger is integral windup. If the output hits a limit, such as the minimum, while the sum keeps growing, then when things heat up the controller first spends a long time "paying off the debt" and reacts late. That is why the sum is capped, or not accumulated while the output is pinned at a limit.

**D, the derivative part,** looks at the rate of change. If the temperature climbs a degree every few seconds, it is worth speeding up before the error gets large. If it is falling, you can back off earlier. The weak spot: D amplifies sensor noise, and with a large Kd the output jitters.

{{< figure-svg src="pid-terms.svg" caption="P reacts to the size of the error, I to its history, D to how fast it is changing. The three outputs are added to the fan PWM." >}}

Recalculating once a second is plenty for a fan. A CPU and its heatsink heat up and cool down over minutes: in my trace, warming from 53 °C to the peak took about 20 minutes.

On a Raspberry Pi the thermometer itself steps by about 0.5 °C. With Kd = 12, a ~1 °C/s jump from that quantization turns into about 5% duty. In the first hour-long trace that showed up as D-term chatter between the floor and 100%: median step about 6%, max 24%. Lowering Kd would blunt the useful lead too. The fix in the repo is `FAN_D_ALPHA=0.25`: an exponential moving average on the temperature used for D only. P and I still see the raw sample. After the filter, a 15-minute hold-off (duty published, `pwm1` left alone) had median step 2%, max 12%, and no sawtooth.

## How is a Raspberry Pi fan usually controlled?

A Raspberry Pi fan is usually controlled in one of two ways: switched on and off at a threshold, or moved between several steps. PID is a third option.

**On/off.** This is the standard option for the Raspberry Pi 4 and older models. In raspi-config you pick a GPIO pin and a temperature, and the system adds the `gpio-fan` overlay to `config.txt`[^gpiofan]. Above the threshold the fan runs at full speed; below it, the fan stops. It's simple, but small fans are noticeably loud at full speed, and when the temperature hovers near the threshold the fan keeps switching on and off.

**Steps.** If the fan is a 4-wire model with a PWM input, you can set its speed. Then the `pwm-fan` overlay defines several thresholds, each with its own duty cycle[^dt]. The steps are switched by the Linux kernel governor `step_wise`: when the temperature crosses a trip point, it raises or lowers cooling by one step[^gov][^sysfs]. This is how the stock Active Cooler on the Raspberry Pi 5 works: the firmware turns it on at 60 °C, speeds it up at 67.5 °C and goes to full speed at 75 °C[^pi5].

Steps are a step up from on/off, but they still don't calculate the power; they look it up in a table. On my Raspberry Pi I set up four steps:

{{< plain-table headers="Threshold,pwm1,Duty cycle" >}}
40 °C|90|~35%
50 °C|130|~51%
65 °C|190|~75%
75 °C|255|100%
{{< /plain-table >}}

Under sustained load the CPU stayed around 50 °C, right on the boundary of the second step. A little warmer, one step up; a little cooler, one step down. There is nothing in between: the table is empty between 51% and 75%. The driver is working correctly; this is simply how the control law behaves. On/off would do the same thing with wider swings: from silence to full speed.

## Can you skip PID and just move the thresholds?

Yes, and it's the first thing worth trying. Raising the 50 °C threshold or lowering the value for the second step would probably have made my fan quieter under my load.

But a staircase is still a staircase. Wherever the boundary is, at some load the temperature will settle right on it, and the fan will start switching again. When the load changes, you have to move the thresholds again. PID has no boundaries: the output changes continuously and finds the right value on its own.

If your load is stable and you're happy to tune the thresholds once, you don't need PID.

## What did an hour of PID control show on a Raspberry Pi?

Over one hour, the PID controller kept the fan at 35% and 49–54 °C for 62% of the time, and when the board heated up it went to 100% and came back. The trace was recorded on 1 November 2026, 17:47–18:47. The board was a Compute Module 4, the module version of the Raspberry Pi 4 with the same processor. I read the temperature from `/sys/class/thermal/thermal_zone0/temp` and the duty cycle from `pwm1`.

- **First ~32 minutes:** a steady 35%, temperature 49.2–53.6 °C.
- **Then ~20 minutes of heating:** the duty cycle went up to 100% and stayed there for about 13 minutes. Peak: 69.1 °C.
- **By 18:47:** back to 35% and ~50–53 °C.

Average CPU load was about 78% for the whole hour, both during the quiet stretch and while heating up. The 75 °C emergency threshold was never needed. `vcgencmd get_throttled` returned `0x0`: no frequency capping and no undervoltage since boot[^throttled].

What the trace shows:

1. **Under steady load, PID barely regulates.** The temperature is below the setpoint, so the output sits at the minimum, 35%. The controller only starts working when things get hot.
2. **35% was enough.** Steps held ~50 °C at 51%; PID held ~52 °C at 35%. A couple of degrees doesn't matter to the CPU, while the difference in noise is obvious right away.
3. **When the board really heats up, PID doesn't hold back.** The 35% minimum is a floor, not a ceiling.

With steps on the same setup, `pwm1` sat around 130 (~51%) and every now and then jumped to 190 (~75%).

## Where else is a PID controller useful?

A PID controller fits anywhere you need to hold a value near a target by turning a "knob" smoothly.

- **3D printers:** hotend and bed temperature. Marlin firmware has the M303 command for automatic coefficient tuning[^marlin].
- **Sous-vide, home brewing, smokers:** holding water or chamber temperature.
- **Drones:** the flight controller uses PID loops to hold the target rotation rate on each axis.
- **Cruise control** and any motor that needs a constant speed.
- **Servers, NAS boxes, routers:** the same kind of fans as here.

PID isn't needed when the actuator can only be switched on or off and frequent switching harms it. A fridge compressor, for example, is fine with a simple thermostat: switch on above one temperature, off below another.

## How do you set up PID fan control on your own Raspberry Pi?

You need a 4-wire fan with a PWM input, hardware PWM at 25 kHz, and a service running the controller. The shortest path is the install script in the repository:

```bash
sudo bash install.sh
# overlay: reboot once
# PID: starts immediately if pwm-fan is already loaded
```

What that sets up:

1. **Connect the fan's PWM wire to GPIO 18.** This is hardware channel PWM0, which is also available on GPIO 12. The second channel, PWM1, is on GPIO 13 and 19[^gpio]. The overlay also prepares GPIO 23 for an optional tachometer (open collector, pull-up, 2 pulses/rev → `fan1_input`).
2. **Enable the overlay from the repository.** It sets 25 kHz (a 40,000 ns period), the target frequency in Intel's 4-wire fan specification, with an allowed range of 21–28 kHz[^intel]. A reboot is required afterwards.
3. **Disable analog audio** on the Raspberry Pi 3, 4 and Compute Module 4. Analog audio is generated by the same PWM block, and with `dtparam=audio=on` the audio driver claims both channels[^gpio]. HDMI and USB audio keep working. The Raspberry Pi 5 doesn't have this conflict: its PWM lives in the separate RP1 chip[^rp1].
4. **Run `pid.py` as a systemd service.** The unit file is in the repository. Defaults live as environment variables on the unit (`FAN_SETPOINT`, `FAN_KP` / `FAN_KI` / `FAN_KD`, `FAN_D_ALPHA`, and so on).

Why hardware PWM rather than software PWM through a GPIO library? Hardware PWM goes through the kernel's `pwm-fan` driver, so the kernel sees the fan as a cooling device[^pwmfan][^cooling]. If the controller crashes, the kernel can take the fan back. Software PWM (~100 Hz, with the process toggling the pin itself) bypasses the driver, so there is no safety net.

Why a 35% minimum instead of 0? Intel's specification requires a 4-wire fan to run and start at no more than 30% of its maximum speed[^intel]. Below their minimum, many models stop or start whining. But the specification talks about speed, not duty cycle, and the relationship between the two differs from model to model. For my fan, 35% leaves some margin. Check your own fan separately.

## What happens if the PID controller crashes?

If `pid.py` exits, systemd hands fan control back to the kernel, and `step_wise` resumes switching the overlay's steps. If the process hangs, only the firmware's protection remains. There are four layers of protection around the PID loop, but only two of them are independent.

{{< plain-table headers="Layer,Survives a pid.py crash,Survives a pid.py hang" >}}
55 °C setpoint|no|no
100% at ≥ 75 °C (inside `pid.py`)|no|no
Return to `step_wise` and the overlay thresholds|yes|no
Firmware throttling|yes|yes
{{< /plain-table >}}

The 75 °C emergency threshold lives in the same process as the controller. If Python hangs, the threshold goes silent too, and `pwm1` freezes at its last value.

While PID is running, the thermal zone is switched to the `user_space` policy, and `step_wise` doesn't control the fan[^sysfs]. That's why restoring the policy is set up in two places: `atexit` inside the script and `ExecStop` / `ExecStopPost=` in the unit file. `atexit` won't run if the process is killed by SIGKILL or the OOM killer, but systemd runs `ExecStopPost=` however the service ends[^systemd].

Neither catches a hung process, because systemd still considers it alive. A watchdog closes this gap (`WatchdogSec=` plus `sd_notify` from the control loop)[^systemd]. Until one is in place, only the firmware is left as a backstop: when overheating, the CPU lowers its own frequency.

The controller's state is written to `/dev/shm/pwm-fan-pid.json`, which lives in RAM, so writing it every second doesn't wear out the SD card.

## What I didn't measure

I didn't publish fan RPM from that hour: even though the overlay supports a tach on GPIO 23, I judged loudness by ear and used `pwm1` as the control trace. This is a single board, one fan, one hour. That was enough to stop being annoyed. It isn't enough to compare fans or prove a gain in decibels.

The Kp, Ki and Kd values are tuned for my heatsink and fan. With different cooling you'll probably need to adjust them: start with P alone, add a little I until the temperature reaches the setpoint, then add D if the controller lags when things heat up — and keep `FAN_D_ALPHA` if the thermometer steps.

## FAQ

**Does PID always keep the fan at 35%?** No. 35% is the minimum while the temperature is below the setpoint. In the one-hour trace, the fan ran at 100% for 13 minutes.

**What happens if `step_wise` isn't restored after stopping?** The kernel won't pick up the overlay thresholds. The fan stays at its last duty cycle until something writes the policy or `pwm1` again.

**Do I need to reboot?** Yes, for the overlay to apply. The controller itself starts right away if the `pwm-fan` driver is already loaded.

**Will I lose audio?** Analog audio on the Raspberry Pi 3 and 4, yes. HDMI and USB audio remain. On the Raspberry Pi 5 it isn't an issue[^rp1].

**Will a 3-wire fan work?** No. This setup is for a fan with a separate PWM input. A 3-wire fan is controlled through its supply voltage, which needs a different circuit.

[^sysfs]: [Generic Thermal Sysfs driver How To](https://docs.kernel.org/driver-api/thermal/sysfs-api.html) — Linux kernel documentation: `policy`, `available_policies`, cooling devices.
[^gov]: [Thermal governors in `drivers/thermal/Kconfig`](https://github.com/torvalds/linux/blob/master/drivers/thermal/Kconfig) — `THERMAL_GOV_STEP_WISE`, `THERMAL_GOV_USER_SPACE`.
[^intel]: Intel. *4-Wire Pulse Width Modulation (PWM) Controlled Fans Specification*, Rev. 1.3, September 2005 — 25 kHz frequency (21–28 kHz), minimum speed no more than 30% of maximum.
[^throttled]: [`vcgencmd get_throttled`](https://www.raspberrypi.com/documentation/computers/os.html#get_throttled) — Raspberry Pi documentation.
[^pwmfan]: [Kernel driver `pwm-fan`](https://docs.kernel.org/hwmon/pwm-fan.html) — `pwm1` 0–255, optional `fan1_input`.
[^dt]: [Device tree binding `pwm-fan`](https://www.kernel.org/doc/Documentation/devicetree/bindings/hwmon/pwm-fan.yaml) — `cooling-levels`, `pwms`, `#cooling-cells`.
[^cooling]: [Thermal cooling devices binding](https://www.kernel.org/doc/Documentation/devicetree/bindings/thermal/thermal-cooling-devices.yaml) — Linux kernel documentation.
[^gpio]: [GPIO and the 40-pin header](https://www.raspberrypi.com/documentation/computers/raspberry-pi.html#gpio-and-the-40-pin-header) — Raspberry Pi documentation: PWM0 on GPIO 12/18, PWM1 on GPIO 13/19, `dtparam=audio`.
[^rp1]: [RP1 Peripherals](https://datasheets.raspberrypi.com/rp1/rp1-peripherals.pdf) — PWM on the Raspberry Pi 5.
[^systemd]: [`systemd.service`](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html): `ExecStopPost=`, `WatchdogSec=`; [`sd_notify()`](https://www.freedesktop.org/software/systemd/man/latest/sd_notify.html).
[^gpiofan]: [Raspberry Pi OS Fan Control](https://embeddedcomputing.com/technology/processing/compute-modules/raspberry-pi-os-fan-control) — raspi-config → Performance Options → Fan, the `dtoverlay=gpio-fan,gpiopin=…,temp=…` line in `config.txt`.
[^pi5]: [Heating and cooling Raspberry Pi 5](https://www.raspberrypi.com/news/heating-and-cooling-raspberry-pi-5/) — Raspberry Pi blog: Active Cooler thresholds 60 / 67.5 / 75 °C.
[^marlin]: [M303 — PID autotune](https://marlinfw.org/docs/gcode/M303.html) — Marlin documentation.
