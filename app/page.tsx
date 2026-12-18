export const dynamic = "force-dynamic";

import { getActiveSessions } from "./actions";
import { WallDashboard } from "./wall/wall-dashboard";
import Link from "next/link";
import { UserMenu } from "@/components/user-menu";
import { requireUser } from "@/lib/auth";

export default async function Home() {
  const user = await requireUser();
  const activeSessions = await getActiveSessions();

  if (activeSessions.length === 0) {
    return (
      <div className="flex flex-col h-screen bg-slate-950 items-center justify-center text-center p-8">
        <div className="bg-slate-900/80 backdrop-blur-md p-12 rounded-3xl border border-slate-700 shadow-2xl max-w-2xl w-full">
          <div className="w-16 h-16 bg-blue-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <span className="w-8 h-8 bg-blue-500 rounded-full animate-pulse"></span>
          </div>
          <h1 className="text-4xl font-black text-white tracking-widest uppercase mb-4">No Active Events</h1>
          {user.role === "admin" ? (
            <>
              <p className="text-slate-400 text-lg mb-8">The live dashboard requires an active event session to display data. Please create a new event from the Admin Portal.</p>
              <Link href="/admin" className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-8 rounded-lg transition-colors inline-block">
                Go to Admin Portal
              </Link>
            </>
          ) : (
            <p className="text-slate-400 text-lg mb-8">There&apos;s no active event right now. CEDOC will start one when there&apos;s something to log.</p>
          )}
          <div className="mt-8 flex justify-center"><UserMenu /></div>
        </div>
      </div>
    );
  }

  return <WallDashboard sessions={activeSessions} user={{ display_name: user.display_name, role: user.role }} />;
}
