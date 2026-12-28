---
title: From NAS to SAN
picture: true
quiz:
  - question: What does a server get from a SAN?
    options: [A shared folder, Something that looks like its own disk, A web page]
    answer: Something that looks like its own disk
    why: The server formats a LUN and puts its own files on it, as it would with a disk inside the case.
  - question: Which part joins the cables from servers and storage?
    options: [The SAN switch, The HBA, The LUN]
    answer: The SAN switch
    why: The HBA is the card in the server, and the LUN is the disk space the storage offers.
  - question: The cables are fine, but a server cannot see its LUN. What do you check next?
    options: [Whether the switch lets the two devices talk, The files on the LUN, The server's web browser]
    answer: Whether the switch lets the two devices talk
    why: Follow the path in order. After the cable comes zoning, then mapping, then the rescan.
links:
  - { title: "Synology: LUNs in SAN Manager", url: "https://kb.synology.com/en-nz/DSM/help/ScsiTarget/lun?version=7" }
  - { title: "NetApp: SAN provisioning with FC", url: "https://docs.netapp.com/us-en/ontap/san-admin/san-provisioning-fc-concept.html" }
---
## What you may already know

A **NAS** is a box of disks on your network. It shares **folders**. Your computer asks for a file, and the NAS finds it. Many people can open the same folder.

## What a SAN does instead

A **SAN** gives a server something that looks like its own **disk**. The server formats it and stores its own files on it. The storage does not know what those files are.

This suits databases and virtual machines, which want a disk of their own and not a shared folder.

Some boxes do both. A Synology NAS can share folders and also offer disks.

## The parts, in order

1. **Host**: the server that needs a disk.
2. **HBA**: a card in the host for storage traffic. It is like a network card.
3. **SAN switch**: where cables from hosts and storage meet.
4. **Storage array**: a cabinet full of disks.
5. **LUN**: a piece of that space, offered to a host as one disk.

## Four things that must be right

A host can use a LUN only when all of these are true:

1. **Link**: the cables are in and the ports are switched on.
2. **Zoning**: the switch lets these two devices talk.
3. **Mapping**: the array offers this LUN to this host.
4. **Rescan**: the host has looked for new disks.

If a disk is missing, check them in this order. The Topology picture in every lab shows which one is in the way.

## Why it is so strict

At home, any computer can usually reach the NAS. On a SAN that is dangerous. If two servers write to the same disk without knowing about each other, they can destroy the data. So each server should reach only its own LUNs.

## How to use the labs

Read a step, type the commands, then press **Check**. You cannot break anything. **Reset lab** starts again from the beginning.

Words with a dotted line have a short explanation. Select one to read it.
