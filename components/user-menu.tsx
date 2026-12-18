import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { logout } from "@/app/login/actions";

/** Signed-in user, account links and sign-out, for the page headers. */
export async function UserMenu() {
  const user = await getCurrentUser();
  if (!user) return null;

  return (
    <div className="flex items-center gap-3 pl-6 border-l border-slate-700">
      <div className="flex flex-col items-end leading-tight">
        <span className="text-sm font-bold text-white">{user.display_name}</span>
        <span className={`text-[10px] font-bold uppercase tracking-widest ${user.role === "admin" ? "text-amber-400" : "text-sky-400"}`}>
          {user.role === "admin" ? "CEDOC Admin" : "Encoder"}
        </span>
      </div>
      {user.role === "admin" && (
        <Link href="/admin/users" className="text-sm font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg transition-colors">
          Accounts
        </Link>
      )}
      <Link href="/account" className="text-sm font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg transition-colors">
        Password
      </Link>
      <form action={logout}>
        <button type="submit" className="text-sm font-semibold text-rose-300 hover:text-white bg-rose-950/60 hover:bg-rose-700 px-3 py-1.5 rounded-lg transition-colors cursor-pointer">
          Sign out
        </button>
      </form>
    </div>
  );
}
