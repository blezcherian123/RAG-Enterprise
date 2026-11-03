import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiUrl } from "../api";
import "./AdminPage.css";

const roleMeta = {
  admin: { label: "Admin", tone: "violet" },
  hr: { label: "People & HR", tone: "violet" },
  employee: { label: "Employee", tone: "blue" },
  finance: { label: "Finance", tone: "amber" },
  c_level: { label: "Executive", tone: "mint" },
};

const roleFor = (role) => roleMeta[role] || { label: role || "Member", tone: "blue" };

function AdminPage() {
  const navigate = useNavigate();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [denied, setDenied] = useState(false);
  const [needsAdmin, setNeedsAdmin] = useState(false);
  const [query, setQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({ fullName: "", email: "", password: "" });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createSuccess, setCreateSuccess] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/admin/login?next=/admin", { replace: true });
      return undefined;
    }
    let active = true;
    const headers = { Authorization: `Bearer ${token}` };

    const endLoading = (setter, value) => {
      if (!active) return;
      setter(value);
      setLoading(false);
    };

    fetch(apiUrl("/api/v1/users/me"), { headers }).then(async (profileResponse) => {
      if (profileResponse.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/admin/login?next=/admin", { replace: true });
        return;
      }
      if (!profileResponse.ok) throw new Error("We couldn’t verify your workspace access.");
      const profile = await profileResponse.json();
      if (profile.role !== "admin") {
        endLoading(setNeedsAdmin, true);
        return;
      }
      return fetch(apiUrl("/api/v1/users/?limit=100"), { headers }).then(async (listResponse) => {
        if (listResponse.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          navigate("/admin/login?next=/admin", { replace: true });
          return;
        }
        if (listResponse.status === 403) {
          endLoading(setDenied, true);
          return;
        }
        if (!listResponse.ok) throw new Error("We couldn’t load your workspace members.");
        const data = await listResponse.json();
        if (!active) return;
        setMembers(Array.isArray(data) ? data : []);
        setLoading(false);
      });
    }).catch((error) => {
      if (active) {
        setLoadError(error.message || "We couldn’t load your workspace members.");
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, [navigate]);

  // The console is admin-only: drop the current session and ask for an admin sign-in.
  const signInAsAdmin = () => {
    const token = localStorage.getItem("token");
    if (token) {
      void fetch(apiUrl("/api/v1/auth/logout"), {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        keepalive: true,
      }).catch(() => {});
    }
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/admin/login?next=/admin");
  };

  // Admins may provision extra administrators; the row lands in the users table
  // with role "admin" and a hashed password (never plaintext).
  const createAdministrator = async (event) => {
    event.preventDefault();
    setCreateError("");
    setCreateSuccess("");
    const email = createForm.email.trim();
    const password = createForm.password;
    if (!email || !password) {
      setCreateError("Enter an email and a password for the new administrator.");
      return;
    }
    if (password.length < 12) {
      setCreateError("Password must be at least 12 characters.");
      return;
    }
    const token = localStorage.getItem("token");
    setCreating(true);
    try {
      const response = await fetch(apiUrl("/api/v1/users/"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          email,
          full_name: createForm.fullName.trim() || null,
          password,
          role: "admin",
        }),
      });
      if (response.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/admin/login?next=/admin", { replace: true });
        return;
      }
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        const detail = typeof payload?.detail === "string" ? payload.detail : null;
        throw new Error(detail || "We couldn’t create that administrator.");
      }
      const created = await response.json();
      setMembers((current) => [...current, created]);
      setCreateForm({ fullName: "", email: "", password: "" });
      setShowCreate(false);
      setCreateSuccess(`${created.email} was saved as an administrator.`);
    } catch (err) {
      setCreateError(err.message || "We couldn’t create that administrator.");
    } finally {
      setCreating(false);
    }
  };

  const filteredMembers = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return members;
    return members.filter((member) => {
      const role = roleFor(member.role).label.toLowerCase();
      return (member.full_name || "").toLowerCase().includes(term)
        || (member.email || "").toLowerCase().includes(term)
        || role.includes(term);
    });
  }, [members, query]);

  const adminCount = members.filter((member) => member.role === "admin").length;
  const activeCount = members.filter((member) => member.is_active).length;

  const stateView = (title, message, actions) => (
    <div className="admin-state" role={loadError ? "alert" : "status"}>
      <h2>{title}</h2>
      <p>{message}</p>
      <div className="admin-actions">{actions}</div>
    </div>
  );

  if (loading) {
    return (
      <div className="admin-shell">
        <div className="admin-state" role="status"><p>Loading your workspace members…</p></div>
      </div>
    );
  }

  if (needsAdmin || denied) {
    return (
      <div className="admin-shell">
        {stateView(
          denied ? "Admin access required" : "Administrator sign-in required",
          denied
            ? "This console is limited to workspace administrators. Sign in with an admin account to manage your workspace members."
            : "You are signed in, but this account is not an administrator. Sign in with an admin account to open the admin console.",
          <>
            <button className="admin-button primary" onClick={signInAsAdmin}>Sign in as admin</button>
            <button className="admin-button" onClick={() => navigate("/dashboard")}>Back to dashboard</button>
          </>,
        )}
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="admin-shell">
        {stateView(
          "We couldn’t open the admin console",
          loadError,
          <>
            <button className="admin-button primary" onClick={() => window.location.reload()}>Try again</button>
            <button className="admin-button" onClick={() => navigate("/dashboard")}>Back to dashboard</button>
          </>,
        )}
      </div>
    );
  }

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <a className="admin-brand" href="/dashboard" aria-label="Homeegram home"><span className="admin-orbit">h</span><span>Homeegram</span></a>
        <div className="admin-topbar-actions">
          <span className="admin-secure"><span /> Secure workspace</span>
          <button className="admin-back" onClick={() => navigate("/dashboard")}><span>←</span> Dashboard</button>
        </div>
      </header>

      <main className="admin-main">
        <div className="admin-eyebrow"><span className="admin-eyebrow-line" /> ADMIN CONSOLE</div>
        <h1 className="admin-title">Workspace admin</h1>
        <p className="admin-subtitle">Manage the people who can access your company knowledge workspace. Every member below belongs to your own tenant.</p>

        <section className="admin-stats" aria-label="Workspace summary">
          <div className="admin-stat"><span>Total members</span><strong>{members.length}</strong></div>
          <div className="admin-stat"><span>Active accounts</span><strong>{activeCount}</strong></div>
          <div className="admin-stat"><span>Administrators</span><strong>{adminCount}</strong></div>
        </section>

        <section aria-labelledby="members-heading">
          <div className="admin-toolbar">
            <div><h2 id="members-heading">Workspace members</h2><p>{filteredMembers.length} of {members.length} shown</p></div>
            <div className="admin-toolbar-actions">
              <input className="admin-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, email or role" aria-label="Search workspace members" />
              <button type="button" className="admin-button primary" onClick={() => { setShowCreate((open) => !open); setCreateError(""); setCreateSuccess(""); }}>{showCreate ? "Close" : "+ New administrator"}</button>
            </div>
          </div>

          {createSuccess && <div className="admin-flash success" role="status">{createSuccess}</div>}

          {showCreate && (
            <form className="admin-create" onSubmit={createAdministrator} noValidate>
              <div className="admin-create-head"><strong>New administrator</strong><span>Saved to the workspace database with the admin role</span></div>
              {createError && <div className="admin-flash error" role="alert">{createError}</div>}
              <div className="admin-create-grid">
                <label className="admin-field">Full name (optional)
                  <input type="text" placeholder="Ada Lovelace" autoComplete="name" value={createForm.fullName} onChange={(event) => setCreateForm((current) => ({ ...current, fullName: event.target.value }))} />
                </label>
                <label className="admin-field">Email
                  <input type="email" placeholder="admin@yourcompany.com" autoComplete="email" value={createForm.email} onChange={(event) => setCreateForm((current) => ({ ...current, email: event.target.value }))} required />
                </label>
                <label className="admin-field">Password
                  <input type="password" placeholder="Minimum 12 characters" autoComplete="new-password" value={createForm.password} onChange={(event) => setCreateForm((current) => ({ ...current, password: event.target.value }))} required />
                </label>
              </div>
              <div className="admin-create-actions">
                <button type="submit" className="admin-button primary" disabled={creating}>{creating ? "Creating…" : "Create administrator"}</button>
                <button type="button" className="admin-button" onClick={() => { setShowCreate(false); setCreateError(""); }}>Cancel</button>
              </div>
            </form>
          )}

          <div className="admin-list">
            <div className="admin-row admin-row-head"><span>Member</span><span>Role</span><span>Status</span><span>ID</span></div>
            {filteredMembers.length === 0 && <div className="admin-empty">No members match “{query}”.</div>}
            {filteredMembers.map((member) => {
              const role = roleFor(member.role);
              const initial = (member.full_name || member.email || "?").trim().charAt(0).toUpperCase();
              return (
                <div className="admin-row" key={member.id}>
                  <div className="admin-member">
                    <span className="admin-avatar">{initial}</span>
                    <span className="admin-member-copy">
                      <strong>{member.full_name || member.email}</strong>
                      {member.full_name && <small>{member.email}</small>}
                    </span>
                  </div>
                  <span className={`admin-role ${role.tone}`}>{role.label}</span>
                  <span className={`admin-status ${member.is_active ? "" : "inactive"}`}><i />{member.is_active ? "Active" : "Inactive"}</span>
                  <span className="admin-id">#{member.id}</span>
                </div>
              );
            })}
          </div>
        </section>

        <footer className="admin-footer"><span>Administrators manage users inside their own tenant</span><span className="admin-footer-spark">✦</span><span>Changes sync with the Homeegram API</span></footer>
      </main>
    </div>
  );
}

export default AdminPage;
