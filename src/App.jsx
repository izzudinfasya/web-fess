import { useCallback, useEffect, useState } from "react";
import {
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
} from "react-router-dom";

import PersonalHub from "./pages/PersonalHub";
import ExReview from "./pages/ExReview";
import ExReviewDetail from "./pages/ExReviewDetail";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import ContentSchedule from "./pages/ContentSchedule";
import Profile from "./pages/Profile";
import BrandCollaboration from "./pages/BrandCollaboration";
import AdminExReview from "./pages/AdminExReview";
import AdminExReviewTestimonials from "./pages/AdminExReviewTestimonials";

import ProtectedRoute from "./components/ProtectedRoute";
import DashboardLayout from "./components/DashboardLayout";
import ThemeToggle from "./components/ThemeToggle";
import PageTransition from "./components/PageTransition";

import "./components/Toast.css";
import "izitoast/dist/css/iziToast.min.css";
import "./App.css";

const App = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem("theme");

    if (savedTheme === "light" || savedTheme === "dark") {
      return savedTheme;
    }

    const hour = new Date().getHours();
    return hour >= 6 && hour < 18 ? "light" : "dark";
  });

  const [showTransition, setShowTransition] = useState(false);
  const [transitionLeaving, setTransitionLeaving] = useState(false);
  const [transitionStarted, setTransitionStarted] = useState(false);
  const [dashboardReady, setDashboardReady] = useState(false);
  const [destination, setDestination] = useState("/dashboard");

  // RESET SCROLL WHEN ROUTE CHANGES
  useEffect(() => {
    if (location.pathname === "/") {
      window.history.scrollRestoration = "manual";
      window.scrollTo(0, 0);
    }

    return () => {
      window.history.scrollRestoration = "auto";
    };
  }, [location.pathname]);

  // THEME
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      localStorage.setItem("theme", next);
      return next;
    });
  };

  // LOGIN SUCCESS
  const handleLoginSuccess = useCallback((nextDestination) => {
    const safeDestination = nextDestination?.startsWith("/dashboard")
      ? nextDestination
      : "/dashboard";

    setDestination(safeDestination);
    setTransitionLeaving(false);
    setTransitionStarted(false);
    setDashboardReady(false);
    setShowTransition(true);
  }, []);

  // INTRO COMPLETE
  const handleIntroComplete = useCallback(() => {
    setTransitionStarted(true);
    navigate(destination, { replace: true });

    if (dashboardReady) {
      setTransitionLeaving(true);
    }
  }, [navigate, destination, dashboardReady]);

  // DASHBOARD READY
  const handleDashboardReady = useCallback(() => {
    setDashboardReady(true);

    if (transitionStarted) {
      setTransitionLeaving(true);
    }
  }, [transitionStarted]);

  // TRANSITION COMPLETE
  const handleTransitionComplete = useCallback(() => {
    setShowTransition(false);
    setTransitionLeaving(false);
    setTransitionStarted(false);
    setDashboardReady(false);
  }, []);

  return (
    <>
      <Routes>
        {/* PERSONAL HUB */}
        <Route
          path="/"
          element={
            <>
              <ThemeToggle theme={theme} onToggle={toggleTheme} />
              <PersonalHub />
            </>
          }
        />

        {/* LOGIN */}
        <Route
          path="/login"
          element={
            <>
              <ThemeToggle theme={theme} onToggle={toggleTheme} />
              <Login onLoginSuccess={handleLoginSuccess} />
            </>
          }
        />

        {/* PUBLIC EX-REVIEW */}
        <Route
          path="/ex-review"
          element={
            <>
              <ThemeToggle theme={theme} onToggle={toggleTheme} />
              <ExReview theme={theme} />
            </>
          }
        />

        {/* PUBLIC EX-REVIEW DETAIL */}
        <Route
          path="/ex-review/:slug"
          element={<ExReviewDetail theme={theme} onToggleTheme={toggleTheme} />}
        />

        {/* PROTECTED DASHBOARD */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute onReady={handleDashboardReady}>
              <>
                <ThemeToggle theme={theme} onToggle={toggleTheme} />
                <DashboardLayout theme={theme} />
              </>
            </ProtectedRoute>
          }
        >
          {/* OVERVIEW */}
          <Route index element={<Dashboard theme={theme} />} />

          {/* CONTENT SCHEDULE */}
          <Route
            path="content-schedule"
            element={<ContentSchedule theme={theme} />}
          />

          {/* PROFILE */}
          <Route path="profile" element={<Profile theme={theme} />} />

          {/* BRAND COLLABORATION */}
          <Route
            path="brand-collaboration"
            element={<BrandCollaboration theme={theme} />}
          />

          {/* EX-REVIEW ADMIN */}
          <Route path="ex-review" element={<AdminExReview theme={theme} />} />
          <Route
            path="ex-review/testimonials"
            element={<AdminExReviewTestimonials theme={theme} />}
          />
        </Route>

        {/* FALLBACK */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* LOGIN TRANSITION */}
      {showTransition && (
        <PageTransition
          theme={theme}
          isLeaving={transitionLeaving}
          onIntroComplete={handleIntroComplete}
          onComplete={handleTransitionComplete}
        />
      )}
    </>
  );
};

export default App;
