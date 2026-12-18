"use client";

import { useActionState } from "react";
import { changePassword } from "./actions";

const inputClass =
  "bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:ring-2 focus:ring-blue-600 focus:border-blue-500 focus:outline-none";

export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(changePassword, undefined);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Current password</span>
        <input name="current" type="password" autoComplete="current-password" required className={inputClass} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">New password</span>
        <input name="new" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">New password again</span>
        <input name="confirm" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
      </label>

      {state?.error && (
        <p role="alert" className="text-sm font-semibold text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">{state.error}</p>
      )}
      {state?.success && (
        <p className="text-sm font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">Password changed.</p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-2.5 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
      >
        {pending ? "Saving..." : "Change password"}
      </button>
    </form>
  );
}
