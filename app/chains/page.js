import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { fmtDate } from "@/lib/data";
import ClickableRow from "@/app/components/ClickableRow";
import ChainEditForm from "./ChainEditForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Prompt chains" };

const MIX_FILTERS = { all: "All", in: "In the mix", out: "Not in the mix" };

// READ: prompt chains and their steps, as two filterable tables. The main app
// runs a chain's steps in order; each step's output reaches the next as
// {{previous_output}}.
export default async function ChainsPage({ searchParams }) {
  const params = await searchParams;
  const { db } = await requireAdmin("/chains");
  const [chains, steps, mix, reqs] = await Promise.all([
    db.from("prompt_chains").select("*").order("id"),
    db
      .from("prompt_chain_steps")
      .select("*, llm_models(name, api_model_id)")
      .order("chain_id")
      .order("step_order"),
    db.from("prompt_chain_mix").select("chain_id, weight"),
    db.from("generation_requests").select("chain_id"),
  ]);
  const error = chains.error || steps.error || mix.error || reqs.error;
  if (error) throw new Error(error.message);

  const totalWeight = mix.data.reduce((s, m) => s + m.weight, 0);
  const chainRows = chains.data.map((c) => {
    const mine = steps.data.filter((s) => s.chain_id === c.id);
    const weight = mix.data.find((m) => m.chain_id === c.id)?.weight ?? 0;
    return {
      ...c,
      stepCount: mine.length,
      models: [...new Set(mine.map((s) => s.llm_models?.name ?? "Unknown model"))],
      share: totalWeight ? Math.round((weight / totalWeight) * 100) : 0,
      runs: reqs.data.filter((r) => r.chain_id === c.id).length,
    };
  });
  const chainName = new Map(chains.data.map((c) => [c.id, c.name]));
  const modelNames = [...new Set(steps.data.map((s) => s.llm_models?.name ?? "Unknown model"))].sort();

  // Filters live in the URL so a filtered view can be shared or reloaded.
  const mixFilter = MIX_FILTERS[params?.mix] ? params.mix : "all";
  const chainFilter = params?.chain ?? "";
  const modelFilter = params?.model ?? "";
  const q = (params?.q ?? "").trim().toLowerCase();

  const shownChains = chainRows.filter(
    (c) => mixFilter === "all" || (mixFilter === "in" ? c.share > 0 : c.share === 0)
  );
  const shownSteps = steps.data.filter(
    (s) =>
      (!chainFilter || String(s.chain_id) === chainFilter) &&
      (!modelFilter || (s.llm_models?.name ?? "Unknown model") === modelFilter) &&
      (!q || `${s.name} ${s.prompt_template}`.toLowerCase().includes(q))
  );
  const stepFiltersOn = chainFilter || modelFilter || q;
  const editing = params?.edit ? chains.data.find((c) => String(c.id) === params.edit) : null;

  const href = (next) => {
    const sp = new URLSearchParams();
    const merged = { mix: mixFilter, chain: chainFilter, model: modelFilter, q: params?.q ?? "", ...next };
    for (const [k, v] of Object.entries(merged)) if (v && !(k === "mix" && v === "all")) sp.set(k, v);
    const s = sp.toString();
    return s ? `/chains?${s}` : "/chains";
  };

  return (
    <main className="page">
      <header className="page-header page-header--row">
        <div>
          <h1>Prompt chains</h1>
          <p className="subtitle">
            Each chain is a list of prompts that run in order to write one spot.
            Placeholders like <code>{"{{neighborhood}}"}</code> are filled in when it runs.
          </p>
        </div>
        <div className="row-actions">
          <Link href="/mix" className="secondary-btn">
            Edit chain mix
          </Link>
          <a href="https://little-spots-chains.vercel.app" className="primary-btn">
            Edit in Chain Studio ↗
          </a>
        </div>
      </header>

      <section className="table-panel" aria-labelledby="chains-title">
        <div className="table-panel-head">
          <h2 id="chains-title" className="table-panel-title">
            Chains <span className="table-panel-count">({shownChains.length})</span>
          </h2>
        </div>
        {editing && (
          <section className="crud-panel" aria-label={`Edit ${editing.name}`}>
            <div className="crud-panel-head">
              <h3 className="section-title">Edit chain #{editing.id}</h3>
            </div>
            <ChainEditForm key={editing.id} chain={editing} closeHref={href({})} />
          </section>
        )}
        <nav className="seg" aria-label="Filter chains by mix">
          {Object.entries(MIX_FILTERS).map(([k, label]) => (
            <Link
              key={k}
              href={href({ mix: k })}
              className={mixFilter === k ? "active" : ""}
              aria-current={mixFilter === k ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Name</th>
                <th scope="col">Slug</th>
                <th scope="col" className="num">Steps</th>
                <th scope="col">Models</th>
                <th scope="col" className="num">Share of new spots</th>
                <th scope="col" className="num">Runs</th>
                <th scope="col">Created</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shownChains.map((c) => (
                <ClickableRow key={c.id} href={`${href({ chain: String(c.id) })}#steps`}>
                  <td className="id-cell">{c.id}</td>
                  <td>
                    <Link href={`${href({ chain: String(c.id) })}#steps`} className="row-link">
                      {c.name}
                    </Link>
                    <span className="row-sub">{c.description || <em>No description</em>}</span>
                  </td>
                  <td className="id-cell">{c.slug}</td>
                  <td className="num">{c.stepCount}</td>
                  <td>{c.models.join(", ") || <span className="muted">—</span>}</td>
                  <td className="num">
                    {c.share > 0 ? `${c.share}%` : <span className="tag">Not in mix</span>}
                  </td>
                  <td className="num">{c.runs}</td>
                  <td className="nowrap">{fmtDate(c.created_at)}</td>
                  <td className="row-actions">
                    <Link href={href({ edit: String(c.id) })} className="secondary-btn btn-sm">
                      Edit
                    </Link>
                  </td>
                </ClickableRow>
              ))}
              {shownChains.length === 0 && (
                <tr>
                  <td colSpan={9} className="empty-cell">
                    No chains match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="table-panel" id="steps" aria-labelledby="steps-title">
        <div className="table-panel-head">
          <h2 id="steps-title" className="table-panel-title">
            Steps{" "}
            <span className="table-panel-count">
              ({stepFiltersOn ? `${shownSteps.length} of ${steps.data.length}` : steps.data.length})
            </span>
          </h2>
        </div>
        <form className="toolbar" action="/chains">
          {mixFilter !== "all" && <input type="hidden" name="mix" value={mixFilter} />}
          <label className="filter">
            Chain
            <select name="chain" defaultValue={chainFilter}>
              <option value="">All chains</option>
              {chains.data.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="filter">
            Model
            <select name="model" defaultValue={modelFilter}>
              <option value="">All models</option>
              {modelNames.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <input
            className="search"
            type="search"
            name="q"
            defaultValue={params?.q ?? ""}
            placeholder="Search step names and prompt text"
            aria-label="Search steps"
          />
          <button type="submit" className="secondary-btn">
            Apply
          </button>
          {stepFiltersOn && (
            <Link href={href({ chain: "", model: "", q: "" })} className="clear-link">
              Clear filters
            </Link>
          )}
        </form>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Chain</th>
                <th scope="col" className="num">Order</th>
                <th scope="col">Step</th>
                <th scope="col">Model</th>
                <th scope="col">Returns</th>
                <th scope="col">Prompt template</th>
              </tr>
            </thead>
            <tbody>
              {shownSteps.map((s) => (
                <tr key={s.id}>
                  <td className="strong">{chainName.get(s.chain_id) ?? `#${s.chain_id}`}</td>
                  <td className="num">
                    <span className="step-num">{s.step_order}</span>
                  </td>
                  <td>
                    {s.name}
                    <span className="row-sub id-cell">step #{s.id}</span>
                  </td>
                  <td>
                    {s.llm_models?.name ?? "Unknown model"}
                    {s.llm_models?.api_model_id && (
                      <span className="row-sub id-cell">{s.llm_models.api_model_id}</span>
                    )}
                  </td>
                  <td>
                    <span className={`tag ${s.expects_json ? "tag--area" : ""}`}>
                      {s.expects_json ? "JSON" : "Text"}
                    </span>
                  </td>
                  <td className="prompt-cell">
                    <details className="cell-details">
                      <summary>
                        {s.prompt_template.length > 90
                          ? `${s.prompt_template.slice(0, 90).trim()}…`
                          : s.prompt_template}
                      </summary>
                      <pre>{s.prompt_template}</pre>
                    </details>
                  </td>
                </tr>
              ))}
              {shownSteps.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty-cell">
                    No steps match these filters.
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
