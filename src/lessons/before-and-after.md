---
title: Before and after a migration
quiz:
  - question: When do you record the "before" log?
    options: [After the migration, Before anybody changes anything, Only if something breaks]
    answer: Before anybody changes anything
    why: Once the old switch is gone, nobody can show you what it looked like.
  - question: A line is only in before.log. What does it mean?
    options: [Something may be missing now, The log is broken, It is always harmless]
    answer: Something may be missing now
    why: It existed before and does not now. Find the reason, or repair it.
  - question: Why must you be careful with log files?
    options: [They slow the switch down, They can hold private details, They expire]
    answer: They can hold private details
    why: Names, addresses, WWNs and sometimes passwords end up in them.
links:
  - { title: "PuTTY manual: logging a session", url: "https://the.earth.li/~sgtatham/putty/latest/htmldoc/Chapter4.html" }
  - { title: "Brocade: Fabric OS Command Reference (v5.1.0)", url: "https://h10032.www1.hp.com/ctg/Manual/c00657482.pdf" }
---
## Why it matters

After a migration, someone always asks: "Did it work like this before?" With a log you can answer. Without one, you are guessing.

## Two kinds of copy

- **A backup for the switch.** `configupload` sends the whole configuration to a server as a file. A switch can load it again with `configdownload`.
- **A record for you.** The output of a few commands, saved as text. You can read it, search it and compare it.

Make both. The backup repairs a switch, and the record shows what changed.

## Recording with PuTTY

PuTTY can save what the terminal shows:

1. Before you connect, open **Session**, then **Logging**.
2. Choose **Printable output**. It leaves out control codes, so the file is easy to read.
3. Choose a file name with the switch and the date in it.
4. Connect, run your commands, and log out.

Run the same commands every time, in the same order. `switchshow` and `cfgshow` are a good start. Add `porterrshow` to see which ports already had errors.

## Comparing

Open both files in a comparison tool. Expect some differences: a new switch has its own WWN, and counters start from 0.

Then look for what was lost:

- A port that was Online and is not now.
- A device whose WWPN is gone.
- A zone that is missing from the effective configuration.

## Keep the files safe

These files describe your company's network. Store them where your team stores such things, and never send them to a public website.
