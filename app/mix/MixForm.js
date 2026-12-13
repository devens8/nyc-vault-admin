"use client";

import { useActionState, useState } from "react";
import { updateMix } from "./actions";

export default function MixForm({ chains }) {
  const [state, formAction, pending] = useActionState(updateMix, { ok: false, message: "" });
  const [weights, setWeights] = useState(() =>
    Object.fromEntries(chains.map((c) => [c.id, c.weight]))
  );
  const total = Object.values(weights).reduce((s, w) => s + (Number(w) || 0), 0);

  return (
    <form action={formAction} className="table-panel">
      <div className="table-panel-head">
        <h2 className="table-panel-title">
          Chains <span className="table-panel-count">({chains.length})</span>
        </h2>
        <button type="submit" className="primary-btn" disabled={pending}>
          {pending ? "Saving…" : "Save mix"}
        </button>
      </div>
      <div className="table-wrap">
        <table className="data-table mix-table">
          <thead>
            <tr>
              <th scope="col">Chain</th>
              <th scope="col">Weight</th>
              <th scope="col">Share of new spots</th>
            </tr>
          </thead>
          <tbody>
            {chains.map((c) => {
              const share = total ? ((Number(weights[c.id]) || 0) / total) * 100 : 0;
              return (
                <tr key={c.id}>
                  <td>
                    <strong>{c.name}</strong>
                    <span className="row-sub id-cell">{c.slug}</span>
                  </td>
                  <td>
                    <input
                      type="number"
                      name={`w_${c.id}`}
                      min={0}
                      max={100}
                      step={1}
                      value={weights[c.id]}
                      onChange={(e) => setWeights({ ...weights, [c.id]: e.target.value })}
                      className="mix-input"
                      aria-label={`Weight for ${c.name}`}
                      required
                    />
                  </td>
                  <td>
                    {share > 0 ? (
                      <>
                        <div className="mix-bar" aria-hidden="true">
                          <span style={{ width: `${share}%` }} />
                        </div>
                        <span className="num">{share.toFixed(0)}%</span>
                      </>
                    ) : (
                      <span className="mix-off">Not used</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="table-foot">
        Weights are compared with each other, so they don&apos;t need to add up to 100. A chain
        with weight 10 next to one with weight 40 writes 1 in every 5 spots. Set a weight to 0 to
        stop using that chain.
      </p>
      {state.message && (
        <p className={state.ok ? "form-success" : "form-error"} role="status">
          {state.message}
        </p>
      )}
    </form>
  );
}
