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
| `switchshow` | **Not confirmed.** The manual shows older columns (`Area Slot Port Media Speed State`) and no `zoning` line. The layout here follows the build prompt |

Not confirmed by any source we could open:

- The `switchshow` port states for an empty or a disabled port, and the switch type `71.2`.
- The `no configuration defined` line, and the `rbash: ...: command not found` error.
- Node names in `nsshow`. The lab model has none, so they are derived from the port name.

Newer Fabric OS references (7.x to 9.x) could not be opened. Newer versions also allow more characters in names.

Messages that start with `lab:` are written for this simulator. A real switch words them differently.
