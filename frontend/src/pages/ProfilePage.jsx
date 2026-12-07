import { LogOut, Mail, ShieldCheck, User } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { formatDateOnly } from "../utils/dateUtils";

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="max-w-2xl space-y-5 pb-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
          Profile
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Your Sorted account details and active session.
        </p>
      </div>

      <div className="bg-white rounded-3xl shadow-sm p-6 space-y-5 animate-card-reveal">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-full bg-[#18181B] text-[#D7F46E] flex items-center justify-center font-bold text-xl">
            {user?.full_name?.[0]?.toUpperCase() || "U"}
          </div>
          <div>
            <h2 className="text-lg font-bold text-zinc-900">
              {user?.full_name}
            </h2>
            <p className="text-sm text-zinc-500">{user?.email}</p>
          </div>
        </div>

        <div className="border-t border-zinc-100 pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="flex items-center gap-2.5 text-zinc-700">
            <User className="h-4 w-4 text-zinc-400" />
            <span>Account ID: #{user?.id}</span>
          </div>
          <div className="flex items-center gap-2.5 text-zinc-700">
            <Mail className="h-4 w-4 text-zinc-400" />
            <span>{user?.email}</span>
          </div>
          <div className="flex items-center gap-2.5 text-zinc-700">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Status: {user?.is_active ? "Active" : "Inactive"}</span>
          </div>
          <div className="text-zinc-700">
            <span>Member since {formatDateOnly(user?.created_at)}</span>
          </div>
        </div>

        <div className="border-t border-zinc-100 pt-5 flex justify-end">
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
