"use client";

import { useRouter } from "next/navigation";

// A table row you can click anywhere to open. The row still holds a real link
// for keyboard and screen-reader users; clicks on links, buttons or form
// fields inside the row, and clicks that end a text selection, are left alone.
export default function ClickableRow({ href, children }) {
  const router = useRouter();
  function open(e) {
    if (e.target.closest("a, button, input, select, textarea, summary, label")) return;
    if (window.getSelection()?.toString()) return;
    if (e.metaKey || e.ctrlKey) window.open(href, "_blank", "noopener");
    else router.push(href);
  }
  return (
    <tr className="row-click" onClick={open}>
      {children}
    </tr>
  );
}
