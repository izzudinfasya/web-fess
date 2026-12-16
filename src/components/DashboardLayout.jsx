import { Suspense, useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import logo from "../assets/logo.png";
import logoBlack from "../assets/logo-black.png";

import {
  FiGrid,
  FiCalendar,
  FiUser,
  FiSun,
  FiBriefcase,
  FiBarChart2,
  FiDollarSign,
  FiLogOut,
  FiChevronLeft,
  FiChevronRight,
  FiMenu,
  FiX,
  FiPackage,
  FiMessageSquare,
  FiChevronDown,
} from "react-icons/fi";

import { supabase } from "../lib/supabase";
import "./DashboardLayout.css";

// OWNER ACCOUNT
const OWNER_USER_ID = "54b75b99-1e62-49b6-b540-bf92b46892a9";

const mainNavigation = [
  {
    label: "Overview",
    path: "/dashboard",
    icon: FiGrid,
    end: true,
  },
  {
    label: "Brand Collaboration",
    path: "/dashboard/brand-collaboration",
    icon: FiBriefcase,
  },
  {
    label: "Content Schedule",
    path: "/dashboard/content-schedule",
    icon: FiCalendar,
  },
];

const exReviewNavigation = [
  {
    label: "Products",
    path: "/dashboard/ex-review",
    icon: FiPackage,
    end: true,
  },
  {
    label: "Testimonials",
    path: "/dashboard/ex-review/testimonials",
    icon: FiMessageSquare,
  },
];

const accountNavigation = [
  {
    label: "Profile",
    path: "/dashboard/profile",
    icon: FiUser,
  },
];

const comingSoonNavigation = [
  { label: "Ideas & Scripts", icon: FiSun },
  { label: "Analytics", icon: FiBarChart2 },
  { label: "Finance", icon: FiDollarSign },
];

const DashboardLayout = ({ theme }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const [displayName, setDisplayName] = useState("Fess");
  const [isOwner, setIsOwner] = useState(false);

  const [isCollapsed, setIsCollapsed] = useState(false);

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileMenuClosing, setIsMobileMenuClosing] = useState(false);
  const closeTimerRef = useRef(null);

  const [isExReviewOpen, setIsExReviewOpen] = useState(
    location.pathname.startsWith("/dashboard/ex-review"),
  );

  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const isExReviewActive = location.pathname.startsWith("/dashboard/ex-review");

  // =========================================
  // PAGE NAVIGATION
  // =========================================

  const allNavigation = [
    ...mainNavigation,
    ...(isOwner ? accountNavigation : []),
  ];

  const activeNavigation = allNavigation.find((item) =>
    item.end
      ? location.pathname === item.path
      : location.pathname.startsWith(item.path),
  );

  const pageTitle = isExReviewActive
    ? location.pathname.includes("/testimonials")
      ? "Ex-Review Testimonials"
      : "Ex-Review Products"
    : activeNavigation?.label || "Overview";

  const pageSection =
    isOwner &&
    accountNavigation.some((item) => item.path === activeNavigation?.path)
      ? "ACCOUNT"
      : "WORKSPACE";

  // =========================================
  // FETCH USER & CREATOR PROFILE
  // =========================================

  useEffect(() => {
    let mounted = true;

    const fetchProfile = async () => {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!user || !mounted) return;

        const ownerAccount = user.id === OWNER_USER_ID;

        setIsOwner(ownerAccount);

        if (!ownerAccount) {
          setDisplayName(
            user.user_metadata?.display_name ||
              user.user_metadata?.full_name ||
              "Creator",
          );
          return;
        }

        const { data, error } = await supabase
          .from("creator_profile")
          .select("display_name")
          .eq("user_id", user.id)
          .maybeSingle();

        if (error) throw error;

        if (mounted && data?.display_name) {
          setDisplayName(data.display_name);
        }
      } catch (error) {
        console.error("Failed to fetch creator profile:", error);
      }
    };

    fetchProfile();

    return () => {
      mounted = false;
    };
  }, []);

  // =========================================
  // BODY SCROLL LOCK
  // =========================================

  useEffect(() => {
    document.body.classList.toggle("mobile-menu-open", isMobileMenuOpen);

    return () => {
      document.body.classList.remove("mobile-menu-open");
    };
  }, [isMobileMenuOpen]);

  // =========================================
  // MOBILE MENU TIMER CLEANUP
  // =========================================

  useEffect(() => {
    return () => clearTimeout(closeTimerRef.current);
  }, []);

  // =========================================
  // MOBILE MENU
  // =========================================

  const openMobileMenu = () => {
    clearTimeout(closeTimerRef.current);
    setIsMobileMenuClosing(false);
    setIsMobileMenuOpen(true);
  };

  const closeMobileMenu = () => {
    if (!isMobileMenuOpen || isMobileMenuClosing) return;

    setIsMobileMenuClosing(true);

    closeTimerRef.current = setTimeout(() => {
      setIsMobileMenuOpen(false);
      setIsMobileMenuClosing(false);
    }, 250);
  };

  const toggleMobileMenu = () => {
    if (isMobileMenuOpen && !isMobileMenuClosing) {
      closeMobileMenu();
    } else {
      openMobileMenu();
    }
  };

  // =========================================
  // LOGOUT CONFIRMATION
  // =========================================

  const openLogoutModal = () => {
    setIsLogoutModalOpen(true);
  };

  const closeLogoutModal = () => {
    if (isLoggingOut) return;

    setIsLogoutModalOpen(false);
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;

    setIsLoggingOut(true);

    try {
      const { error } = await supabase.auth.signOut();

      if (error) throw error;

      setIsLogoutModalOpen(false);
      closeMobileMenu();

      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Failed to sign out:", error);
      setIsLoggingOut(false);
    }
  };

  // =========================================
  // DESKTOP NAVIGATION
  // =========================================

  const renderNavigation = (items) =>
    items.map((item) => {
      const Icon = item.icon;

      return (
        <NavLink
          key={item.path}
          to={item.path}
          end={item.end}
          title={isCollapsed ? item.label : undefined}
          className={({ isActive }) =>
            `dashboard-nav-item ${isActive ? "is-active" : ""}`
          }
        >
          <Icon />
          <span>{item.label}</span>
        </NavLink>
      );
    });

  // =========================================
  // MOBILE NAVIGATION
  // =========================================

  const renderMobileNavigation = (items) =>
    items.map((item) => {
      const Icon = item.icon;

      return (
        <NavLink
          key={item.path}
          to={item.path}
          end={item.end}
          onClick={closeMobileMenu}
          className={({ isActive }) =>
            `dashboard-mobile-menu__link ${isActive ? "is-active" : ""}`
          }
        >
          <Icon />
          <span>{item.label}</span>
        </NavLink>
      );
    });

  // =========================================
  // RENDER
  // =========================================

  return (
    <div
      className={`dashboard-shell ${theme || "dark"} ${
        isCollapsed ? "is-collapsed" : ""
      }`}
    >
      {/* DESKTOP SIDEBAR */}

      <aside className="dashboard-sidebar">
        <div className="dashboard-brand">
          <div className="dashboard-brand__logo">
            <img src={theme === "light" ? logoBlack : logo} alt="Fess Studio" />
          </div>

          <div className="dashboard-brand__text">
            <strong>FESS STUDIO</strong>
            <span>CREATOR WORKSPACE</span>
          </div>

          <button
            type="button"
            className="dashboard-sidebar-toggle"
            onClick={() => setIsCollapsed((prev) => !prev)}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? <FiChevronRight /> : <FiChevronLeft />}
          </button>
        </div>

        {/* MAIN NAVIGATION */}

        <div className="dashboard-nav-section">
          <span className="dashboard-nav-label">WORKSPACE</span>

          <nav className="dashboard-nav">
            {renderNavigation(mainNavigation)}

            {/* EX-REVIEW MENU - OWNER ONLY */}

            {isOwner && (
              <div
                className={`dashboard-nav-group ${
                  isExReviewActive ? "is-active" : ""
                }`}
              >
                <button
                  type="button"
                  className={`dashboard-nav-item dashboard-nav-parent ${
                    isExReviewActive ? "is-active" : ""
                  }`}
                  onClick={() => {
                    if (isCollapsed) {
                      setIsCollapsed(false);
                      setIsExReviewOpen(true);
                    } else {
                      setIsExReviewOpen((prev) => !prev);
                    }
                  }}
                  title={isCollapsed ? "Ex-Review" : undefined}
                  aria-expanded={isExReviewOpen}
                >
                  <FiPackage />
                  <span>Ex-Review</span>
                  <FiChevronDown
                    className={`dashboard-nav-chevron ${
                      isExReviewOpen ? "is-open" : ""
                    }`}
                  />
                </button>

                {isExReviewOpen && !isCollapsed && (
                  <div className="dashboard-nav-submenu">
                    {renderNavigation(exReviewNavigation)}
                  </div>
                )}
              </div>
            )}
          </nav>
        </div>

        {/* ACCOUNT NAVIGATION - OWNER ONLY */}

        {isOwner && (
          <div className="dashboard-nav-section">
            <span className="dashboard-nav-label">ACCOUNT</span>

            <nav className="dashboard-nav">
              {renderNavigation(accountNavigation)}
            </nav>
          </div>
        )}

        {/* COMING SOON - OWNER ONLY */}

        {isOwner && (
          <div className="dashboard-nav-section dashboard-coming-soon">
            <span className="dashboard-nav-label">MORE TOOLS</span>

            <nav className="dashboard-nav">
              {comingSoonNavigation.map((item) => {
                const Icon = item.icon;

                return (
                  <div
                    className="dashboard-nav-item is-disabled"
                    key={item.label}
                    title={item.label}
                    aria-disabled="true"
                  >
                    <Icon />
                    <span>{item.label}</span>
                    <small>SOON</small>
                  </div>
                );
              })}
            </nav>
          </div>
        )}

        {/* SIDEBAR BOTTOM */}

        <div className="dashboard-sidebar-bottom">
          {isOwner && (
            <div className="dashboard-sidebar-note">
              <span>YOUR CREATOR WORKSPACE</span>
              <p>Plan, manage, and grow your content in one place.</p>
            </div>
          )}

          <button
            type="button"
            className="dashboard-logout"
            onClick={openLogoutModal}
            title={isCollapsed ? "Sign out" : undefined}
          >
            <FiLogOut />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}

      <main className="dashboard-main">
        {/* TOPBAR */}

        <header className="dashboard-topbar">
          <div className="dashboard-topbar-left">
            <button
              type="button"
              className="dashboard-mobile-menu-toggle"
              onClick={toggleMobileMenu}
              aria-label={
                isMobileMenuOpen && !isMobileMenuClosing
                  ? "Close menu"
                  : "Open menu"
              }
              aria-expanded={isMobileMenuOpen && !isMobileMenuClosing}
              aria-controls="dashboard-mobile-menu"
            >
              {isMobileMenuOpen && !isMobileMenuClosing ? <FiX /> : <FiMenu />}
            </button>
          </div>

          {/* USER PROFILE */}

          <div className="dashboard-topbar-actions">
            <div className="dashboard-topbar-profile">
              <span>Hi, {displayName}</span>

              <div className="dashboard-topbar-profile__icon">
                <FiUser />
              </div>
            </div>
          </div>
        </header>

        {/* MOBILE MENU */}

        {isMobileMenuOpen && (
          <>
            <button
              type="button"
              className={`dashboard-mobile-menu-backdrop ${
                isMobileMenuClosing ? "is-closing" : ""
              }`}
              aria-label="Close menu"
              onClick={closeMobileMenu}
            />

            <aside
              className={`dashboard-mobile-menu ${
                isMobileMenuClosing ? "is-closing" : ""
              }`}
              id="dashboard-mobile-menu"
            >
              <div className="dashboard-mobile-menu__header">
                <div>
                  <strong>FESS STUDIO</strong>
                  <span>CREATOR WORKSPACE</span>
                </div>

                <button
                  type="button"
                  onClick={closeMobileMenu}
                  aria-label="Close menu"
                >
                  <FiX />
                </button>
              </div>

              <div className="dashboard-mobile-menu__content">
                <span className="dashboard-mobile-menu__label">WORKSPACE</span>

                <nav className="dashboard-mobile-menu__nav">
                  {renderMobileNavigation(mainNavigation)}

                  {/* MOBILE EX-REVIEW - OWNER ONLY */}

                  {isOwner && (
                    <div className="dashboard-mobile-menu__group">
                      <button
                        type="button"
                        className={`dashboard-mobile-menu__link ${
                          isExReviewActive ? "is-active" : ""
                        }`}
                        onClick={() => setIsExReviewOpen((prev) => !prev)}
                      >
                        <FiPackage />
                        <span>Ex-Review</span>
                        <FiChevronDown
                          className={`dashboard-nav-chevron ${
                            isExReviewOpen ? "is-open" : ""
                          }`}
                        />
                      </button>

                      {isExReviewOpen && (
                        <div className="dashboard-mobile-menu__submenu">
                          {renderMobileNavigation(exReviewNavigation)}
                        </div>
                      )}
                    </div>
                  )}
                </nav>

                {isOwner && (
                  <>
                    <div className="dashboard-mobile-menu__divider" />

                    <span className="dashboard-mobile-menu__label">
                      ACCOUNT
                    </span>

                    <nav className="dashboard-mobile-menu__nav">
                      {renderMobileNavigation(accountNavigation)}
                    </nav>
                  </>
                )}
              </div>

              <div className="dashboard-mobile-menu__footer">
                <button
                  type="button"
                  className="dashboard-mobile-menu__logout"
                  onClick={openLogoutModal}
                >
                  <FiLogOut />
                  <span>Sign out</span>
                </button>
              </div>
            </aside>
          </>
        )}

        {/* PAGE CONTENT */}

        <div className="dashboard-page">
          <Suspense fallback={<div className="dashboard-page-loading" />}>
            <Outlet context={{ pageTitle, pageSection }} />
          </Suspense>
        </div>
      </main>

      {/* LOGOUT CONFIRMATION MODAL */}

      {isLogoutModalOpen && (
        <div className="dashboard-modal-overlay" onClick={closeLogoutModal}>
          <div
            className="dashboard-logout-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-modal-title"
            aria-describedby="logout-modal-description"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dashboard-logout-modal__icon">
              <FiLogOut />
            </div>

            <div className="dashboard-logout-modal__content">
              <h3 id="logout-modal-title">Sign out?</h3>

              <p id="logout-modal-description">
                Are you sure you want to sign out of your account? You will need
                to log in again to access your workspace.
              </p>
            </div>

            <div className="dashboard-logout-modal__actions">
              <button
                type="button"
                className="dashboard-logout-modal__cancel"
                onClick={closeLogoutModal}
                disabled={isLoggingOut}
              >
                Cancel
              </button>

              <button
                type="button"
                className="dashboard-logout-modal__confirm"
                onClick={handleLogout}
                disabled={isLoggingOut}
              >
                {isLoggingOut ? "Signing out..." : "Sign out"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardLayout;
