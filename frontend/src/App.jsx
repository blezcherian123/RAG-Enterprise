import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AuthLayout from "./components/AuthLayout";
import LoginPage from "./components/LoginPage";
import SignupPage from "./components/SignupPage";
import AdminLoginPage from "./components/AdminLoginPage";
import Dashboard from "./components/Dashboard";
import ChatPage from "./components/ChatPage";
import AdminPage from "./components/AdminPage";
import ErrorBoundary from "./components/ErrorBoundary";
import "./App.css";

function RequireAuth({ children }) {
  return localStorage.getItem("token") ? children : <Navigate to="/login" replace />;
}

function GuestOnly({ children }) {
  return localStorage.getItem("token") ? <Navigate to="/dashboard" replace /> : children;
}

function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Routes>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
          <Route path="/signup" element={<GuestOnly><SignupPage /></GuestOnly>} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
        </Route>
        <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="/chat/:role" element={<RequireAuth><ChatPage /></RequireAuth>} />
        <Route path="/admin" element={<RequireAuth><AdminPage /></RequireAuth>} />
        <Route path="/hr" element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="/employee" element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="/finance-employee" element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="/c-level" element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
