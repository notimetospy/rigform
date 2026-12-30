export function license(m) {
  const label = m.license?.label;
  if (label === "CC Attribution" || m.license?.slug === "by") return "by";
  if (label === "CC0" || label === "CC Zero" || m.license?.slug === "cc0")
    return "cc0";
}
export function query(p) {
  const chip = (p.name + " " + p.spec).match(
    /(?:RTX|GTX|RX|ARC)\s*[AB]?\d{3,4}(?:\s*(?:ti|xtx|xt|super))*/i,
  )?.[0];
  return p.category === "gpu" && chip
    ? chip.toUpperCase().replace(/\s+/g, " ")
    : p.name.trim();
}
function key(s) {
  return s
    .toLowerCase()
    .replace(/founder'?s? edition/g, "fe")
    .replace(
      /\b(?:free|download|now|realistic|graphics card|motherboard|gpu|3d|model|geforce|radeon)\b/g,
      "",
    )
    .replace(/[^a-z0-9]/g, "");
}
export function matches(p, title) {
  if (
    /low.poly|stylized|replica box|cartoon|fan only|concept|mock.up|placeholder|\bbox\b/i.test(
      title,
    )
  )
    return false;
  let name = p.name;
  if (p.category === "gpu" && !/(?:rtx|gtx|rx|arc)\s*[ab]?\d/i.test(name))
    name += " " + query(p);
  if (!/\d/.test(name)) return false;
  const canonical = (s) => {
    const k = key(s);
    return k.includes("fe") ? k.replace("fe", "") + "fe" : k;
  };
  const variants = [name];
  if (!key(name).startsWith(key(p.brand))) variants.push(p.brand + " " + name);
  return variants.some((s) => canonical(s) === canonical(title));
}
