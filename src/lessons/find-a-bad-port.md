---
title: Is this port healthy?
quiz:
  - question: A port says No_Module. What does that mean?
    options: [The port is broken, Nothing is plugged in, The zoning is wrong]
    answer: Nothing is plugged in
    why: An empty port is normal. No_Light is the one to look into, because something is plugged in there.
  - question: A port shows 52 crc errors. What do you do first?
    options: [Replace the switch, Clear the counters and look again, Disable the port]
    answer: Clear the counters and look again
    why: The errors may be old. Only a number that keeps rising is a problem today.
  - question: Both crc err and enc out keep rising on one port. What do you suspect?
    options: [The cable or transceiver, The LUN mapping, The zoning]
    answer: The cable or transceiver
    why: Mapping and zoning decide who may talk. They cannot damage frames on the way.
links:
  - { title: "NetApp: What portErrShow tells you", url: "https://kb.netapp.com/on-prem/Switches/Brocade-KBs/What_is_the_information_given_from_a_portErrShow_output_on_a_Brocade_switch" }
  - { title: "Brocade: Fabric OS Command Reference (v5.1.0)", url: "https://h10032.www1.hp.com/ctg/Manual/c00657482.pdf" }
---
## Three questions for every port

1. **Is it up?** `switchshow` lists every port and its state.
2. **What is on it?** The same row shows the WWPN of the device. `portshow` adds the name of the port.
3. **Is it clean?** `porterrshow` counts the errors.

Many people stop after the first question. A bad cable often leaves a port Online, but slow.

## What the states mean

- **Online**: a device is connected and working.
- **No_Module**: the port is empty.
- **No_Light**: something is plugged in, but no light arrives. Check that the device is on, then the cable.
- **Disabled** at the end of the row: an administrator switched the port off.

## The counters that matter most

You do not need all the columns. Start with these:

- **crc err**: frames that arrived damaged.
- **enc out**: damaged signals between frames. Often a cable or a connector.
- **loss sync** and **loss sig**: the link dropped. A restart of the server also causes a few.
- **disc c3**: frames the switch threw away, often because they waited too long.

If crc err and enc out rise together, suspect the cable or the **transceiver**, the small plug-in part that sends the light.

## Old errors and new errors

Counters never go down by themselves. Clear them with `portstatsclear`, wait, and look again. On a real switch, wait an hour or a day, not a second.

Before you clear anything, save the old numbers. A colleague may need them.

## What to report

A useful report has four parts: the switch, the port, the device, and what you saw. For example: "SWA port 1, db01, crc err and enc out rising since the counters were cleared at 9:00."
