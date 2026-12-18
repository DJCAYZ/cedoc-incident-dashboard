import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { UserMenu } from "@/components/user-menu";
import { ChangePasswordForm } from "./change-password-form";

export default async function AccountPage() {
  const me = await requireUser();

  return (
    <div className="flex flex-col min-h-screen bg-slate-950 text-white">
      <div className="w-full bg-slate-900/80 backdrop-blur-md px-12 py-5 shadow-2xl border-b-2 border-slate-800 flex justify-between items-center shrink-0">
        <Link href="/">
          <h1 className="text-white text-3xl font-black tracking-widest uppercase flex items-center gap-3">
            <span className="w-3.5 h-3.5 bg-blue-500 rounded-full"></span>
            My Account
          </h1>
        </Link>
        <div className="flex gap-6 items-center">
          <Link href="/" className="text-xl font-bold text-slate-400 hover:text-white transition-colors">Live Feed</Link>
          <Link href="/admin" className="text-xl font-bold text-slate-400 hover:text-white transition-colors">Admin Portal</Link>
          <UserMenu />
        </div>
      </div>

      <div className="p-8 w-full max-w-md mx-auto">
        <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl shadow-2xl p-6">
          <h2 className="text-lg font-bold tracking-wide">Change password</h2>
          <p className="text-xs text-slate-400 mt-0.5 mb-5">
            Signed in as <span className="font-mono text-slate-200">{me.username}</span>. Changing your password signs you out on other devices.
          </p>
          <ChangePasswordForm />
        </div>
      </div>
    </div>
  );
}
