/** The two ideas side by side: a NAS shares folders, a SAN gives a server a disk. */
export function PathPicture() {
  const box = (x: number, y: number, w: number, name: string, note: string) => (
    <g>
      <rect className="device" x={x} y={y} width={w} height="52" rx="6" />
      <text className="device-name" x={x + w / 2} y={y + 22} textAnchor="middle">{name}</text>
      <text x={x + w / 2} y={y + 41} textAnchor="middle">{note}</text>
    </g>
  );
  return (
    <figure className="topology">
      <svg viewBox="0 0 400 216" role="img" aria-label="With a NAS, your computer goes over the office network to a shared folder. With a SAN, a server goes through a SAN switch to its own disk, called a LUN, on a storage array.">
        <text className="device-name" x="1" y="14">NAS: shares folders</text>
        <line className="cable" x1="105" y1="50" x2="295" y2="50" />
        <text x="200" y="42" textAnchor="middle">office network</text>
        {box(1, 24, 104, "Computer", "asks for a file")}
        {box(295, 24, 104, "NAS", "shared folder")}

        <text className="device-name" x="1" y="122">SAN: gives a server a disk</text>
        <line className="cable" x1="105" y1="158" x2="295" y2="158" />
        {box(1, 132, 104, "Server", "with an HBA")}
        {box(148, 132, 104, "SAN switch", "who may talk")}
        {box(295, 132, 104, "Array", "LUN = a disk")}
        <text x="200" y="208" textAnchor="middle">storage network, separate from the office network</text>
      </svg>
      <figcaption>A NAS hands over files. A SAN hands over a disk, and the server looks after the files.</figcaption>
    </figure>
  );
}
