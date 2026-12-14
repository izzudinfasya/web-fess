import { useEffect, useState } from "react";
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
} from "react-icons/fi";

import { supabase } from "../lib/supabase";
import "./DashboardLayout.css";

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
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [menuPath, setMenuPath] = useState(location.pathname);

  // Mobile menu hanya terbuka pada route tempat menu dibuka.
  const mobileMenuOpen = isMobileMenuOpen && menuPath === location.pathname;

  const isContentSchedule = location.pathname.includes("/content-schedule");
  const isProfile = location.pathname.includes("/profile");
  const isBrandCollaboration = location.pathname.startsWith(
    "/dashboard/brand-collaboration",
  );

  const pageTitle = isContentSchedule
    ? "Content Schedule"
    : isProfile
      ? "Profile"
      : isBrandCollaboration
        ? "Brand Collaboration"
        : "Overview";

  // =========================================
  // FETCH CREATOR PROFILE
  // =========================================

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) return;

        const { data, error } = await supabase
          .from("creator_profile")
          .select("display_name")
          .eq("user_id", user.id)
          .maybeSingle();

        if (error) throw error;

        if (data?.display_name) {
          setDisplayName(data.display_name);
        }
      } catch (error) {
        console.error("Failed to fetch creator profile:", error);
      }
    };

    fetchProfile();
  }, []);

  // =========================================
  // MOBILE MENU
  // =========================================

  const toggleMobileMenu = () => {
    if (menuPath !== location.pathname) {
      setMenuPath(location.pathname);
      setIsMobileMenuOpen(true);
      return;
    }

    setIsMobileMenuOpen((prev) => !prev);
  };

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
  };

  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.classList.add("mobile-menu-open");
    } else {
      document.body.classList.remove("mobile-menu-open");
    }

    return () => {
      document.body.classList.remove("mobile-menu-open");
    };
  }, [mobileMenuOpen]);

  // =========================================
  // LOGOUT
  // =========================================

  const handleLogout = async () => {
    try {
      const { error } = await supabase.auth.signOut();

      if (error) throw error;

      closeMobileMenu();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Failed to sign out:", error);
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

  const renderMobileNavigation = () =>
    mainNavigation.map((item) => {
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
          </nav>
        </div>

        {/* COMING SOON */}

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

        {/* SIDEBAR BOTTOM */}

        <div className="dashboard-sidebar-bottom">
          <div className="dashboard-sidebar-note">
            <span>YOUR CREATOR WORKSPACE</span>
            <p>Plan, manage, and grow your content in one place.</p>
          </div>

          <button
            type="button"
            className="dashboard-logout"
            onClick={handleLogout}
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
            {/* MOBILE MENU BUTTON */}

            <button
              type="button"
              className="dashboard-mobile-menu-toggle"
              onClick={toggleMobileMenu}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              aria-controls="dashboard-mobile-menu"
            >
              {mobileMenuOpen ? <FiX /> : <FiMenu />}
            </button>

            {/* BREADCRUMB */}

            <div className="dashboard-breadcrumb">
              <span>WORKSPACE</span>
              <span className="dashboard-breadcrumb__separator">/</span>
              <strong>{pageTitle}</strong>
            </div>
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

        {/* MOBILE LEFT SIDEBAR */}

        {mobileMenuOpen && (
          <>
            <button
              type="button"
              className="dashboard-mobile-menu-backdrop"
              aria-label="Close menu"
              onClick={closeMobileMenu}
            />

            <aside className="dashboard-mobile-menu" id="dashboard-mobile-menu">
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
                  {renderMobileNavigation()}
                </nav>

                <div className="dashboard-mobile-menu__divider" />

                <span className="dashboard-mobile-menu__label">MORE TOOLS</span>

                <nav className="dashboard-mobile-menu__nav">
                  {comingSoonNavigation.map((item) => {
                    const Icon = item.icon;

                    return (
                      <div
                        className="dashboard-mobile-menu__link is-disabled"
                        key={item.label}
                      >
                        <Icon />
                        <span>{item.label}</span>
                        <small>SOON</small>
                      </div>
                    );
                  })}
                </nav>
              </div>

              <div className="dashboard-mobile-menu__footer">
                <button
                  type="button"
                  className="dashboard-mobile-menu__logout"
                  onClick={handleLogout}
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
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default DashboardLayout;
