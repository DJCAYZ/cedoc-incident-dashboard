"use client";

import { useActionState } from "react";
import { login } from "./actions";

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction, pending] = useActionState(login, undefined);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next ?? "/"} />

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Username</span>
        <input
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          defaultValue={state?.username}
          required
          autoFocus
          className="bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-600 focus:ring-2 focus:ring-blue-600 focus:border-blue-500 focus:outline-none"
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Password</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-blue-600 focus:border-blue-500 focus:outline-none"
        />
      </label>

      {state?.error && (
        <p role="alert" className="text-sm font-semibold text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-2 bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-xl transition-colors disabled:opacity-60 cursor-pointer"
      >
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
