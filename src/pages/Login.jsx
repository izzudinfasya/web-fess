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
  const [success, setSuccess] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);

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

        if (mounted) setSession(null);
      } finally {
        if (mounted) setCheckingSession(false);
      }
    };

    checkSession();

    return () => {
      mounted = false;
    };
  }, []);

  const validateForm = () => {
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      return "Please enter your email address.";
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(trimmedEmail)) {
      return "Please enter a valid email address.";
    }

    if (!password) {
      return "Please enter your password.";
    }

    if (isRegistering && password.length < 8) {
      return "Your password must be at least 8 characters long.";
    }

    return "";
  };

  const handleLogin = async (event) => {
    event.preventDefault();

    if (submitting) return;

    setError("");
    setSuccess("");

    const validationError = validateForm();

    if (validationError) {
      setError(validationError);
      return;
    }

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
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (event) => {
    event.preventDefault();

    if (submitting) return;

    setError("");
    setSuccess("");

    const validationError = validateForm();

    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });

      if (error) throw error;

      if (data?.session) {
        setPassword("");
        setSession(data.session);
        onLoginSuccess("/dashboard");
      } else {
        setSuccess(
          "Account created. Please check your email to verify your account.",
        );
      }
    } catch (error) {
      console.error("Registration failed:", error);
      setError(error.message || "Failed to create account.");
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = () => {
    setIsRegistering(!isRegistering);
    setError("");
    setSuccess("");
    setPassword("");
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
      <form
        className="cs-auth-card"
        onSubmit={isRegistering ? handleRegister : handleLogin}
        noValidate
      >
        <div className="cs-auth-brand">
          FESS<span>STUDIO</span>
        </div>

        <div className="cs-auth-heading">
          <h1>{isRegistering ? "Create your account." : "Welcome back."}</h1>
          <p>
            {isRegistering
              ? "Create your creator workspace account."
              : "Sign in to your creator workspace."}
          </p>
        </div>

        <div className="cs-auth-field">
          <label htmlFor="cs-email">Email address</label>
          <input
            id="cs-email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError("");
              setSuccess("");
            }}
            autoComplete="email"
            disabled={submitting}
          />
        </div>

        <div className="cs-auth-field">
          <label htmlFor="cs-password">
            {isRegistering ? "Create password" : "Password"}
          </label>
          <input
            id="cs-password"
            type="password"
            placeholder={
              isRegistering ? "Minimum 8 characters" : "Enter your password"
            }
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setError("");
              setSuccess("");
            }}
            autoComplete={isRegistering ? "new-password" : "current-password"}
            disabled={submitting}
          />
        </div>

        {error && (
          <div className="cs-auth-error" role="alert">
            <span className="cs-auth-message-icon">!</span>
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="cs-auth-success" role="status">
            <span className="cs-auth-message-icon">✓</span>
            <span>{success}</span>
          </div>
        )}

        <button className="cs-auth-submit" type="submit" disabled={submitting}>
          <span>
            {submitting
              ? isRegistering
                ? "Creating account..."
                : "Signing in..."
              : isRegistering
                ? "Create Account"
                : "Sign in"}
          </span>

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

        <div className="cs-auth-switch">
          <span>
            {isRegistering
              ? "Already have an account?"
              : "Don't have an account?"}
          </span>

          <button type="button" onClick={switchMode} disabled={submitting}>
            {isRegistering ? "Sign in" : "Create an Account"}
          </button>
        </div>

        <p className="cs-auth-footer">CREATOR WORKSPACE · Copyright © 2026</p>
      </form>
    </main>
  );
};

export default Login;
