"use client";
import { Component, useEffect, useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import type { Model } from "./PartModel";
import {
  ArrowLeft,
  ArrowUpRight,
  Box,
  Check,
  Plus,
  Search,
  X,
} from "lucide-react";
import css from "./models.module.css";
export const Studio = dynamic(() => import("./StudioCanvas"), { ssr: false });
type Row = Model & {
  inspectOnly?: false;
  name: string;
  brand: string;
  index: number;
  note: string;
  detail?: string;
  source: string;
  dimsMm: number[];
  demo?: boolean;
  thumb?: string;
};
type Inspection = Model & {
  inspectOnly: true;
  name: string;
  originalTitle?: string;
  author: string;
  code?: string;
  kind: "manufacturer" | "original" | "community" | "download";
  source: string;
  thumb?: string;
  textures?: number;
  license: string;
};
type FileRow = Row | Inspection;
type Product = Pick<Row, "slug" | "name" | "detail" | "category">;
const endpoint = "/api/parts/request";
const categories: Record<string, string> = {
  gpu: "Graphics cards",
  case: "Cases",
  mobo: "Motherboards",
  ram: "Memory",
  storage: "Storage",
  psu: "Power supplies",
  cooler: "Coolers",
  cpu: "Processors",
  fan: "Fans",
};
const names = {
  manufacturer: "Manufacturer",
  original: "Original library",
  community: "Community",
  download: "Recent download",
};
function useLibrary<T extends FileRow>(includeArchive: boolean) {
  const [models, set] = useState<T[]>([]),
    [progress, status] = useState("Loading model index…"),
    [count, total] = useState<number | null>(null);
  useEffect(() => {
    let active = true,
      timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const r = await fetch(endpoint + (includeArchive ? "?library=1" : ""), {
          cache: "no-store",
        });
        if (!r.ok) throw Error();
        const rows = await r.json();
        if (active) {
          set(rows);
          total(Number(r.headers.get("X-Library-Count")) || rows.length);
          status(r.headers.get("X-Model-Setup") ?? "");
        }
      } catch {
        if (active) status("Model service unavailable. Retrying…");
      }
      if (active) timer = setTimeout(refresh, 15000);
    }
    refresh();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [includeArchive]);
  return { models, progress, count };
}
export function useExactModels() {
  return useLibrary<Row>(false);
}
class ModelError extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className={css.empty} role="alert">
        This file could not be displayed. Try another model.
      </div>
    ) : (
      this.props.children
    );
  }
}
function rank(p: FileRow) {
  if (!p.inspectOnly) return p.demo ? -100 : -50;
  if (p.kind === "manufacturer") return -35;
  if (p.kind === "download")
    return /Founders Edition/i.test(p.name) ? -32 : -20;
  return (p.kind === "original" ? -10 : 0) - Math.min(9, p.textures ?? 0);
}
function browse(models: FileRow[]) {
  const queues = new Map<string, FileRow[]>();
  for (const k of [
    "case",
    "gpu",
    "mobo",
    "fan",
    "cooler",
    "ram",
    "storage",
    "cpu",
    "psu",
    "other",
  ])
    queues.set(k, []);
  for (const p of [...models].sort((a, b) => rank(a) - rank(b)))
    queues.get(p.category)?.push(p);
  const ordered: FileRow[] = [];
  for (
    let i = 0;
    i < Math.max(...Array.from(queues.values(), (q) => q.length));
    i++
  )
    for (const q of queues.values()) if (q[i]) ordered.push(q[i]);
  return ordered;
}
export default function ModelPanel({
  initial = "",
  installed,
  install,
  close,
}: {
  initial?: string;
  install?: (cat: string, index: number) => void;
  installed?: Record<string, number>;
  close?: () => void;
}) {
  const { models, progress, count } = useLibrary<FileRow>(true);
  const [catalog, load] = useState<Product[]>([]);
  const [catalogError, failed] = useState(false);
  const [scope, choose] = useState("all");
  const [query, search] = useState(""),
    [category, filter] = useState(""),
    [slug, select] = useState(initial),
    [limit, more] = useState(60);
  useEffect(() => {
    if (scope !== "catalog" || catalog.length) return;
    let active = true;
    failed(false);
    fetch("/model-profiles.json")
      .then((r) => r.json())
      .then((rows) => {
        if (active)
          load(
            rows.map(({ slug, name, detail, category }: Product) => ({
              slug,
              name,
              detail,
              category,
            })),
          );
      })
      .catch(() => {
        if (active) failed(true);
      });
    return () => {
      active = false;
    };
  }, [scope, catalog.length]);
  useEffect(() => {
    if (!initial) {
      const id = new URLSearchParams(location.search).get("model");
      if (id) select(id);
    }
  }, [initial]);
  const files = useMemo(
    () => new Map(models.map((p) => [p.slug, p])),
    [models],
  );
  const sorted = useMemo(() => browse(models), [models]);
  const checked = useMemo(() => sorted.filter((p) => !p.inspectOnly), [sorted]);
  const originals = useMemo(
    () => sorted.filter((p) => p.inspectOnly && p.kind === "original"),
    [sorted],
  );
  const pool: Product[] =
    scope === "catalog"
      ? catalog
      : scope === "checked"
        ? checked
        : scope === "original"
          ? originals
          : sorted;
  const list = useMemo(() => {
    const tokens = query.trim().toLowerCase().split(/\s+/);
    return pool.filter((p) => {
      if (category && p.category !== category) return false;
      const f = files.get(p.slug);
      const text = [
        p.name,
        p.detail,
        p.slug,
        categories[p.category],
        f?.inspectOnly ? f.originalTitle : "",
        f?.inspectOnly ? f.author : "",
        f?.inspectOnly ? f.code : "",
      ]
        .join(" ")
        .toLowerCase();
      return tokens.every((t) => text.includes(t));
    });
  }, [pool, query, files, category]);
  const item = slug ? list.find((p) => p.slug === slug) : list[0];
  const active = item ? files.get(item.slug) : undefined;
  const current =
    active &&
    !active.inspectOnly &&
    installed?.[active.category] === active.index;
  function reset() {
    choose("all");
    filter("");
    search("");
    select("");
    more(60);
  }
  function update() {
    select("");
    more(60);
  }
  const error = catalogError && scope === "catalog";
  const pending =
    count === null || (scope === "catalog" && !catalog.length && !error);
  return (
    <div className={css.panel}>
      <div className={css.bar}>
        {close ? (
          <button onClick={close}>
            <ArrowLeft />
            Configurator
          </button>
        ) : (
          <a href="/">
            <ArrowLeft />
            Configurator
          </a>
        )}
        <h2>3D library</h2>
        <div className={css.count}>
          <Box />
          {count === null ? "Loading…" : count + " files"}
          <span>{checked.length} scale checked</span>
        </div>
        {close && (
          <button title="Close library" onClick={close}>
            <X />
          </button>
        )}
      </div>
      <div className={css.menu}>
        <div className={css.search}>
          <Search />
          <input
            type="search"
            aria-label="Search model library"
            placeholder="Search models or parts"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              update();
            }}
          />
        </div>
        <div className={css.options}>
          <select
            aria-label="Part category"
            value={category}
            onChange={(e) => {
              filter(e.target.value);
              update();
            }}
          >
            <option value="">All categories</option>
            {Object.entries(categories).map(([k, label]) => (
              <option key={k} value={k}>
                {label} ({pool.filter((p) => p.category === k).length})
              </option>
            ))}
          </select>
          <select
            aria-label="Collection"
            value={scope}
            onChange={(e) => {
              choose(e.target.value);
              update();
            }}
          >
            <option value="all">All files ({models.length})</option>
            <option value="checked">Scale checked ({checked.length})</option>
            <option value="original">
              Original library ({originals.length})
            </option>
            <option value="catalog">Full catalog</option>
          </select>
        </div>
        <small>
          {pending
            ? "Loading…"
            : list.length.toLocaleString("en-US") +
              " " +
              (scope === "catalog"
                ? list.length === 1
                  ? "catalog entry"
                  : "catalog entries"
                : list.length === 1
                  ? "file"
                  : "files")}
        </small>
        <div className={css.list} key={category + query + scope}>
          {list.slice(0, limit).map((p) => {
            const f = files.get(p.slug);
            return (
              <button
                key={p.slug}
                aria-pressed={item?.slug === p.slug}
                onClick={() => select(p.slug)}
              >
                {f?.thumb ? (
                  <img
                    alt=""
                    loading="lazy"
                    className={
                      f.inspectOnly && f.kind === "community"
                        ? css.strip
                        : undefined
                    }
                    src={f.thumb}
                    width="64"
                    height="64"
                  />
                ) : (
                  f && (
                    <span className={css.placeholder}>
                      <Box />
                    </span>
                  )
                )}
                <div>
                  <small>
                    {p.category.toUpperCase()} ·{" "}
                    <span className={f && !f.inspectOnly ? css.ready : ""}>
                      {!f
                        ? "No file"
                        : f.inspectOnly
                          ? "View only"
                          : "Scale checked"}
                    </span>
                  </small>
                  {p.name.replace("VISION COMPACT", "Vision Compact")}
                  <small>
                    {p.detail || (f?.inspectOnly ? names[f.kind] : f?.brand)}
                  </small>
                </div>
              </button>
            );
          })}
          {list.length > limit && (
            <button onClick={() => more(limit + 60)}>Show more</button>
          )}
        </div>
        <small role="status">{progress}</small>
      </div>
      <div className={css.stage}>
        {active ? (
          <>
            <div className={css.info}>
              <h2>{active.name.replace("VISION COMPACT", "Vision Compact")}</h2>
              <p>
                {active.inspectOnly
                  ? "View only · Scale and mounting unverified"
                  : active.dimsMm.join(" × ") + " mm · Scale checked"}
              </p>
            </div>
            <div className={css.canvas}>
              <ModelError key={active.slug}>
                <Studio parts={[active]} />
              </ModelError>
            </div>
            <div className={css.meta}>
              <div>
                <small>
                  {active.inspectOnly
                    ? [active.author, active.code, active.license]
                        .filter(Boolean)
                        .join(" · ")
                    : active.note}
                </small>
                <div className={css.links}>
                  <a href={active.source} target="_blank" rel="noreferrer">
                    Source <ArrowUpRight />
                  </a>
                  {!active.inspectOnly ? (
                    <a
                      href={endpoint + "?license=" + active.slug}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Credits <ArrowUpRight />
                    </a>
                  ) : (
                    active.license.startsWith("CC") && (
                      <a
                        href={
                          active.license === "CC0"
                            ? "https://creativecommons.org/publicdomain/zero/1.0/"
                            : "https://creativecommons.org/licenses/by/4.0/"
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        License <ArrowUpRight />
                      </a>
                    )
                  )}
                </div>
              </div>
              {install && !active.inspectOnly && (
                <button
                  className="primary"
                  onClick={() =>
                    current ? close?.() : install(active.category, active.index)
                  }
                >
                  {current ? (
                    <>
                      <Check />
                      In build
                    </>
                  ) : (
                    <>
                      <Plus />
                      Use in build
                    </>
                  )}
                </button>
              )}
            </div>
          </>
        ) : (
          <div className={css.empty}>
            <Box />
            <strong>
              {item?.name ??
                (pending
                  ? "Loading library…"
                  : error
                    ? "Catalog unavailable"
                    : slug
                      ? "Model unavailable"
                      : "No results")}
            </strong>
            <p>
              {item
                ? "No scale-checked model for this product."
                : pending
                  ? progress
                  : "Try another name or clear the filters."}
            </p>
            {!pending && <button onClick={reset}>Browse all models</button>}
          </div>
        )}
      </div>
    </div>
  );
}
