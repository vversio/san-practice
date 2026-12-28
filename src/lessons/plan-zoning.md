---
title: Plan before you type
quiz:
  - question: Someone gives you 00:50:56:00:04:02 as a WWPN. What is wrong?
    options: [It has 6 bytes, It starts with zeros, Nothing]
    answer: It has 6 bytes
    why: A WWPN has 8 bytes. Six bytes is a MAC address, which belongs to an Ethernet card.
  - question: Two servers use one storage port. How many zones do you plan?
    options: [One with all three, Two with one server each, None]
    answer: Two with one server each
    why: Each server gets its own zone, and the storage port appears in both.
  - question: When is a zoning change finished?
    options: [When the config is saved, When every server has been tested, When the switch prompt returns]
    answer: When every server has been tested
    why: The switch accepts a wrong WWPN without complaint, so only a test shows that it works.
links:
  - { title: "NetApp: FC configuration best practices", url: "https://docs.netapp.com/us-en/ontap/san-config/fc-config-best-practices.html" }
  - { title: "NetApp: FC and FCoE zoning", url: "https://docs.netapp.com/us-en/ontap/san-config/fibre-channel-fcoe-zoning-concept.html" }
---
## Why plan at all

A switch accepts almost anything you type. If you give an alias the wrong WWPN, there is no error. The server simply never sees its disk, and you find out later.

A sheet lets you catch that first. It also gives a colleague something to check, and it records what you meant to do.

## What to write down

Work in the same order as the switch does:

1. **Aliases**: one name for each WWPN.
2. **Zones**: which aliases belong together.
3. **Config**: which zones go live together.

## Get the WWPNs from the source

Notes and labels go out of date. Read each WWPN from the switch or the server, then copy and paste it. Never retype it.

Two checks catch most typing mistakes:

- Count the pairs. There must be **eight**. Six pairs is a MAC address.
- Look for the same WWPN twice. Two aliases should not share one.

## Names that explain themselves

Pick one pattern and keep to it:

- Alias: device and port, such as `esx01_hba0`.
- Zone: who talks to whom, such as `z_esx01_array01`.
- Config: the fabric it belongs to, such as `PROD_A`.

Names are case sensitive. `ESX01_hba0` and `esx01_hba0` are two different aliases.

## One server per zone

Put one server port in each zone, plus the storage port it needs. The storage port may appear in many zones.

This keeps servers apart, and it makes changes safer. You can edit one server's zone and leave the rest alone.

## Before and after

Before you enable a config, compare `cfgshow` with your sheet. Check that nothing already in use is missing, because enabling replaces the whole active config.

Afterwards, test every server. One working server does not prove that the other works.
