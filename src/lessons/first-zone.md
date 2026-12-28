---
title: Zoning
quiz:
  - question: You create a zone and a config, then save. What changes for the host?
    options: [It sees the LUN, Nothing yet, It loses its other LUNs]
    answer: Nothing yet
    why: Saving stores the definition. Only enabling a config changes what the switch enforces.
  - question: Why is one host port per zone a good habit?
    options: [Hosts cannot disturb each other, It makes the link faster, Switches allow nothing else]
    answer: Hosts cannot disturb each other
    why: Two hosts have no reason to talk over the SAN, so keep them in separate zones.
  - question: You change an alias that an active zone uses. When does it take effect?
    options: [At once, After a save, After the config is enabled again]
    answer: After the config is enabled again
    why: The active config holds a copy of the WWPNs from the moment it was enabled.
links:
  - { title: "NetApp: FC and FCoE zoning", url: "https://docs.netapp.com/us-en/ontap/san-config/fibre-channel-fcoe-zoning-concept.html" }
  - { title: "NetApp: FC configuration best practices", url: "https://docs.netapp.com/us-en/ontap/san-config/fc-config-best-practices.html" }
  - { title: "Brocade: Fabric OS Command Reference (v5.1.0)", url: "https://h10032.www1.hp.com/ctg/Manual/c00657482.pdf" }
---
## Why zoning exists

A fabric can hold hundreds of devices. Without limits, a server could reach storage that belongs to another server, and damage it.

A **zone** is a list of devices that may talk to each other. If two devices share no active zone, the switch keeps them apart.

## Three layers

1. An **alias** is a readable name for a WWPN.
2. A **zone** is a set of aliases or WWPNs.
3. A **config** is a set of zones.

Only one config can be active on a fabric at a time.

## Defined and effective

This is what catches most beginners. A switch keeps two things:

- The **defined** configuration is everything you have written down.
- The **effective** configuration is what the switch enforces now.

Creating a zone changes only the first. So does saving. The host sees nothing new until you **enable** the config.

Enabling also takes a copy. Every alias is replaced by its WWPN at that moment. If you edit an alias later, enable the config again.

## Enabling replaces everything

Enabling a config replaces the active one. If you enable a config that leaves out a zone, the devices in that zone lose contact. Before you enable a config on real equipment, compare it with the active one.

## A good habit

Put **one host port** in each zone, with the storage ports it needs. This is called single-initiator zoning. Hosts have no reason to talk to each other over the SAN, and separate zones stop one host's problems from reaching another.

Use names that say what is inside, such as `z_esx01_array01`.

## Zoning is not the whole path

A zone lets a host reach a storage port. The array must also **map** the LUN to that host. If zoning is right and the LUN is still missing, check the mapping next.
