import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { listUsers } from "./actions";
import { CreateUserForm, UserRow } from "./users-manager";

export default async function UsersPage() {
  const me = await requireUser();
  if (me.role !== "admin") redirect("/admin");

  const users = await listUsers();

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-[1.35rem] font-extrabold">Accounts</h1>
        <p className="text-sm text-slate-400">Create sign-ins for CEDOC staff and encoders, reset passwords, or turn access off.</p>
      </div>

      <div className="w-full max-w-6xl flex flex-col gap-6">
        <CreateUserForm />

        <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl shadow-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800">
            <h2 className="text-lg font-bold tracking-wide">People with access ({users.length})</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              <span className="text-amber-400 font-semibold">Admins</span> can do everything, including managing accounts and events.{" "}
              <span className="text-sky-400 font-semibold">Encoders</span> can view the dashboards and add or update incidents.
            </p>
          </div>
          <div className="overflow-x-auto">
          <table className="w-full min-w-[46rem] text-sm">
            <thead className="text-left text-[11px] uppercase tracking-widest text-slate-500 border-b border-slate-800">
              <tr>
                <th className="px-6 py-3 font-bold">Name</th>
                <th className="px-6 py-3 font-bold">Username</th>
                <th className="px-6 py-3 font-bold">Role</th>
                <th className="px-6 py-3 font-bold">Last sign-in</th>
                <th className="px-6 py-3 font-bold">Status</th>
                <th className="px-6 py-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <UserRow key={u.id} user={u} isMe={u.id === me.id} />
              ))}
            </tbody>
          </table>
          </div>
        </div>
      </div>
    </div>
  );
}
