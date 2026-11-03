import { Outlet, useLocation } from "react-router-dom";
import "../css/LoginPage.css";

function AuthLayout() {
  const { pathname } = useLocation();
  const isAdmin = pathname.startsWith("/admin");
  const mode = pathname.includes("/signup") ? "signup-mode" : isAdmin ? "admin-mode" : "login-mode";

  const eyebrow = isAdmin ? "ADMIN CONSOLE" : "WELCOME TO";
  const tagline = isAdmin
    ? "Secure workspace administration — sign in, or create the first administrator."
    : "Intelligent enterprise knowledge management system powered by RAG";

  return (
    <div key={mode} className={`auth-container ${mode}`}>
      <div className="auth-branding">
        <h2>{eyebrow}</h2>
        <div className="logo">Homeegram</div>
        <p>{tagline}</p>
        {isAdmin && (
          <div className="brand-chip">
            <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3l7 3v6c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6l7-3z" />
              <path d="M9.5 12.2l1.8 1.8 3.4-3.6" />
            </svg>
            <span>Role-protected access</span>
          </div>
        )}
      </div>

      <div className="auth-form-container">
        <div className="auth-card">
          <Outlet />
        </div>
      </div>
    </div>
  );
}

export default AuthLayout;
