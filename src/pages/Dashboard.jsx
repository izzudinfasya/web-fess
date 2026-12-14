import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiArrowUpRight,
  FiPlus,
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

const Dashboard = () => {
  const [stats, setStats] = useState({
    total: 0,
    uploaded: 0,
    upcoming: 0,
  });

  const [upcomingPosts, setUpcomingPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const today = new Date();

  const monthLabel = today.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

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

        const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

        const nextMonthStart = new Date(
          today.getFullYear(),
          today.getMonth() + 1,
          1,
        );

        const todayKey = getDateKey(today);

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
          .limit(5);

        if (upcomingError) throw upcomingError;

        if (!mounted) return;

        setStats({
          total: posts.length,
          uploaded,
          upcoming: posts.length - uploaded,
        });

        setUpcomingPosts(upcoming || []);
      } catch (error) {
        console.error("Failed to load dashboard:", error);

        if (mounted) {
          setError(error.message || "Failed to load dashboard.");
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

  return (
    <div className="dashboard-overview">
      {/* PAGE HEADING */}

      <section className="dashboard-welcome">
        <div>
          <span className="dashboard-eyebrow">PERSONAL WORKSPACE</span>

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

      <section className="dashboard-stats">
        <article className="dashboard-stat-card">
          <div className="dashboard-stat-card__top">
            <span>TOTAL CONTENT</span>
            <FiCalendar />
          </div>

          <strong>
            {loading ? "--" : String(stats.total).padStart(2, "0")}
          </strong>

          <span className="dashboard-stat-card__description">
            Scheduled in {monthLabel}
          </span>
        </article>

        <article className="dashboard-stat-card">
          <div className="dashboard-stat-card__top">
            <span>UPLOADED</span>
            <FiCheckCircle />
          </div>

          <strong>
            {loading ? "--" : String(stats.uploaded).padStart(2, "0")}
          </strong>

          <span className="dashboard-stat-card__description">
            Successfully published
          </span>
        </article>

        <article className="dashboard-stat-card">
          <div className="dashboard-stat-card__top">
            <span>UPCOMING</span>
            <FiClock />
          </div>

          <strong>
            {loading ? "--" : String(stats.upcoming).padStart(2, "0")}
          </strong>

          <span className="dashboard-stat-card__description">
            Still planned this month
          </span>
        </article>
      </section>

      {/* UPCOMING CONTENT */}

      <section className="dashboard-content-section">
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

        {loading ? (
          <div className="dashboard-empty-state">Loading your content...</div>
        ) : upcomingPosts.length === 0 ? (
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
          <div className="dashboard-upcoming-list">
            {upcomingPosts.map((item) => (
              <article className="dashboard-upcoming-item" key={item.id}>
                <div className="dashboard-upcoming-date">
                  <span>{formatScheduleDate(item.scheduled_date)}</span>
                  <strong>
                    {item.upload_time ? item.upload_time.slice(0, 5) : "--:--"}
                  </strong>
                </div>

                <div className="dashboard-upcoming-info">
                  <strong>{item.title}</strong>
                  <span>{item.platform}</span>
                </div>

                <span className="dashboard-planned-badge">PLANNED</span>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* QUICK ACCESS */}

      <section className="dashboard-quick-access">
        <div>
          <span className="dashboard-eyebrow">QUICK ACCESS</span>
          <h2>Manage your content</h2>
          <p>Keep your publishing schedule organized and stay consistent.</p>
        </div>

        <Link to="/dashboard/content-schedule" className="dashboard-quick-link">
          <div>
            <FiCalendar />
            <strong>Content Schedule</strong>
            <span>Manage your planned uploads</span>
          </div>

          <FiArrowUpRight />
        </Link>
      </section>
    </div>
  );
};

export default Dashboard;
