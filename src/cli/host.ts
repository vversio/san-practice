import type { Host, World } from "../engine/model";
import { rescanHost, tracePaths } from "../engine/paths";
import type { Cli, Command, Reply } from "./shell";

// Output shapes follow the sources listed in NOTICES.md. Text with no source starts with "lab:".
const lab = (text: string): Reply => ({ output: `lab: ${text}` });

interface Disk {
  lun: { name: string; sizeGb: number };
  address: [number, number, number, number]; // host, channel, target, LUN
  map: number; // which multipath device it belongs to
  wwid: string;
}

/** One disk for each working path. SCSI host 0 is the server's own disk, so HBAs start at 1. */
function disks(world: World, host: Host): Disk[] {
  const found = world.arrays.flatMap((array) =>
    array.luns.flatMap((lun) =>
      tracePaths(world, host.id, lun.name)
        .filter((p) => p.blockedBy === null)
        .map((p) => ({
          lun,
          address: [host.hbas.findIndex((h) => h.wwpn === p.hba) + 1, 0, array.ports.findIndex((t) => t.name === p.arrayPort), lun.id] as Disk["address"],
          wwid: `360000000${array.ports[0]!.wwpn.replaceAll(":", "")}${lun.id.toString(16).padStart(8, "0")}`,
        })),
    ),
  );
  const maps = [...new Set(found.map((d) => d.wwid))];
  return found
    .map((d) => ({ ...d, map: maps.indexOf(d.wwid) }))
    .sort((a, b) => a.address[0] - b.address[0] || a.address[2] - b.address[2] || a.address[3] - b.address[3]);
}

// shortcut: names run out after 25 disks, use two letters if a lab ever needs more
const letter = (n: number): string => String.fromCharCode(97 + n);
const sd = (i: number): string => `sd${letter(i + 1)}`; // sda is the server's own disk
const minor = (i: number): string => `8:${(i + 1) * 16}`;

function lsblk(all: Disk[]): string {
  const row = (name: string, number: string, size: string, type: string, mount = "") => {
    const [major, min] = number.split(":");
    return `${name.padEnd(8)} ${major!.padStart(3)}:${min!.padEnd(3)}  0 ${size.padStart(5)}  0 ${type.padEnd(5)} ${mount}`.trimEnd();
  };
  return [
    `${"NAME".padEnd(8)} MAJ:MIN RM  SIZE RO TYPE  MOUNTPOINTS`,
    row("sda", "8:0", "40G", "disk"),
    row("├─sda1", "8:1", "1G", "part", "/boot"),
    row("└─sda2", "8:2", "39G", "part", "/"),
    ...all.flatMap((d, i) => [
      row(sd(i), minor(i), `${d.lun.sizeGb}G`, "disk"),
      row(`└─mpath${letter(d.map)}`, `253:${d.map}`, `${d.lun.sizeGb}G`, "mpath"),
    ]),
  ].join("\n");
}

function multipath(all: Disk[]): string {
  return [...new Set(all.map((d) => d.map))].sort((a, b) => a - b).flatMap((map) => {
    const paths = all.flatMap((d, i) => (d.map === map ? [`${d.address.join(":")} ${sd(i)} ${minor(i)} active ready running`] : []));
    const { wwid, lun } = all.find((d) => d.map === map)!;
    return [
      `mpath${letter(map)} (${wwid}) dm-${map} LAB,DISK`,
      `size=${lun.sizeGb < 10 ? lun.sizeGb.toFixed(1) : lun.sizeGb}G features='0' hwhandler='0' wp=rw`,
      "`-+- policy='service-time 0' prio=1 status=active",
      ...paths.map((p, i) => `  ${i < paths.length - 1 ? "|" : "`"}- ${p}`),
    ];
  }).join("\n");
}

function rescanReport(host: Host, before: Disk[], after: Disk[]): string {
  const two = (n: number) => String(n).padStart(2, "0");
  const entry = (status: string, [h, c, t, l]: Disk["address"]) => [
    ` Scanning for device ${h} ${c} ${t} ${l} ...`,
    `${status}: Host: scsi${h} Channel: ${two(c)} Id: ${two(t)} Lun: ${two(l)}`,
    `      Vendor: ${"LAB".padEnd(8)} Model: ${"DISK".padEnd(16)} Rev: 0001`,
    `      Type:   ${"Direct-Access".padEnd(17)}                ANSI SCSI revision: 06`,
  ];
  const isOld = (d: Disk) => before.some((b) => b.address.join() === d.address.join());
  const added = after.filter((d) => !isOld(d));
  return [
    "Scanning SCSI subsystem for new devices",
    "Scanning host 0 for  SCSI target IDs 0 1 2 3 4 5 6 7, all LUNs",
    ...entry("OLD", [0, 0, 0, 0]),
    ...host.hbas.flatMap((_, i) => [
      `Scanning host ${i + 1} for  all SCSI target IDs, all LUNs`,
      ...after.filter((d) => d.address[0] === i + 1).flatMap((d) => entry(isOld(d) ? "OLD" : "NEW", d.address)),
    ]),
    `${added.length} new or changed device(s) found.`,
    ...added.map((d) => `\t[${d.address.join(":")}]`),
    "0 remapped or resized device(s) found.",
    "0 device(s) removed.",
  ].join("\n");
}

const PORT_NAME = /^\/sys\/class\/fc_host\/host(\*|\d+)\/port_name$/;
const OTHER_COMMANDS = new Set(
  "awk blkid cd clear cp df dmesg echo exit fdisk find grep ip less ls lsscsi man mkdir mkfs mount mv parted ping ps pwd rm sudo systemctl systool tail top umount vi vim".split(" "),
);

export function hostCli(hostId: string): Cli {
  const find = (world: World): Host => world.hosts.find((h) => h.id === hostId)!;

  const commands: Record<string, Command> = {
    cat: {
      summary: "Show a file. Here: /sys/class/fc_host/host*/port_name, the WWPN of each HBA port",
      run(world, args) {
        if (args.length !== 1) return lab("use cat with one file name.");
        const which = PORT_NAME.exec(args[0]!)?.[1];
        const names = find(world).hbas.map((h) => `0x${h.wwpn.replaceAll(":", "")}`);
        const chosen = which === "*" ? names : which ? names.slice(Number(which) - 1, Number(which)) : [];
        return Number(which) !== 0 && chosen.length ? { output: chosen.join("\n") } : { output: `cat: ${args[0]}: No such file or directory` };
      },
    },
    lsblk: {
      summary: "List the disks this server has",
      run: (world, args) => (args.length ? lab("options for lsblk are not simulated.") : { output: lsblk(disks(world, find(world))) }),
    },
    "multipath": {
      summary: "With -ll, list each LUN and the paths that lead to it",
      run(world, args) {
        if (args.join(" ") !== "-ll") return lab("only multipath -ll is simulated.");
        return { output: multipath(disks(world, find(world))) };
      },
    },
    "rescan-scsi-bus.sh": {
      summary: "Look for new disks",
      run(world, args) {
        if (args.length) return lab("options for rescan-scsi-bus.sh are not simulated.");
        const next = rescanHost(world, hostId);
        return { world: next, output: rescanReport(find(world), disks(world, find(world)), disks(next, find(next))) };
      },
    },
    help: {
      summary: "List the commands in this lab",
      run: () => ({ output: Object.entries(commands).map(([name, c]) => `${name.padEnd(20)}${c.summary}`).join("\n") }),
    },
  };

  return {
    exactCase: true,
    prompt: (world) => `[root@${find(world).name} ~]# `,
    commands,
    unknown: (name) => (OTHER_COMMANDS.has(name) ? `${name} is not simulated in this lab.` : `-bash: ${name}: command not found`),
  };
}
