import { useState, type FormEvent } from "react";
import type { World } from "../engine/model";
import { createLun, setMapping, type StorageError } from "../engine/storage";

const ERRORS: Record<StorageError, string> = {
  "bad-name": "Start the name with a letter, then use letters, digits and underscores.",
  "bad-size": "The size must be a whole number of GB, from 1 to 65536.",
  exists: "A LUN with this name already exists.",
};

interface Props {
  id: string;
  hidden: boolean;
  world: World;
  onChange(did: string, world: World): void;
}

/** What an array's management page does: create LUNs and choose which hosts may use them. */
export function ArrayPanel({ id, hidden, world, onChange }: Props) {
  const [name, setName] = useState("");
  const [size, setSize] = useState("");
  const [message, setMessage] = useState({ ok: true, text: "" });
  const array = world.arrays.find((a) => a.id === id)!;

  const create = (e: FormEvent) => {
    e.preventDefault();
    const result = createLun(world, id, name.trim(), Number(size));
    if (!result.ok) return setMessage({ ok: false, text: ERRORS[result.error] });
    onChange(`Create LUN ${name.trim()}, ${Number(size)} GB, on ${array.name}`, result.value);
    setMessage({ ok: true, text: `LUN ${name.trim()} is created. No host can use it until you map it.` });
    setName("");
    setSize("");
  };

  const map = (lun: string, host: World["hosts"][number], mapped: boolean) => {
    const did = mapped ? `Map LUN ${lun} to host ${host.name}` : `Remove the mapping of LUN ${lun} to host ${host.name}`;
    onChange(did, setMapping(world, lun, host.id, mapped));
    setMessage({ ok: true, text: `LUN ${lun} is ${mapped ? "now" : "no longer"} mapped to ${host.name}.` });
  };

  return (
    <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} className="panel" hidden={hidden}>
      <h2>Create a LUN</h2>
      <form onSubmit={create}>
        <label>Name <input type="text" autoComplete="off" spellCheck={false} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Size in GB <input type="text" inputMode="numeric" autoComplete="off" value={size} onChange={(e) => setSize(e.target.value)} /></label>
        <button type="submit">Create LUN</button>
      </form>
      <p aria-live="polite" className={message.ok ? "ok" : "bad"}>{message.text}</p>

      <h2>LUNs and mapping</h2>
      {array.luns.length === 0 && <p>This array has no LUNs yet.</p>}
      {array.luns.map((lun) => (
        <fieldset key={lun.name}>
          <legend>{lun.name}, {lun.sizeGb} GB</legend>
          {world.hosts.map((host) => (
            <label key={host.id}>
              <input type="checkbox" checked={lun.mappedTo.includes(host.id)} onChange={(e) => map(lun.name, host, e.target.checked)} />{" "}
              Map to {host.name} <code>{host.hbas.map((h) => h.wwpn).join(", ")}</code>
            </label>
          ))}
        </fieldset>
      ))}
      <p className="muted">
        Other names for the same thing: Synology SAN Manager also says LUN, and gives a host permission to use it.
        HPE 3PAR and Primera call it a virtual volume, and export it to a host.
      </p>
    </div>
  );
}
