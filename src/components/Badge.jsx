import React from "react";

export default function Badge({ children, tone = "neutral" }){
  const map = {
    neutral: "bg-white/60 text-slate-700",
    success: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    warn:    "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    danger:  "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
    info:    "bg-violet-50 text-violet-700 ring-1 ring-violet-200",
  };
  return (
    <span className={["px-2","py-1","rounded-full","text-xs","font-medium", map[tone]].join(" ")}>
      {children}
    </span>
  );
}
