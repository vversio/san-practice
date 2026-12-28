import { parseLab, type RawLab } from "./load";

// File names start with a number, which sets the learning order.
const files = import.meta.glob<RawLab>("./*.yaml", { eager: true, import: "default" });

export const labs = Object.keys(files).sort().map((path) => parseLab(files[path]!));
