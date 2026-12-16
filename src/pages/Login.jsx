import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";

import { supabase } from "../lib/supabase";
import "./Login.css";

const Login = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [session, setSession] = useState(null);
  const [error, setError] = useState("");

  const location = useLocation();

  useEffect(() => {
    let mounted = true;

    const checkSession = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();

        if (error) throw error;

        if (mounted) {
          setSession(data?.session ?? null);
        }
      } catch (error) {
        console.error("Failed to check session:", error);

        if (mounted) {
          setSession(null);
        }
      } finally {
        if (mounted) {
          setCheckingSession(false);
        }
      }
    };

    checkSession();

    return () => {
      mounted = false;
    };
  }, []);

  const handleLogin = async (event) => {
    event.preventDefault();

    if (submitting) return;

    setError("");
    setSubmitting(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) throw error;

      if (!data?.session) {
        throw new Error("Login successful, but no session was returned.");
      }

      const requestedPath = location.state?.from?.pathname;

      const nextDestination =
        requestedPath && requestedPath !== "/login"
          ? requestedPath
          : "/dashboard";

      setPassword("");
      setSession(data.session);
      onLoginSuccess(nextDestination);
    } catch (error) {
      console.error("Login failed:", error);
      setError(error.message || "Failed to sign in. Please try again.");
      setSubmitting(false);
    }
  };

  if (checkingSession) {
    return (
      <div className="cs-auth-loading">
        <span>Loading workspace...</span>
      </div>
    );
  }

  if (session) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <main className="cs-auth-page">
      <form className="cs-auth-card" onSubmit={handleLogin}>
        <div className="cs-auth-brand">
          FESS<span>STUDIO</span>
        </div>

        <div className="cs-auth-heading">
          <h1>Welcome back.</h1>
          <p>Sign in to your creator workspace.</p>
        </div>

        <div className="cs-auth-field">
          <label htmlFor="cs-email">Email address</label>
          <input
            id="cs-email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
            disabled={submitting}
          />
        </div>

        <div className="cs-auth-field">
          <label htmlFor="cs-password">Password</label>
          <input
            id="cs-password"
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
            disabled={submitting}
          />
        </div>

        {error && (
          <div className="cs-auth-error" role="alert">
            {error}
          </div>
        )}

        <button className="cs-auth-submit" type="submit" disabled={submitting}>
          <span>{submitting ? "Signing in..." : "Sign in"}</span>

          <svg
            className="cs-auth-submit__icon"
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M7 17L17 7M7 7H17V17"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <p className="cs-auth-footer">CREATOR WORKSPACE · Copyright © 2026</p>
      </form>
    </main>
  );
};

export default Login;
