"use server";

import { revalidatePath } from "next/cache";
import { adminOrError } from "@/lib/auth";

// UPDATE: a chain's name and description. Steps are edited in Chain Studio.
export async function updateChainDetails(prevState, formData) {
  const auth = await adminOrError();
  if (auth.error) return { ok: false, message: auth.error };

  const id = Number(formData.get("id"));
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  if (!Number.isInteger(id)) return { ok: false, message: "Unknown chain." };
  if (!name || name.length > 80) return { ok: false, message: "Name must be 1 to 80 characters." };
  if (description.length > 500) return { ok: false, message: "Description must be 500 characters or fewer." };

  const { error } = await auth.db
    .from("prompt_chains")
    .update({ name, description: description || null })
    .eq("id", id);
  if (error) return { ok: false, message: error.message };

  revalidatePath("/chains");
  revalidatePath("/mix");
  return { ok: true, message: "Saved." };
}
