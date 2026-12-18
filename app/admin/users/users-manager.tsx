"use client";

import { useActionState, useState, useTransition } from "react";
import { fmt } from "@/lib/time";
import { createUser, resetUserPassword, setUserActive, setUserRole } from "./actions";
import type { Role } from "@/lib/auth";

const inputClass =
  "bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white placeholder-slate-500 text-sm focus:ring-2 focus:ring-blue-600 focus:border-blue-500 focus:outline-none";

export function CreateUserForm() {
  const [state, formAction, pending] = useActionState(createUser, undefined);

  return (
    <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl shadow-2xl p-6">
      <h2 className="text-lg font-bold tracking-wide">Create an account</h2>
      <p className="text-xs text-slate-400 mt-0.5 mb-4">
        Leave the password blank to generate one. You&apos;ll see it once, so give it to the person right away. They can change it after signing in.
      </p>

      <form action={formAction} className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
        <label className="flex flex-col gap-1 md:col-span-1">
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Full name</span>
          <input name="display_name" required placeholder="Juan Dela Cruz" className={inputClass} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Username</span>
          <input name="username" required placeholder="jdelacruz" autoCapitalize="none" className={inputClass} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Role</span>
          <select name="role" defaultValue="encoder" className={inputClass}>
            <option value="encoder">Encoder (incidents only)</option>
            <option value="admin">CEDOC Admin (everything)</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Password (optional)</span>
          <input name="password" type="text" autoComplete="off" placeholder="Auto-generate" className={inputClass} />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-2.5 px-5 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
        >
          {pending ? "Creating..." : "Create account"}
        </button>
      </form>

      {state?.error && (
        <p role="alert" className="mt-4 text-sm font-semibold text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
          {state.error}
        </p>
      )}
      {state?.created && (
        <div className="mt-4 text-sm bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-4 py-3">
          <p className="font-semibold text-emerald-300">Account created. Give these to the person:</p>
          <p className="mt-1 font-mono text-white">
            Username: <b>{state.created.username}</b> &nbsp;·&nbsp; Password: <b>{state.created.password}</b>
          </p>
        </div>
      )}
    </div>
  );
}

type UserRowData = {
  id: number;
  username: string;
  display_name: string;
  role: string;
  active: boolean;
  last_login_at: number | null;
};

export function UserRow({ user, isMe }: { user: UserRowData; isMe: boolean }) {
  const [pending, startTransition] = useTransition();
  const [newPassword, setNewPassword] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = (fn: () => Promise<unknown>) =>
    startTransition(async () => {
      setError(null);
      try {
        await fn();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
      }
    });

  const handleReset = () => {
    if (!confirm(`Reset the password for ${user.display_name}? They will be signed out everywhere.`)) return;
    run(async () => setNewPassword(await resetUserPassword(user.id)));
  };

  const handleToggleActive = () => {
    if (user.active && !confirm(`Disable ${user.display_name}? They will be signed out and can't sign in until you enable the account again.`)) return;
    run(() => setUserActive(user.id, !user.active));
  };

  return (
    <tr className={`border-b border-slate-800/60 last:border-0 ${user.active ? "" : "opacity-50"}`}>
      <td className="px-6 py-3 font-semibold">
        {user.display_name}
        {isMe && <span className="ml-2 text-[10px] text-slate-500 font-mono">(you)</span>}
      </td>
      <td className="px-6 py-3 font-mono text-slate-300">{user.username}</td>
      <td className="px-6 py-3">
        <select
          value={user.role}
          disabled={isMe || pending}
          onChange={(e) => run(() => setUserRole(user.id, e.target.value as Role))}
          className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-sm disabled:opacity-60"
        >
          <option value="encoder">Encoder</option>
          <option value="admin">CEDOC Admin</option>
        </select>
      </td>
      <td className="px-6 py-3 text-slate-400">
        {user.last_login_at ? fmt(user.last_login_at, "MMM D, YYYY h:mm A") : "Never"}
      </td>
      <td className="px-6 py-3">
        <span className={`text-xs font-bold ${user.active ? "text-emerald-400" : "text-rose-400"}`}>
          {user.active ? "Active" : "Disabled"}
        </span>
      </td>
      <td className="px-6 py-3">
        <div className="flex justify-end gap-2">
          {isMe && <span className="text-xs text-slate-500">Change yours under &ldquo;Password&rdquo;</span>}
          {!isMe && (
            <button
              onClick={handleReset}
              disabled={pending}
              className="text-xs font-semibold bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg disabled:opacity-50 cursor-pointer"
            >
              Reset password
            </button>
          )}
          {!isMe && (
            <button
              onClick={handleToggleActive}
              disabled={pending}
              className={`text-xs font-semibold px-3 py-1.5 rounded-lg disabled:opacity-50 cursor-pointer ${user.active ? "bg-rose-950/60 hover:bg-rose-700 text-rose-200" : "bg-emerald-900/60 hover:bg-emerald-700 text-emerald-200"}`}
            >
              {user.active ? "Disable" : "Enable"}
            </button>
          )}
        </div>
        {newPassword && (
          <p className="mt-2 text-right text-xs text-emerald-300">
            New password: <b className="font-mono text-white">{newPassword}</b>
          </p>
        )}
        {error && <p className="mt-2 text-right text-xs text-rose-400">{error}</p>}
      </td>
    </tr>
  );
}
