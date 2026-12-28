import type { Counts } from "./ports";

export type Wwn = string; // lowercase, exactly 8 bytes: "10:00:00:00:c9:00:00:01"

export interface Zoning {
  aliases: Record<string, Wwn[]>;
  zones: Record<string, string[]>; // members are alias names or WWNs
  configs: Record<string, string[]>; // zone names
}

export interface Switch {
  id: string;
  name: string;
  domain: number;
  wwn: Wwn;
  defaultZone: "noaccess" | "allaccess"; // always set by the lab file
  ports: {
    index: number;
    enabled: boolean;
    name?: string; // the label an administrator gave it
    dark?: boolean; // a cable is in, but no light arrives from the other end
    counts?: Counts; // since they were last cleared
    growth?: Counts; // what each further look adds
  }[];
  backup?: string; // the file its configuration was last uploaded to
  working: Zoning; // edits not yet saved
  saved: Zoning; // the defined configuration
  effective: null | { name: string; zones: Record<string, Wwn[]> };
}

export interface Host {
  id: string;
  name: string;
  autoRescan: boolean;
  hbas: { wwpn: Wwn; port: string | null }[]; // port is "switchId/index"
  visibleLuns: string[]; // updated by a rescan
}

export interface StorageArray {
  id: string;
  name: string;
  ports: { name: string; wwpn: Wwn; port: string | null }[];
  luns: { id: number; name: string; sizeGb: number; mappedTo: string[] }[];
}

export interface World {
  switches: Switch[];
  hosts: Host[];
  arrays: StorageArray[];
}
