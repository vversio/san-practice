---
title: Block storage, Fibre Channel and WWPNs
quiz:
  - question: A server needs a disk it can format itself. Which kind of storage is that?
    options: [Block, File, Object]
    answer: Block
    why: Block storage hands over raw blocks, so the server puts its own file system on them.
  - question: A host has one adapter card with two ports. How many WWPNs does it have?
    options: [One, Two, None until it is zoned]
    answer: Two
    why: Each port has its own WWPN. The card as a whole also has a WWNN.
  - question: A device has a cable but is not in the name server. What do you check first?
    options: [The zoning, The LUN mapping, The link and the switch port]
    answer: The link and the switch port
    why: A device that has not logged in cannot be helped by zoning or mapping yet.
links:
  - { title: "NetApp: SAN provisioning with FC", url: "https://docs.netapp.com/us-en/ontap/san-admin/san-provisioning-fc-concept.html" }
  - { title: "Brocade: Fabric OS Command Reference (v5.1.0)", url: "https://h10032.www1.hp.com/ctg/Manual/c00657482.pdf" }
---
## Three kinds of storage

- **File storage** shares folders. The storage system owns the file system.
- **Object storage** keeps whole items with a key, usually reached over HTTP.
- **Block storage** gives a server raw blocks. To the server it looks like a local disk.

A SAN, or storage area network, carries block storage.

## The network that carries it

**Fibre Channel** is a network built for storage. It has its own switches and its own adapters, called **HBAs**. A set of connected switches is a **fabric**.

**iSCSI** does the same job over ordinary Ethernet. The labs here use Fibre Channel.

## Names: WWNN and WWPN

Every Fibre Channel device has permanent 8-byte names:

- A **WWNN** names the whole device, or node.
- A **WWPN** names one port on it.

A card with two ports has one WWNN and two WWPNs. You will nearly always work with the WWPN, because a cable goes to a port, not to a device.

A MAC address looks similar but has only 6 bytes. If you count six pairs, you have copied the wrong value.

## Addresses

When a device comes online, it logs in to the switch and gets a short address, such as `030500`:

- `03` is the switch's domain ID.
- `05` is the port.
- `00` is not used here.

The address changes if you move the cable. The WWPN does not.

## Two commands to start with

`switchshow` lists the ports and what is on them. `nsshow` lists the devices that have logged in.

If a device is missing from `nsshow`, stop there. Check the cable and the port before you look at zoning.
