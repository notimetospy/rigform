"use client";
import { HardwareIcon, Measurement } from "./HardwareIcon";
import {
  Info,
  Eye,
  EyeOff,
  Shapes,
  ArrowUpRight,
  SlidersHorizontal,
} from "lucide-react";
import { useMemo, useEffect, useRef, useState } from "react";
import {
  Box,
  RotateCcw,
  Maximize,
  Minimize,
  Camera,
  ChevronDown,
  ChevronRight,
  Pencil,
  Bookmark,
  Share2,
  ShieldCheck,
  TriangleAlert,
  Zap,
  X,
  Check,
  Plus,
  Mouse,
  Move3d,
  Search,
  Undo2,
  Redo2,
  Folder,
  Copy,
  Trash2,
  Ruler,
} from "lucide-react";
import { catalog, categories, evaluate, initial, valid } from "./catalog";
import ModelPanel, {
  Studio,
  useExactModels,
} from "../src/components/three/ModelPanel";
const modelSlots = [
  "case",
  "cpu",
  "mobo",
  "gpu",
  "ram",
  "storage",
  "cooler",
  "psu",
  "fan",
];
const money = (n: number) => (!n ? "—" : "$" + n.toLocaleString("en-US"));

const total = catalog.reduce((n, r) => n + r.length, 0).toLocaleString("en-US");
const pageSize = 40;
const base = {
  name: "Midnight Frost",
  build: initial.with(0, 4),
  color: "#62e5ff",
};
const founders = {
  name: "O11 Founders",
  build: [1, 19, 861, 254, 169, 3, 3, 4, 231],
  color: "#62e5ff",
};
const atelier = {
  name: "O11 Strix",
  build: [1, 3, 4, 4, 4, 3, 3, 4, 3],
  color: "#62e5ff",
};
const showcase = {
  name: "O11 Studio",
  build: [1, 0, 0, 4, 3, 3, 0, 0, 0],
  color: "#62e5ff",
};
type Rig = typeof base;
function isRig(v: Rig) {
  return (
    v &&
    typeof v.name === "string" &&
    valid(v.build) &&
    /^#[0-9a-f]{6}$/i.test(v.color)
  );
}
export default function Page() {
  const { models, progress, count: libraryCount } = useExactModels();
  const assets = useMemo(
    () => models.map((m) => ({ ...m, slot: modelSlots.indexOf(m.category) })),
    [models],
  );
  const distinct = assets.length;
  const modelId = (i: number, j: number) =>
    assets.find((m) => m.slot === i && m.index === j)?.slug;
  const imported = (i: number, j: number) => !!modelId(i, j);
  const label = (i: number, j: number) =>
    imported(i, j) ? "Scale checked" : "3D unavailable";
  const [focusSlot, setFocusSlot] = useState(0);
  const [modelSlug, inspectModel] = useState<string | null>(null);
  const [rig, set] = useState(base),
    [saved, save] = useState<Rig[]>([]),
    [past, undo] = useState<Rig[]>([]),
    [future, redo] = useState<Rig[]>([]);
  const [dialog, open] = useState(""),
    [slot, pick] = useState(0),
    [filter, toggle] = useState(false),
    [gallery, setGallery] = useState(false),
    [page, setPage] = useState(0),
    [onlyModels, setOnlyModels] = useState(false),
    [query, search] = useState("");
  const [limit, show] = useState(40),
    [archive, browse] = useState(false),
    [reference, loadReference] = useState<
      [number, string, string, number][] | null
    >(null),
    [failed, fail] = useState(false);
  useEffect(() => {
    if (!archive || reference) return;
    let live = true;
    fetch("/reference.json")
      .then((r) => r.json())
      .then((rows) => {
        if (live) loadReference(rows);
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [archive, reference]);
  const [view, camera] = useState("Perspective"),
    [reset, home] = useState(0),
    [glass, panel] = useState(true),
    [full, expand] = useState(false),
    [menu, pop] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  const { build, name } = rig,
    { parts, price, watts, issues } = evaluate(build);
  const available = assets.filter((p) => build[p.slot] === p.index);
  const active = available.find((p) => p.slot === focusSlot) ?? available[0];
  function change(values: Partial<Rig>) {
    undo([...past, rig]);
    redo([]);
    set({ ...rig, ...values });
  }
  function select(i: number) {
    pick(i);
    toggle(false);
    setOnlyModels(false);
    setGallery(false);
    setPage(0);
    show(40);
    browse(false);
    search("");
    open("Choose a component");
    pop("");
  }
  function store(items: Rig[]) {
    try {
      localStorage.setItem("rigform", JSON.stringify(items));
      save(items);
      return true;
    } catch {
      open("Storage unavailable");
      return false;
    }
  }
  useEffect(() => {
    try {
      if (new URLSearchParams(location.search).has("gallery")) {
        inspectModel("");
      }
      if (new URLSearchParams(location.search).get("build") === "o11")
        set(showcase);
      if (new URLSearchParams(location.search).get("build") === "strix")
        set(atelier);
      if (new URLSearchParams(location.search).get("build") === "founders")
        set(founders);
      const hash = location.hash.slice(1);
      if (hash) {
        const r = JSON.parse(decodeURIComponent(hash));
        if (isRig(r)) set(r);
      }
    } catch {
      open("Invalid build link");
    }
    try {
      save(JSON.parse(localStorage.getItem("rigform") || "[]").filter(isRig));
    } catch {}
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        inspectModel(null);
        expand(false);
        pop("");
        if (!modal.current?.open) expand(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        select(-1);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (dialog) modal.current?.showModal();
    else modal.current?.close();
  }, [dialog]);
  const link =
    dialog === "Share build"
      ? location.href.split("#")[0] +
        "#" +
        encodeURIComponent(JSON.stringify(rig))
      : "";
  const tokens = query.trim().toLowerCase().split(/\s+/);
  const matches = (s: string) =>
    tokens.every((t) => s.toLowerCase().includes(t));
  const references = useMemo(
    () =>
      archive && reference
        ? reference.filter(
            ([i, n, d]) =>
              (slot === -1 || slot === i) &&
              matches(categories[i] + " " + n + " " + d),
          )
        : [],
    [archive, reference, slot, query],
  );
  const entries = useMemo(() => {
    const result: {
      p: (typeof catalog)[number][number];
      i: number;
      j: number;
      next: number[];
      clash: ReturnType<typeof evaluate>["issues"];
    }[] = [];
    if (dialog !== "Choose a component" || archive) return result;
    const seen = new Map<string, number>();
    catalog.forEach((list, i) => {
      if (slot !== -1 && slot !== i) return;
      list.forEach((p, j) => {
        if (
          ((gallery || onlyModels) && !imported(i, j)) ||
          (query && !matches(categories[i] + " " + p.join(" ")))
        )
          return;
        const id = modelId(i, j);
        if (gallery && id && seen.has(id) && j !== build[i]) return;
        const next = build.with(i, j);
        const clash = filter
          ? evaluate(next).issues.filter((v) => v.slots.includes(i))
          : [];
        if (!filter || !clash.length) {
          if (gallery && id) {
            const position = seen.get(id);
            if (position !== undefined) {
              result[position] = { p, i, j, next, clash };
              return;
            }
            seen.set(id, result.length);
          }
          result.push({ p, i, j, next, clash });
        }
      });
    });

    const ranked = new Set<string>();
    const priority = (e: (typeof result)[number]) => {
      const id = modelId(e.i, e.j);
      if (!id) return 2;
      if (ranked.has(id)) return 1;
      ranked.add(id);
      return 0;
    };
    const groups = [[], [], []] as (typeof result)[];
    for (const entry of result) groups[priority(entry)].push(entry);
    return groups.flat();
  }, [
    build,
    query,
    filter,
    onlyModels,
    dialog,
    archive,
    slot,
    gallery,
    assets,
  ]);
  const pages = Math.ceil(entries.length / pageSize);
  const current = Math.min(page, Math.max(0, pages - 1));
  const visible = entries.slice(current * pageSize, (current + 1) * pageSize);

  function shot() {
    const canvas = document.querySelector("canvas");
    if (!canvas) return;
    const a = document.createElement("a");
    a.download = name + ".png";
    a.href = canvas.toDataURL();
    a.click();
  }
  return (
    <main className={full ? "full" : ""} onClick={() => pop("")}>
      {modelSlug !== null && (
        <ModelPanel
          key={modelSlug}
          initial={modelSlug}
          installed={Object.fromEntries(
            modelSlots.map((k, i) => [k, build[i]]),
          )}
          install={(cat, index) => {
            const slot = modelSlots.indexOf(cat);
            if (slot >= 0) {
              change({ build: build.with(slot, index) });
              setFocusSlot(slot);
              panel(true);
              camera("Perspective");
              inspectModel(null);
            }
          }}
          close={() => inspectModel(null)}
        />
      )}
      <header>
        <strong className="brand">
          <svg viewBox="0 0 34 36" aria-hidden="true" fill="currentColor">
            <path d="M17 0 33 8.6 17 17 1 8.6Z M1 12.5 15 20v16L1 28.5V22l8 4.3v-3L1 19Z M33 12.5 19 20v16l6-3.3V23l8-4.3Z" />
          </svg>
          Rigform
        </strong>
        <nav>
          <button
            title="Configurator"
            className="active"
            onClick={() => expand(false)}
          >
            <SlidersHorizontal />
            Configurator
          </button>
          <button title="My builds" onClick={() => open("My builds")}>
            <Folder />
            My builds
          </button>
          <button title="3D library" onClick={() => inspectModel("")}>
            <Shapes />
            3D library
          </button>
        </nav>
        <div className="space" />
        <button
          className="history"
          title="Undo"
          disabled={!past.length}
          onClick={() => {
            redo([...future, rig]);
            set(past.at(-1)!);
            undo(past.slice(0, -1));
          }}
        >
          <Undo2 />
        </button>
        <button
          className="history"
          title="Redo"
          disabled={!future.length}
          onClick={() => {
            undo([...past, rig]);
            set(future.at(-1)!);
            redo(future.slice(0, -1));
          }}
        >
          <Redo2 />
        </button>
        <button
          className="border"
          title="Save build"
          onClick={() => open("Save build")}
        >
          <Bookmark />
          <span>Save</span>
        </button>
        <button
          className="primary"
          title="Share build"
          onClick={() => open("Share build")}
        >
          <Share2 />
          Share
        </button>
      </header>
      <aside>
        <section>
          <h1>
            {name}
            <button title="Rename build" onClick={() => open("Rename build")}>
              <Pencil />
            </button>
          </h1>
          <button
            className={issues.length ? "bad" : "good"}
            onClick={() => open("Compatibility")}
          >
            {issues.length ? (
              <>
                <TriangleAlert />
                {issues.length} compatibility issues
              </>
            ) : (
              <>
                <ShieldCheck />
                No conflicts detected
              </>
            )}
            <ChevronRight />
          </button>
        </section>
        <div className="caption">
          Components <small>{parts.length}</small>
          <div className="space" />
          <button
            className="galleryLink"
            onClick={() => {
              inspectModel("");
            }}
            title="Open 3D gallery"
          >
            <Box /> 3D gallery ({libraryCount ?? "…"})
          </button>
          <button title="Find a component" onClick={() => select(-1)}>
            <Search />
          </button>
        </div>
        <div className="list">
          {parts.map((p, i) => {
            return (
              <button
                key={i}
                className={
                  "row " +
                  (active?.slot === i ? "selected " : "") +
                  (issues.some((t) => t.slots.includes(i)) ? "conflict" : "")
                }
                onClick={() => select(i)}
              >
                <i>
                  <HardwareIcon slot={i} />
                </i>
                <div>
                  <small>
                    {categories[i]}{" "}
                    {imported(i, build[i]) && (
                      <Box className="checkedMark" aria-label="3D available" />
                    )}
                  </small>
                  <b title={p[0] + " · " + p[2]}>
                    {i === 3 && p[6]
                      ? p[6] + " · " + p[0]
                      : String(p[0]).replace(
                          "VISION COMPACT",
                          "Vision Compact",
                        )}
                  </b>
                </div>
                <span>{money(p[1])}</span>
                <ChevronRight />
              </button>
            );
          })}
        </div>
        <footer>
          <div>
            <small>
              {parts.some((p) => !p[1])
                ? "Subtotal · prices missing"
                : "Estimated total"}
            </small>
            <strong>
              {money(price)}
              <em> USD</em>
            </strong>
          </div>
          <div>
            <small>Est. power</small>
            <strong>
              <Zap />
              {watts} W
            </strong>
          </div>
        </footer>
      </aside>
      <article
        onClick={(e) => {
          e.stopPropagation();
          pop("");
        }}
      >
        <div className="viewer">
          {active ? (
            <Studio
              key={active.slug + view + reset}
              parts={[active]}
              view={view}
              glass={glass}
            />
          ) : (
            <div className="noModel">
              <Box />
              <h2>
                {progress.startsWith("Loading")
                  ? "Loading models…"
                  : "No scale-checked model in this build"}
              </h2>
              <p>{progress}</p>
              <button className="primary" onClick={() => inspectModel("")}>
                Browse available models
              </button>
            </div>
          )}
        </div>
        <div className="upper" onClick={(e) => e.stopPropagation()}>
          {active && (
            <div className="spec">
              <button onClick={() => inspectModel(active.slug)}>
                {active.name.replace("VISION COMPACT", "Vision Compact")}
                <ArrowUpRight />
              </button>
              <small>
                {active.dimsMm.join(" × ")} mm <span>·</span>{" "}
                {categories[active.slot]} only
              </small>
            </div>
          )}
          <div className="space" />
          <div className="tools">
            <button
              title="Model sources"
              onClick={() => open("3D model sources")}
            >
              <Info />
            </button>
            <button disabled={!active} title="Download PNG" onClick={shot}>
              <Camera />
            </button>
            <button
              title={full ? "Exit full screen" : "Full screen"}
              onClick={() => expand(!full)}
            >
              {full ? <Minimize /> : <Maximize />}
            </button>
          </div>
        </div>
        {active && (
          <div className="controls" onClick={(e) => e.stopPropagation()}>
            <div className="dock">
              <button
                title="Camera angle"
                aria-expanded={menu === "views"}
                onClick={() => pop(menu === "views" ? "" : "views")}
              >
                <Box />
                {view}
                <ChevronDown />
              </button>
              {menu === "views" && (
                <div className="menu">
                  {[
                    "Perspective",
                    "Front",
                    "Side",
                    "Top",
                    "Rear",
                    "Underside",
                  ].map((v) => (
                    <button
                      key={v}
                      onClick={() => {
                        camera(v);
                        home(reset + 1);
                        pop("");
                      }}
                    >
                      {v}
                      {v === view && <Check />}
                    </button>
                  ))}
                </div>
              )}
              <span />
              {active.category === "case" && (
                <button
                  title={glass ? "Hide glass" : "Show glass"}
                  aria-pressed={!glass}
                  onClick={() => panel(!glass)}
                >
                  {glass ? <Eye /> : <EyeOff />}
                  <b>Glass</b>
                </button>
              )}
              <button title="Dimensions" onClick={() => open("Dimensions")}>
                <Ruler />
                <b>Dimensions</b>
              </button>
              <span />
              <button
                title="Reset view"
                onClick={() => {
                  camera("Perspective");
                  home(reset + 1);
                  pop("");
                }}
              >
                <RotateCcw />
              </button>
            </div>
            <div className="hint">
              <Move3d />
              Drag to rotate <span />
              <Mouse />
              Scroll to zoom
            </div>
          </div>
        )}
      </article>
      <dialog
        ref={modal}
        className={dialog === "Choose a component" ? "picker" : ""}
        onCancel={() => open("")}
        onClick={(e) => {
          if (e.target === modal.current) open("");
        }}
        aria-label={dialog}
      >
        <section>
          <h2>
            {dialog === "Choose a component"
              ? categories[slot] || "All components"
              : dialog}
            <button title="Close" onClick={() => open("")}>
              <X />
            </button>
          </h2>
          {dialog === "Choose a component" && (
            <>
              <input
                autoFocus
                placeholder="Search parts or specs"
                value={query}
                onChange={(e) => {
                  show(40);
                  setPage(0);
                  search(e.target.value);
                }}
              />
              <div className="stocktabs">
                {[
                  "All parts",
                  "Scale checked · " +
                    (slot === -1
                      ? distinct
                      : Object.values(assets).filter((a) => a.slot === slot)
                          .length),
                  "Reference only",
                ].map((t, i) => (
                  <button
                    key={t}
                    aria-pressed={
                      i === 2
                        ? archive
                        : i === 1
                          ? gallery
                          : !gallery && !archive
                    }
                    onClick={() => {
                      show(40);
                      setPage(0);
                      setOnlyModels(false);
                      browse(i === 2);
                      setGallery(i === 1);
                      if (i === 1) {
                        search("");
                        toggle(false);
                      }
                    }}
                  >
                    {t}
                  </button>
                ))}
                <select
                  aria-label="Category"
                  value={slot}
                  onChange={(e) => {
                    pick(Number(e.target.value));
                    setPage(0);
                    show(40);
                  }}
                >
                  <option value={-1}>
                    All categories ·{" "}
                    {gallery ? distinct : archive ? "Reference" : total}
                  </option>
                  {categories.map((name, i) => (
                    <option value={i} key={name}>
                      {name}
                      {archive
                        ? ""
                        : " · " +
                          (gallery
                            ? Object.values(assets).filter((a) => a.slot === i)
                                .length
                            : catalog[i].length.toLocaleString("en-US"))}
                    </option>
                  ))}
                </select>
              </div>
              {archive ? (
                <>
                  <small>
                    Listed for reference · unsupported size or missing fit data
                  </small>
                  <div key={query} className="results">
                    {!reference
                      ? failed
                        ? "Catalog could not load"
                        : "Loading…"
                      : references.length.toLocaleString() + " results"}
                    {references.slice(0, limit).map(([i, n, d, price], j) => (
                      <div className="choice" key={j}>
                        <div>
                          {n}
                          <small>
                            {categories[i]} · {d}
                          </small>
                        </div>
                        {money(price)}
                      </div>
                    ))}
                    {references.length > limit && (
                      <button
                        className="border"
                        onClick={() => show(limit + 60)}
                      >
                        Show more
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="partfilters">
                    <label>
                      <input
                        type="checkbox"
                        checked={filter}
                        onChange={() => {
                          toggle(!filter);
                          setPage(0);
                        }}
                      />
                      Compatible only
                    </label>
                    {!gallery && (
                      <label>
                        <input
                          type="checkbox"
                          checked={onlyModels}
                          onChange={() => {
                            setOnlyModels(!onlyModels);
                            setPage(0);
                          }}
                        />{" "}
                        Imported 3D only
                      </label>
                    )}
                    <small>
                      {entries.length.toLocaleString()}{" "}
                      {gallery ? "scale-checked files" : "results"}
                    </small>
                    {pages > 1 && (
                      <div className="pager">
                        <button
                          disabled={!current}
                          onClick={() => setPage(current - 1)}
                        >
                          Previous
                        </button>
                        <select
                          value={current}
                          aria-label="Page"
                          onChange={(e) => setPage(Number(e.target.value))}
                        >
                          {Array.from({ length: pages }, (_, n) => (
                            <option key={n} value={n}>
                              {n + 1} / {pages}
                            </option>
                          ))}
                        </select>
                        <button
                          disabled={current + 1 >= pages}
                          onClick={() => setPage(current + 1)}
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </div>
                  <div
                    key={
                      query +
                      filter +
                      onlyModels +
                      gallery +
                      slot +
                      "/" +
                      current
                    }
                    className="results tiles"
                  >
                    {visible.map(({ p, i, j, next }) => {
                      const id = modelId(i, j);
                      const clash = evaluate(next).issues.filter((v) =>
                        v.slots.includes(i),
                      );
                      const thumb = assets.find((a) => a.slug === id)?.thumb;
                      return (
                        <button
                          className="choice"
                          aria-pressed={build[i] === j}
                          key={i + "-" + j}
                          onClick={() => {
                            if (j !== build[i]) change({ build: next });
                            if (id) {
                              setFocusSlot(i);
                              panel(true);
                              camera("Perspective");
                            }
                            open("");
                          }}
                        >
                          {thumb ? (
                            <img width={64} height={64} src={thumb} alt="" />
                          ) : (
                            <i>
                              <HardwareIcon slot={i} />
                            </i>
                          )}
                          <div>
                            {i === 3 && p[6]
                              ? p[6] + " · " + p[0]
                              : String(p[0]).replace(
                                  "VISION COMPACT",
                                  "Vision Compact",
                                )}
                            <small>{p[2]}</small>
                            <small className={id ? "geometry" : ""}>
                              {label(i, j)}
                            </small>
                            {clash.map((c) => (
                              <small className="bad" key={c.message}>
                                {c.message}
                              </small>
                            ))}
                          </div>
                          {money(p[1])}
                          {build[i] === j ? <Check /> : <Plus />}
                        </button>
                      );
                    })}
                    {!entries.length && (
                      <p>
                        No matches. Try another search or clear the filters.
                      </p>
                    )}
                  </div>
                </>
              )}
              <small className="sourceNote">
                Parts without a scale-checked file stay hidden in the viewer.
              </small>
            </>
          )}
          {dialog === "Compatibility" && (
            <>
              {issues.map((c) => (
                <button
                  key={c.message}
                  className="choice bad"
                  onClick={() => select(c.slots.at(-1)!)}
                >
                  {c.message}
                  <ChevronRight />
                </button>
              ))}
              {!issues.length && <p className="good">All six checks passed.</p>}
              <p>
                Checks cover socket, memory generation, board size, GPU
                clearance, radiator length and power supply wattage.
              </p>
              <p>
                Prices and specifications are illustrative. Verify fit,
                connectors and BIOS support before purchasing.
              </p>
              <a
                href={
                  "/clearance.html?gpu=" +
                  catalog[3][build[3]][4] +
                  "&limit=" +
                  catalog[0][build[0]][3]
                }
                target="_blank"
              >
                <Ruler />
                GPU clearance drawing
              </a>
            </>
          )}
          {["Rename build", "Save build"].includes(dialog) && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const n = String(
                  new FormData(e.currentTarget).get("name"),
                ).trim();
                if (!n) return;
                if (
                  dialog === "Save build" &&
                  !store([{ ...rig, name: n }, ...saved])
                )
                  return;
                if (n !== name) change({ name: n });
                open(dialog === "Save build" ? "My builds" : "");
              }}
            >
              <input
                name="name"
                required
                maxLength={36}
                defaultValue={name}
                autoFocus
              />
              {dialog === "Save build" && <p>Save a copy in this browser.</p>}
              <button className="primary">{dialog}</button>
            </form>
          )}
          {dialog === "Dimensions" && active && (
            <>
              <p>{active.name} · overall dimensions in millimetres</p>
              <Measurement dims={active.dimsMm} />
              <p>
                Measured from the full model, including protrusions. Check
                usable space separately.
              </p>
              <a
                href={
                  "/clearance.html?gpu=" +
                  catalog[3][build[3]][4] +
                  "&limit=" +
                  catalog[0][build[0]][3]
                }
                target="_blank"
                rel="noreferrer"
              >
                <Ruler />
                GPU clearance drawing <ArrowUpRight />
              </a>
            </>
          )}
          {dialog === "3D model sources" && (
            <>
              <p>
                The viewer displays only imported geometry. Parts without
                confirmed mounting points are shown individually.
              </p>
              {models.map((m) => (
                <a
                  href={m.source}
                  key={m.slug}
                  target="_blank"
                  rel="noreferrer"
                >
                  {m.name} · {m.note}
                </a>
              ))}
            </>
          )}
          {dialog === "My builds" && (
            <>
              <button
                className="border"
                onClick={() => {
                  change(base);
                  open("");
                }}
              >
                <Plus />
                New build
              </button>
              {[founders, atelier, showcase].map((item) => (
                <button
                  className="choice"
                  key={item.name}
                  onClick={() => {
                    change(item);
                    open("");
                  }}
                >
                  {item.name}
                  <small>
                    {item !== showcase ? "AM4" : "AM5"} ·{" "}
                    {item.build.filter((j, i) => imported(i, j)).length}{" "}
                    available models
                  </small>
                </button>
              ))}
              {!saved.length && <p>No builds saved in this browser yet.</p>}
              {saved.map((r, i) => (
                <div className="saved" key={i}>
                  <button
                    className="choice"
                    onClick={() => {
                      change(r);
                      open("");
                    }}
                  >
                    {r.name} <small>{money(evaluate(r.build).price)}</small>
                  </button>
                  <button
                    title="Delete saved build"
                    onClick={() => {
                      if (confirm("Delete this saved copy?"))
                        store(saved.filter((_, k) => i !== k));
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
            </>
          )}
          {dialog === "Share build" && (
            <>
              <p>
                Anyone who can access this site can open a copy of your build.
              </p>
              <input
                readOnly
                value={link}
                onClick={(e) => e.currentTarget.select()}
              />
              <button
                className="primary"
                onClick={async (e) => {
                  const btn = e.currentTarget;
                  try {
                    await navigator.clipboard.writeText(link);
                    btn.textContent = "Copied";
                  } catch {
                    btn.textContent = "Select the link and copy manually";
                  }
                }}
              >
                <Copy />
                Copy link
              </button>
            </>
          )}
        </section>
      </dialog>
    </main>
  );
}
