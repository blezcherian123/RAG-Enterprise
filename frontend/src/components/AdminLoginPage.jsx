import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { apiUrl } from "../api";

const ADMIN_PASSWORD_MIN = 12;

function readErrorMessage(payload, fallback) {
  const detail = payload?.detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
  return fallback;
}

function AdminLoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get("next");
  const safeNext = nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/admin";

  const [mode, setMode] = useState("checking"); // checking | setup | login
  const [setupAvailable, setSetupAvailable] = useState(false);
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

  useEffect(() => {
    let active = true;

    const loadMode = async () => {
      try {
        const response = await fetch(apiUrl("/api/v1/auth/admin/setup/status"));
        if (!response.ok) throw new Error("We couldn’t reach the admin service.");
        const data = await response.json();
        if (!active) return;
        const available = Boolean(data.available);
        setSetupAvailable(available);
        setMode(available ? "setup" : "login");
      } catch (err) {
        if (!active) return;
        setMode("login");
        setError(err.message || "We couldn’t reach the admin service.");
      }
    };

    const token = localStorage.getItem("token");
    if (!token) {
      void loadMode();
      return () => { active = false; };
    }

    fetch(apiUrl("/api/v1/users/me"), { headers: { Authorization: `Bearer ${token}` } }).then(async (profileResponse) => {
      if (!active) return;
      if (profileResponse.ok) {
        const profile = await profileResponse.json();
        if (profile.role === "admin") {
          navigate(safeNext, { replace: true });
          return;
        }
      }
      clearSession();
      await loadMode();
    }).catch(() => {
      if (!active) return;
      clearSession();
      void loadMode();
    });

    return () => { active = false; };
  }, [navigate, safeNext]);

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

  if (mode === "checking") {
    return (
      <>
        <h1>Admin console</h1>
        <p className="auth-subtitle" role="status">Checking workspace administrator setup…</p>
      </>
    );
  }

  const isSetup = mode === "setup";

  return (
    <>
      <span className="auth-badge">Admin console</span>
      <h1>{isSetup ? "Create admin account" : "Admin sign in"}</h1>
      <p className="auth-subtitle">
        {isSetup
          ? "First-run setup — this account becomes the workspace administrator."
          : "Administrator credentials are checked against the workspace database."}
      </p>

      {error && <div className="error-message" role="alert">{error}</div>}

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

        <button type="submit" className="auth-button" disabled={loading}>
          {loading
            ? (isSetup ? "Creating administrator…" : "Signing in…")
            : (isSetup ? "Create admin account" : "Sign in as admin")}
        </button>
      </form>

      <div className="auth-footer">
        <p>
          {isSetup ? (
            <>Already created an administrator?{" "}
              <button type="button" className="auth-link-button" onClick={() => { setMode("login"); setError(""); }}>Sign in</button>
            </>
          ) : setupAvailable ? (
            <>No administrator yet?{" "}
              <button type="button" className="auth-link-button" onClick={() => { setMode("setup"); setError(""); }}>Create the first one</button>
            </>
          ) : (
            <>Need a regular account?{" "}
              <Link to="/signup" className="auth-link">Sign up</Link>
            </>
          )}
        </p>
      </div>

      <div className="auth-footer">
        <p><Link to="/login" className="auth-link">Back to regular sign-in</Link></p>
      </div>
    </>
  );
}

export default AdminLoginPage;
