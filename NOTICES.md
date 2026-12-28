# Notices

## Copied files

### san-conv
- Source: https://github.com/fjacquet/san-conv, commit `5b2bc85`
- License: MIT, see `third_party/san-conv/LICENSE`
- Files: `cfgshow_basic.cfg` and `cli_basic.cfg` from `testdata/brocade/`, used only by tests
- Changes: line endings only

## Reference used for command output

**Fabric OS Command Reference Manual**, publication 53-1000044-01, 27 January 2006, for Fabric OS v5.1.0.
No text is copied beyond the short prompts and labels a simulator needs.

| Output | Compared with that manual |
|---|---|
| `cfgenable`, `cfgsave` | Questions and success messages match |
| `cfgshow`, `alishow`, `zoneshow`, `nsshow` | Same fields and order. Exact spacing is not certain |
| Name and member rules | Match |
| `switchshow` | The manual shows older columns. The header labels, the columns and the `No_Light`, `No_Module` and `Disabled` rows agree with a summary of a newer reference, 53-1002746-01. Spacing is not certain |
| `portshow` | Fields and their order come from this manual. Several fields are left out |
| `portenable`, `portdisable`, `portstatsclear` | Print nothing in the examples |

Newer sources, for commands that have changed since:

- `porterrshow`: column names and order from two NetApp Knowledge Base articles on this command. Columns are set closer together here so the table fits.
- `configupload`: questions from a Fabric OS administrator's guide, 53-1001763-02. The `sftp` choice comes from the 8.0.1 reference, seen only in a search result.
- Advice on reading and clearing counters: the same NetApp articles.

Not confirmed by any source we could open:

- The switch type `71.2`, the `No_Sync` state of a disabled port, and the numbers before `No_Module`, `No_Light` and `No_Sync` in `portshow`.
- The `no configuration defined` line, and the `rbash: ...: command not found` error.
- Node names in `nsshow`. The lab model has none, so they are derived from the port name.

Host commands:

- `rescan-scsi-bus.sh`: labels and summary lines follow the script itself, version 20260526, in https://github.com/doug-gilbert/sg3_utils. Nothing is copied from it but short labels.
- `multipath -ll`: the layout follows the examples in the Ubuntu Server documentation, https://github.com/canonical/ubuntu-server-documentation (common multipath tasks and procedures). The simulator shows one group of paths and no `alua` handler.
- `lsblk` and the `-bash: ...: command not found` error: **not confirmed**, no example could be opened. A LUN with one path still gets a multipath name, which is how the SUSE storage guide describes the `greedy` setting.
- Vendor and model names, disk sizes of the server and WWIDs are invented.

Complete Fabric OS references for 7.x to 9.x could not be opened, only single pages. Newer versions also allow more characters in names.

Messages that start with `lab:` are written for this simulator. A real switch words them differently.
