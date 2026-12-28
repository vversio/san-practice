---
title: LUNs, mapping and rescans
quiz:
  - question: You create a LUN and do nothing else. Which servers can use it?
    options: [All of them, None of them, The nearest one]
    answer: None of them
    why: The array offers a LUN only to the servers it is mapped to.
  - question: Why check the WWPN before you map a LUN?
    options: [To make the disk faster, To be sure it goes to the right server, To choose the size]
    answer: To be sure it goes to the right server
    why: The array recognizes a server by its WWPN, not by the name people use for it.
  - question: Zoning and mapping are right, but lsblk shows nothing new. What is left?
    options: [Rescan the server, Create the LUN again, Replace the cable]
    answer: Rescan the server
    why: A server may keep its old list of disks until it is told to look again.
links:
  - { title: "Synology: hosts in SAN Manager", url: "https://kb.synology.com/en-in/DSM/help/ScsiTarget/host?version=7" }
  - { title: "NetApp: SAN provisioning with FC", url: "https://docs.netapp.com/us-en/ontap/san-admin/san-provisioning-fc-concept.html" }
  - { title: "SUSE: Managing multipath I/O", url: "https://documentation.suse.com/sles/15-SP6/html/SLES-all/cha-multipath.html" }
---
## Two locks on one door

Zoning and mapping both limit access, in different places:

- **Zoning** is on the switch. It decides which devices may talk.
- **Mapping** is on the array. It decides which LUNs each server is offered.

A server needs both. Zoning without mapping lets it reach the array, which then offers it nothing. Some vendors call mapping **LUN masking**.

## Why mapping matters so much

One array can hold LUNs for many servers. If you map a LUN to the wrong server, it could format a disk that is already in use. So check the WWPN first, on the server itself.

Mapping one LUN to several servers is correct only when they are built to share it, such as a VMware cluster.

## The rescan

A server makes a list of its disks when it starts. A LUN that you map later may not be on that list. A **rescan** makes the server look again, without a restart.

## What Linux shows

`lsblk` lists disks. The server's own disk is usually `sda`. In these labs the next one is `sdb`.

Below it you see `mpatha`. This is the **multipath** name. A LUN often has several paths, and Linux sees each path as a separate disk. Multipath joins them into one. Use the multipath name, so the server keeps working if a path fails.

`multipath -ll` lists each LUN and its paths.

## The same ideas, other names

- **Synology SAN Manager**: also says LUN and host. You give the host permission to use the LUN.
- **HPE 3PAR and Primera**: a LUN is a **virtual volume**. You export it to a host.

HPE calls the finished pairing a **VLUN**.
