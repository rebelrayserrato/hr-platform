"use client";

// Debounced search box for the agents list. Pushes the query into the URL
// (?search=) so the server component re-filters, preserving the active status
// tab. Debounced to avoid a navigation per keystroke.
import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export function AgentsSearch({
  companyId,
  status,
  initial,
}: {
  companyId: string;
  status?: string;
  initial?: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initial ?? "");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (value.trim()) params.set("search", value.trim());
      const qs = params.toString();
      router.replace(`/axarium/${companyId}/agents${qs ? `?${qs}` : ""}`);
    }, 300);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <input
      value={value}
      onChange={(e) => setValue(e.target.value)}
      placeholder="Search agents by name or title…"
      style={{
        width: "100%",
        maxWidth: 320,
        padding: "0.45rem 0.75rem",
        border: "1px solid #d1d5db",
        borderRadius: 6,
        fontSize: "0.875rem",
        outline: "none",
        boxSizing: "border-box",
      }}
    />
  );
}
