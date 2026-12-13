import Link from "next/link";
import { getAdminStatus } from "@/lib/auth";

// Top bar: brand, who's signed in, sign out. Navigation lives in the sidebar.
export default async function AdminNav() {
  const { user, profile } = await getAdminStatus();
  const name = profile?.first_name || user?.email;

  return (
    <header className="nav">
      <div className="nav-top">
        <Link href="/" className="nav-brand">
          <span className="nav-wordmark">Little Spots NYC</span>
          <span className="nav-badge">ADMIN CONSOLE</span>
        </Link>

        {user && (
          <div className="nav-access">
            <span className="nav-user" title={user.email}>
              {name}
            </span>
            <form action="/auth/signout" method="post">
              <button type="submit" className="nav-btn">
                Sign out
              </button>
            </form>
          </div>
        )}
      </div>
    </header>
  );
}
