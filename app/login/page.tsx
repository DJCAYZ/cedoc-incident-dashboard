import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;

  if (await getCurrentUser()) {
    redirect(next?.startsWith("/") && !next.startsWith("//") ? next : "/");
  }

  return (
    <div className="flex flex-col min-h-screen items-center justify-center p-6 bg-slate-950/70">
      <div className="bg-slate-900/90 backdrop-blur-md p-10 rounded-3xl border border-slate-700 shadow-2xl w-full max-w-md">
        <div className="flex items-center gap-3 mb-2">
          <span className="w-3.5 h-3.5 bg-blue-500 rounded-full animate-pulse"></span>
          <h1 className="text-3xl font-black text-white tracking-widest uppercase">CEDOC</h1>
        </div>
        <p className="text-slate-400 text-sm mb-8">Incident Dashboard. Sign in with the account CEDOC gave you.</p>
        <LoginForm next={next} />
      </div>
    </div>
  );
}
