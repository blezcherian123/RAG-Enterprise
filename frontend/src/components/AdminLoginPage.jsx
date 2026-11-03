import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { apiUrl } from "../api";

const ADMIN_PASSWORD_MIN = 12;

function readErrorMessage(payload, fallback) {
  const detail = payload?.detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
  return fallback;
}

function ShieldIcon({ size = 22 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l7 3v6c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6l7-3z" />
      <rect x="9.2" y="11.4" width="5.6" height="4.6" rx="1.1" />
      <path d="M10.4 11.4V10.3a1.6 1.6 0 013.2 0v1.1" />
    </svg>
  );
}

function AdminLoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get("next");
  const safeNext = nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/admin";

  // checking | setup | login | closed | offline
  const [mode, setMode] = useState("checking");
  // unknown | available | closed — whether the one-time bootstrap is still open
  const [setupState, setSetupState] = useState("unknown");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const clearSession = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  };

  const loadSetup = useCallback(async () => {
    try {
      const response = await fetch(apiUrl("/api/v1/auth/admin/setup/status"));
      if (!response.ok) throw new Error("We couldn’t reach the admin service.");
      const data = await response.json();
      const available = Boolean(data.available);
      setSetupState(available ? "available" : "closed");
      // Only decide the opening tab while we are still on the loading screen.
      setMode((current) => (current === "checking" ? (available ? "setup" : "login") : current));
      return available;
    } catch (err) {
      setSetupState("unknown");
      setMode((current) => (current === "checking" ? "login" : current));
      setError(err.message || "We couldn’t reach the admin service. Make sure the backend is running, then try again.");
      return null;
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      // Defer the status lookup so its setState runs outside the effect body.
      queueMicrotask(() => { void loadSetup(); });
      return;
    }

    fetch(apiUrl("/api/v1/users/me"), { headers: { Authorization: `Bearer ${token}` } }).then(async (profileResponse) => {
      if (profileResponse.ok) {
        const profile = await profileResponse.json();
        if (profile.role === "admin") {
          navigate(safeNext, { replace: true });
          return;
        }
      }
      clearSession();
      await loadSetup();
    }).catch(() => {
      clearSession();
      void loadSetup();
    });
  }, [navigate, safeNext, loadSetup]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
  };

  const openCreateTab = () => {
    if (setupState === "available") switchMode("setup");
    else if (setupState === "closed") switchMode("closed");
    else switchMode("offline");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Enter your administrator email and password.");
      return;
    }
    if (mode === "setup") {
      if (password.length < ADMIN_PASSWORD_MIN) {
        setError(`Password must be at least ${ADMIN_PASSWORD_MIN} characters.`);
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords don’t match.");
        return;
      }
    }

    setLoading(true);
    try {
      const isSetup = mode === "setup";
      const endpoint = isSetup ? "/api/v1/auth/admin/setup" : "/api/v1/auth/admin/login";
      const body = isSetup
        ? { email: email.trim(), password, full_name: fullName.trim() || null }
        : { email: email.trim(), password, tenant_name: "default" };

      const response = await fetch(apiUrl(endpoint), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(readErrorMessage(
          payload,
          response.status === 401 ? "Incorrect email or password" : "Admin sign-in failed. Please try again.",
        ));
      }

      const data = await response.json();
      localStorage.setItem("token", data.access_token);
      localStorage.setItem("user", JSON.stringify(data.user ?? { email: email.trim() }));
      navigate(safeNext, { replace: true });
    } catch (err) {
      setError(err.message || "Admin sign-in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const isSetup = mode === "setup";
  const isClosed = mode === "closed";
  const isOffline = mode === "offline";
  const isChecking = mode === "checking";
  const signInActive = mode === "login";
  const createActive = isSetup || isClosed || isOffline;
  const hasForm = !isClosed && !isOffline && !isChecking;

  const title = isChecking
    ? "Admin console"
    : isSetup
      ? "Create admin account"
      : (isClosed || isOffline)
        ? "Create admin"
        : "Admin sign in";

  return (
    <>
      <span className="auth-badge">Admin console</span>

      <div className="admin-auth-intro">
        <span className="admin-auth-emblem"><ShieldIcon /></span>
        <div className="admin-auth-intro-copy">
          <h1>{title}</h1>
        </div>
      </div>

      {!isChecking && (
        <div className="admin-auth-tabs" role="tablist" aria-label="Administrator access">
          <button type="button" role="tab" aria-selected={signInActive} className={signInActive ? "is-active" : ""} onClick={() => switchMode("login")}>
            <span className="tab-glyph" aria-hidden="true">→</span> Sign in
          </button>
          <button type="button" role="tab" aria-selected={createActive} className={createActive ? "is-active" : ""} onClick={openCreateTab}>
            <span className="tab-glyph" aria-hidden="true">+</span> Create admin
          </button>
        </div>
      )}

      {isChecking && <div className="admin-auth-progress" role="status" aria-label="Loading"><i /><i /><i /></div>}

      {isClosed && (
        <div className="auth-notice" role="status">
          First-run setup is already finished, so this page only signs administrators in. Sign in with an administrator account, then choose <strong>New administrator</strong> in the admin console to save another admin to the database.
        </div>
      )}

      {isOffline && (
        <div className="auth-notice" role="alert">
          We couldn’t reach the admin service, so we can’t tell whether first-run setup is still open. Start the backend, then check again.
        </div>
      )}

      {hasForm && error && <div className="error-message" role="alert">{error}</div>}

      {isClosed && (
        <div className="admin-auth-actions">
          <button type="button" className="auth-button" onClick={() => switchMode("login")}>Go to sign in</button>
        </div>
      )}

      {isOffline && (
        <div className="admin-auth-actions">
          <button type="button" className="auth-button" onClick={() => { setError(""); void loadSetup(); }}>Check again</button>
          <button type="button" className="auth-button secondary" onClick={() => switchMode("login")}>Go to sign in</button>
        </div>
      )}

      {hasForm && (
        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          {isSetup && (
            <div className="form-group">
              <label htmlFor="admin-full-name">Full name (optional)</label>
              <input
                id="admin-full-name"
                type="text"
                placeholder="Ada Lovelace"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="admin-email">Admin email</label>
            <input
              id="admin-email"
              type="email"
              placeholder="admin@yourcompany.com"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              type="password"
              placeholder={isSetup ? `Minimum ${ADMIN_PASSWORD_MIN} characters` : "Enter your password"}
              autoComplete={isSetup ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {isSetup && (
            <div className="form-group">
              <label htmlFor="admin-password-confirm">Confirm password</label>
              <input
                id="admin-password-confirm"
                type="password"
                placeholder="Repeat the password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
          )}

          <button type="submit" className="auth-button admin-submit" disabled={loading}>
            {loading
              ? (isSetup ? "Creating administrator…" : "Signing in…")
              : (isSetup ? "Create admin account" : "Sign in as admin")}
            {!loading && <span aria-hidden="true">→</span>}
          </button>
        </form>
      )}

      <div className="auth-footer">
        <p><Link to="/login" className="auth-link">Back to regular sign-in</Link></p>
      </div>
    </>
  );
}

export default AdminLoginPage;
