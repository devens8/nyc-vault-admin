import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { RESOURCES } from "@/lib/resources";
import { fmtDate } from "@/lib/data";
import { DeleteRowButton, ResourceForm } from "./ResourceForms";

// Generic list + create + edit + delete screen for a table in lib/resources.js.
// Editing uses ?edit=<id> so the form gets the full page width.
export default async function ResourcePage({ resourceKey, searchParams }) {
  const res = RESOURCES[resourceKey];
  const params = await searchParams;
  const { db } = await requireAdmin(res.path);

  const refFields = res.fields.filter((f) => f.ref);
  const [{ data: rows, error }, ...refs] = await Promise.all([
    db.from(res.table).select("*").order(res.order[0], { ascending: res.order[1] }),
    ...refFields.map((f) => db.from(f.ref.table).select(`id, ${f.ref.label}`).order(f.ref.label)),
  ]);
  if (error) throw new Error(error.message);

  // { fieldName: [{ value, label }] } for selects, plus a lookup for display.
  const options = {};
  refFields.forEach((f, i) => {
    options[f.name] = (refs[i].data ?? []).map((r) => ({ value: r.id, label: r[f.ref.label] }));
  });
  const display = (f, v) => {
    if (v == null || v === "") return <span className="muted">—</span>;
    if (f.type === "bool") return v ? <span className="tag tag--ok">Yes</span> : <span className="tag">No</span>;
    if (f.ref) return options[f.name].find((o) => o.value === v)?.label ?? `#${v}`;
    const s = String(v);
    return s.length > 140 ? `${s.slice(0, 140)}…` : s;
  };

  // Database-style view: search, a dropdown filter per yes/no or linked
  // column, and click-to-sort headers. Everything lives in the URL.
  const q = (params?.q ?? "").trim().toLowerCase();
  const filterFields = res.fields.filter((f) => f.type === "bool" || f.ref);
  const filters = Object.fromEntries(
    filterFields.map((f) => [f.name, params?.[`f_${f.name}`] ?? ""]).filter(([, v]) => v !== "")
  );
  const sortable = new Set(["id", "updated", ...res.fields.map((f) => f.name)]);
  const sort = sortable.has(params?.sort) ? params.sort : null;
  const dir = params?.dir === "desc" ? "desc" : "asc";

  const valueOf = (r, key) => {
    if (key === "updated") return r.updated_at ?? r.created_at ?? "";
    const f = res.fields.find((x) => x.name === key);
    if (f?.ref) return options[f.name].find((o) => o.value === r[key])?.label ?? "";
    return r[key] ?? "";
  };
  const shown = rows
    .filter((r) => !q || res.search.map((k) => r[k] ?? "").join(" ").toLowerCase().includes(q))
    .filter((r) =>
      Object.entries(filters).every(([name, v]) => {
        const f = res.fields.find((x) => x.name === name);
        return f.type === "bool" ? String(Boolean(r[name])) === v : String(r[name]) === v;
      })
    );
  if (sort) {
    shown.sort((a, b) => {
      const x = valueOf(a, sort);
      const y = valueOf(b, sort);
      const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
      return dir === "asc" ? c : -c;
    });
  }
  const filtered = q || Object.keys(filters).length > 0;
  const editing = params?.edit ? rows.find((r) => String(r.id) === params.edit) : null;

  const href = (next) => {
    const sp = new URLSearchParams();
    const merged = {
      q: params?.q ?? "",
      sort: sort ?? "",
      dir: sort ? dir : "",
      ...Object.fromEntries(Object.entries(filters).map(([k, v]) => [`f_${k}`, v])),
      ...next,
    };
    for (const [k, v] of Object.entries(merged)) if (v) sp.set(k, v);
    const str = sp.toString();
    return str ? `${res.path}?${str}` : res.path;
  };
  const SortHeader = ({ name, label, className }) => {
    const active = sort === name;
    const nextDir = active && dir === "asc" ? "desc" : "asc";
    return (
      <th scope="col" className={className} aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : undefined}>
        <Link href={href({ sort: name, dir: nextDir })} className={`sort-link ${active ? "sorted" : ""}`}>
          {label}
          <span className="sort-arrow" aria-hidden="true">
            {active ? (dir === "asc" ? "▲" : "▼") : "↕"}
          </span>
        </Link>
      </th>
    );
  };

  return (
    <main className="page">
      <header className="page-header">
        <h1>{res.title}</h1>
        <p className="subtitle">{res.blurb}</p>
      </header>

      <section className="table-panel" aria-labelledby="table-title">
        <div className="table-panel-head">
          <h2 id="table-title" className="table-panel-title">
            {res.title}{" "}
            <span className="table-panel-count">
              ({filtered ? `${shown.length} of ${rows.length}` : rows.length})
            </span>
          </h2>
        </div>

        <form className="toolbar" action={res.path}>
          {sort && <input type="hidden" name="sort" value={sort} />}
          {sort && <input type="hidden" name="dir" value={dir} />}
          <input
            className="search"
            type="search"
            name="q"
            defaultValue={params?.q ?? ""}
            placeholder={`Search ${res.title.toLowerCase()}`}
            aria-label={`Search ${res.title}`}
          />
          {filterFields.map((f) => (
            <label key={f.name} className="filter">
              {f.label.replace(/ \(.*\)$/, "")}
              <select name={`f_${f.name}`} defaultValue={filters[f.name] ?? ""}>
                <option value="">Any</option>
                {f.type === "bool" ? (
                  <>
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </>
                ) : (
                  options[f.name].map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))
                )}
              </select>
            </label>
          ))}
          <button type="submit" className="secondary-btn">
            Apply
          </button>
          {filtered && (
            <Link href={sort ? `${res.path}?sort=${sort}&dir=${dir}` : res.path} className="clear-link">
              Clear filters
            </Link>
          )}
        </form>

        {editing ? (
          <section className="crud-panel" aria-label="Edit">
            <div className="crud-panel-head">
              <h3 className="section-title">Edit #{editing.id}</h3>
              <Link href={href({ edit: "" })} className="clear-link">
                Close
              </Link>
            </div>
            <ResourceForm key={editing.id} resourceKey={resourceKey} fields={res.fields} options={options} row={editing} />
          </section>
        ) : (
          <details className="crud-panel" open={rows.length === 0}>
            <summary className="section-title">+ Add a row</summary>
            <ResourceForm resourceKey={resourceKey} fields={res.fields} options={options} />
          </details>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <SortHeader name="id" label="ID" />
                {res.fields.map((f) => (
                  <SortHeader key={f.name} name={f.name} label={f.label.replace(/ \(.*\)$/, "")} />
                ))}
                <SortHeader name="updated" label="Updated" />
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className={editing?.id === r.id ? "row-editing" : ""}>
                  <td className="id-cell">{r.id}</td>
                  {res.fields.map((f, i) => (
                    <td key={f.name} className={i === 0 ? "strong" : f.type === "textarea" ? "cell-wide" : ""}>
                      {display(f, r[f.name])}
                    </td>
                  ))}
                  <td className="nowrap">{fmtDate(r.updated_at ?? r.created_at)}</td>
                  <td className="row-actions">
                    <Link href={href({ edit: String(r.id) })} className="secondary-btn btn-sm">
                      Edit
                    </Link>
                    <DeleteRowButton resourceKey={resourceKey} id={r.id} label={String(r[res.fields[0].name])} />
                  </td>
                </tr>
              ))}
              {shown.length === 0 && (
                <tr>
                  <td colSpan={res.fields.length + 3} className="empty-cell">
                    {filtered ? "No rows match these filters." : "Nothing here yet."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
