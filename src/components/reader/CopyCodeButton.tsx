"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
export function CopyCodeButton({
  code,
  label = "Copy code",
}: {
  code: string;
  label?: string;
}) {
  const [state, setState] = useState("Copy");
  return (
    <button
      aria-label={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setState("Copied");
        } catch {
          setState("Copy unavailable");
        }
      }}
    >
      {state === "Copied" ? <Check size={14} /> : <Copy size={14} />}{" "}
      <span aria-live="polite">{state}</span>
    </button>
  );
}
