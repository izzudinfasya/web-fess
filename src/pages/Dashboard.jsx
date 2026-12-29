import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import {
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiArrowUpRight,
  FiPlus,
  FiBriefcase,
  FiVideo,
} from "react-icons/fi";

import { supabase } from "../lib/supabase";
import "./Dashboard.css";

const getDateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const formatScheduleDate = (dateString) => {
  const date = new Date(`${dateString}T00:00:00`);

  return date.toLocaleDateString("en-US", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
};

const getDaysUntilDeadline = (dateString) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const deadline = new Date(`${dateString}T00:00:00`);

  return Math.round((deadline - today) / 86400000);
};

const getDeadlineLabel = (days) => {
  if (days < 0) {
    return { label: "OVERDUE", type: "overdue" };
  }

  if (days === 0) {
    return { label: "DUE TODAY", type: "today" };
  }

  if (days === 1) {
    return { label: "H-1", type: "urgent" };
  }

  if (days === 3) {
    return { label: "H-3", type: "urgent" };
  }

  return {
    label: `IN ${days} DAYS`,
    type: "upcoming",
  };
};

const formatDeadlineDate = (dateString) => {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const Dashboard = ({ theme }) => {
  const themeClass = theme || "dark";
  const { pageTitle, pageSection } = useOutletContext();

  const [stats, setStats] = useState({
    total: 0,
    uploaded: 0,
    upcoming: 0,
    activeCollabs: 0,
    completedVideos: 0,
    totalVideos: 0,
  });

  const [upcomingPosts, setUpcomingPosts] = useState([]);
  const [upcomingCollaborations, setUpcomingCollaborations] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const today = new Date();

  const monthLabel = today.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  // GROUP UPCOMING POSTS BY DATE
  const groupedUpcomingPosts = upcomingPosts.reduce((groups, post) => {
    const date = post.scheduled_date;

    if (!groups[date]) {
      groups[date] = [];
    }

    groups[date].push(post);

    return groups;
  }, {});

  useEffect(() => {
    let mounted = true;

    const fetchDashboard = async () => {
      setLoading(true);
      setError("");

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!user) {
          throw new Error("Please sign in again.");
        }

        const currentDate = new Date();

        const monthStart = new Date(
          currentDate.getFullYear(),
          currentDate.getMonth(),
          1,
        );

        const nextMonthStart = new Date(
          currentDate.getFullYear(),
          currentDate.getMonth() + 1,
          1,
        );

        const todayKey = getDateKey(currentDate);

        // CONTENT SUMMARY THIS MONTH
        const { data: monthPosts, error: monthError } = await supabase
          .from("content_posts")
          .select("id, status")
          .eq("user_id", user.id)
          .gte("scheduled_date", getDateKey(monthStart))
          .lt("scheduled_date", getDateKey(nextMonthStart));

        if (monthError) throw monthError;

        const posts = monthPosts || [];

        const uploaded = posts.filter(
          (item) => item.status === "posted",
        ).length;

        // UPCOMING CONTENT
        const { data: upcoming, error: upcomingError } = await supabase
          .from("content_posts")
          .select("id, title, scheduled_date, upload_time, platform, status")
          .eq("user_id", user.id)
          .eq("status", "planned")
          .gte("scheduled_date", todayKey)
          .order("scheduled_date", { ascending: true })
          .order("upload_time", { ascending: true })
          .limit(7);

        if (upcomingError) throw upcomingError;

        // ACTIVE COLLABORATIONS + DELIVERABLES
        const { data: collaborations, error: collaborationError } =
          await supabase
            .from("collaborations")
            .select(
              `
              id,
              product_name,
              deadline,
              status,
              sow_count,
              collaboration_deliverables (
                id,
                status
              )
            `,
            )
            .eq("user_id", user.id)
            .neq("status", "completed");

        if (collaborationError) throw collaborationError;

        const activeCollaborations = collaborations || [];

        // COLLABORATION STATISTICS
        const totalVideos = activeCollaborations.reduce(
          (sum, item) => sum + (item.sow_count || 0),
          0,
        );

        const completedVideoCount = activeCollaborations.reduce((sum, item) => {
          const completed = (item.collaboration_deliverables || []).filter(
            (video) => video.status === "published",
          ).length;

          return sum + completed;
        }, 0);

        // Cap completed count to total SOW in case bonus deliverables exist.
        const completedVideos = Math.min(completedVideoCount, totalVideos);

        // UPCOMING COLLABORATION DEADLINES
        const deadlineItems = activeCollaborations
          .filter((item) => item.deadline)
          .sort((a, b) => a.deadline.localeCompare(b.deadline))
          .slice(0, 7);

        if (!mounted) return;

        setStats({
          total: posts.length,
          uploaded,
          upcoming: posts.length - uploaded,
          activeCollabs: activeCollaborations.length,
          completedVideos,
          totalVideos,
        });

        setUpcomingPosts(upcoming || []);
        setUpcomingCollaborations(deadlineItems);
      } catch (err) {
        console.error("Failed to load dashboard:", err);

        if (mounted) {
          setError(err.message || "Failed to load dashboard.");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    fetchDashboard();

    return () => {
      mounted = false;
    };
  }, []);

  // LOADING SCREEN
  if (loading) {
    return (
      <main className={`dashboard-loading theme-${themeClass}`}>
        <span className="dashboard-spinner" />
        <span>LOADING DASHBOARD</span>
      </main>
    );
  }

  return (
    <div
      className={`dashboard-overview dashboard-overview--loaded theme-${themeClass}`}
    >
      {/* PAGE HEADING */}
      <section className="dashboard-welcome dashboard-animate dashboard-animate--1">
        <div>
          <div className="dashboard-breadcrumb">
            <span>{pageSection}</span>
            <span className="dashboard-breadcrumb__separator">/</span>
            <strong>{pageTitle.toUpperCase()}</strong>
          </div>

          <h1>
            Good to see you<span>.</span>
          </h1>

          <p>Here's what's happening with your content.</p>
        </div>

        <Link
          to="/dashboard/content-schedule"
          className="dashboard-primary-button"
        >
          <FiPlus />
          <span>Plan content</span>
        </Link>
      </section>

      {/* STATS */}
      <section className="dashboard-stats dashboard-animate dashboard-animate--2">
        <article className="dashboard-stat-card">
          <div className="dashboard-stat-card__top">
            <span>TOTAL CONTENT</span>
            <FiCalendar />
          </div>

          <strong>{String(stats.total).padStart(2, "0")}</strong>

          <span className="dashboard-stat-card__description">
            Scheduled in {monthLabel}
          </span>
        </article>

        <article className="dashboard-stat-card">
          <div className="dashboard-stat-card__top">
            <span>PUBLISHED</span>
            <FiCheckCircle />
          </div>

          <strong>{String(stats.uploaded).padStart(2, "0")}</strong>

          <span className="dashboard-stat-card__description">
            Successfully published
          </span>
        </article>

        <article className="dashboard-stat-card">
          <div className="dashboard-stat-card__top">
            <span>ACTIVE COLLABS</span>
            <FiBriefcase />
          </div>

          <strong>{String(stats.activeCollabs).padStart(2, "0")}</strong>

          <span className="dashboard-stat-card__description">
            Paid + barter collaborations
          </span>
        </article>

        <article className="dashboard-stat-card">
          <div className="dashboard-stat-card__top">
            <span>VIDEO DELIVERABLES</span>
            <FiVideo />
          </div>

          <strong>
            {String(stats.completedVideos).padStart(2, "0")}
            <span className="dashboard-stat-total">
              /{String(stats.totalVideos).padStart(2, "0")}
            </span>
          </strong>

          <span className="dashboard-stat-card__description">
            Published video deliverables
          </span>
        </article>
      </section>

      {/* UPCOMING COLLABORATION DEADLINES */}
      <section className="dashboard-deadlines dashboard-animate dashboard-animate--3">
        <div className="dashboard-section-heading">
          <div>
            <span className="dashboard-eyebrow">BRAND COLLABORATION</span>
            <h2>Upcoming deadlines</h2>
          </div>

          <Link
            to="/dashboard/brand-collaboration"
            className="dashboard-text-link"
          >
            View collaborations <FiArrowUpRight />
          </Link>
        </div>

        {upcomingCollaborations.length === 0 ? (
          <div className="dashboard-deadlines-empty">
            <FiCheckCircle />

            <strong>All caught up</strong>

            <p>No pending collaboration deadlines.</p>
          </div>
        ) : (
          <div className="dashboard-deadlines-list">
            {upcomingCollaborations.map((item) => {
              const days = getDaysUntilDeadline(item.deadline);
              const deadlineStatus = getDeadlineLabel(days);

              const completed = (item.collaboration_deliverables || []).filter(
                (video) => video.status === "published",
              ).length;

              const total = item.sow_count || 0;

              const progress =
                total > 0 ? Math.min((completed / total) * 100, 100) : 0;

              return (
                <Link
                  to="/dashboard/brand-collaboration"
                  className="dashboard-deadline-item"
                  key={item.id}
                >
                  <div className="dashboard-deadline-item__main">
                    <div className="dashboard-deadline-item__info">
                      <strong>{item.product_name}</strong>

                      <span>
                        <FiCalendar />
                        {formatDeadlineDate(item.deadline)}
                      </span>
                    </div>

                    <span
                      className={`dashboard-deadline-badge dashboard-deadline-badge--${deadlineStatus.type}`}
                    >
                      {deadlineStatus.label}
                    </span>
                  </div>

                  <div className="dashboard-deadline-item__progress">
                    <div className="dashboard-deadline-progress">
                      <span style={{ width: `${progress}%` }} />
                    </div>

                    <span>
                      {completed}/{total} VIDEOS
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* UPCOMING CONTENT */}
      <section className="dashboard-content-section dashboard-animate dashboard-animate--4">
        <div className="dashboard-section-heading">
          <div>
            <span className="dashboard-eyebrow">YOUR CONTENT PIPELINE</span>
            <h2>Upcoming content</h2>
          </div>

          <Link
            to="/dashboard/content-schedule"
            className="dashboard-text-link"
          >
            View schedule <FiArrowUpRight />
          </Link>
        </div>

        {error && (
          <div className="dashboard-error" role="alert">
            {error}
          </div>
        )}

        {upcomingPosts.length === 0 ? (
          <div className="dashboard-empty-state">
            <FiCalendar />

            <strong>No upcoming content</strong>

            <p>
              Your content pipeline is clear. Start planning your next upload.
            </p>

            <Link to="/dashboard/content-schedule">
              Open Content Schedule <FiArrowUpRight />
            </Link>
          </div>
        ) : (
          <div className="dashboard-upcoming-groups">
            {Object.entries(groupedUpcomingPosts).map(([date, posts]) => (
              <article className="dashboard-day-group" key={date}>
                <div className="dashboard-day-group__header">
                  <div className="dashboard-day-group__date">
                    <span>{formatScheduleDate(date)}</span>

                    <strong>
                      {posts.length}{" "}
                      {posts.length === 1 ? "CONTENT" : "CONTENTS"}
                    </strong>
                  </div>

                  <span className="dashboard-day-group__indicator">
                    {String(posts.length).padStart(2, "0")}
                  </span>
                </div>

                <div className="dashboard-day-group__posts">
                  {posts.map((item, index) => (
                    <div className="dashboard-day-post" key={item.id}>
                      <div className="dashboard-day-post__number">
                        {String(index + 1).padStart(2, "0")}
                      </div>

                      <div className="dashboard-day-post__info">
                        <strong>{item.title}</strong>
                        <span>{item.platform}</span>
                      </div>

                      <div className="dashboard-day-post__time">
                        <FiClock />

                        <span>
                          {item.upload_time
                            ? item.upload_time.slice(0, 5)
                            : "--:--"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="dashboard-day-group__footer">
                  <span>CONTENT SCHEDULE</span>
                  <span>PLANNED</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* QUICK ACCESS */}
      <section className="dashboard-quick-access dashboard-animate dashboard-animate--5">
        <div>
          <span className="dashboard-eyebrow">QUICK ACCESS</span>

          <h2>Manage your brand deals</h2>

          <p>
            Keep track of your brand collaborations, deliverables, and
            deadlines.
          </p>
        </div>

        <Link
          to="/dashboard/brand-collaboration"
          className="dashboard-quick-link"
        >
          <div>
            <FiBriefcase />
            <strong>Brand Collaboration</strong>
            <span>Manage your brand partnerships</span>
          </div>

          <FiArrowUpRight />
        </Link>
      </section>
    </div>
  );
};

export default Dashboard;
