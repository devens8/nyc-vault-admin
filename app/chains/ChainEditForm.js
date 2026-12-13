"use client";

import Link from "next/link";
import { useActionState } from "react";
import { updateChainDetails } from "./actions";

export default function ChainEditForm({ chain, closeHref }) {
  const [state, action, pending] = useActionState(updateChainDetails, { ok: false, message: "" });
  return (
    <form action={action} className="crud-form">
      <input type="hidden" name="id" value={chain.id} />
      <div className="crud-fields">
        <label className="field">
          <span>Name</span>
          <input name="name" required maxLength={80} defaultValue={chain.name} />
        </label>
        <label className="field">
          <span>Description</span>
          <textarea name="description" rows={2} maxLength={500} defaultValue={chain.description ?? ""} />
        </label>
      </div>
      {state.message && (
        <p className={state.ok ? "form-success" : "form-error"} role="status">
          {state.message}
        </p>
      )}
      <div className="form-actions">
        <button type="submit" className="primary-btn" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </button>
        <Link href={closeHref} className="secondary-btn">
          Close
        </Link>
      </div>
    </form>
  );
}
