import { useEffect, useMemo, useState } from "react";
import {
  FiChevronLeft,
  FiChevronRight,
  FiPlus,
  FiX,
  FiCheck,
  FiTrash2,
  FiCalendar,
  FiClock,
} from "react-icons/fi";

import { supabase } from "../lib/supabase";
import "./ContentSchedule.css";

const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

const PLATFORMS = [
  "TikTok",
  "Instagram",
  "YouTube",
  "Facebook",
  "X",
  "Threads",
  "Pinterest",
  "LinkedIn",
];

// Mengambil jam lokal dari device (format HH:mm)
const getLocalTime = () => {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");

  return `${hours}:${minutes}`;
};

// Mengubah tanggal menjadi YYYY-MM-DD berdasarkan waktu lokal
const getDateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const ContentSchedule = ({ theme }) => {
  const today = new Date();

  const [currentMonth, setCurrentMonth] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1),
  );

  const [selectedDate, setSelectedDate] = useState(getDateKey(today));
  const [schedule, setSchedule] = useState({});

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [busyItemId, setBusyItemId] = useState(null);
  const [dbError, setDbError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [contentTitle, setContentTitle] = useState("");
  const [platform, setPlatform] = useState("TikTok");
  const [uploadTime, setUploadTime] = useState(getLocalTime());

  // =========================================
  // FETCH SCHEDULE FROM SUPABASE
  // =========================================

  useEffect(() => {
    let isMounted = true;

    const fetchSchedule = async () => {
      setIsLoading(true);
      setDbError("");

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!user) {
          throw new Error("Your session has expired. Please sign in again.");
        }

        const { data, error } = await supabase
          .from("content_posts")
          .select("id, title, scheduled_date, upload_time, platform, status")
          .eq("user_id", user.id)
          .order("scheduled_date", { ascending: true })
          .order("upload_time", { ascending: true });

        if (error) throw error;

        const groupedSchedule = {};

        (data || []).forEach((item) => {
          const dateKey = item.scheduled_date;

          if (!groupedSchedule[dateKey]) {
            groupedSchedule[dateKey] = [];
          }

          groupedSchedule[dateKey].push({
            id: item.id,
            title: item.title,
            platform: item.platform,
            time: item.upload_time ? item.upload_time.slice(0, 5) : "19:00",
            status: item.status,
          });
        });

        if (isMounted) {
          setSchedule(groupedSchedule);
        }
      } catch (error) {
        console.error("Failed to fetch schedule:", error);

        if (isMounted) {
          setDbError(error.message || "Failed to load your content schedule.");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchSchedule();

    return () => {
      isMounted = false;
    };
  }, []);

  // =========================================
  // CALENDAR DATA
  // =========================================

  const monthLabel = currentMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const selectedDateObject = new Date(`${selectedDate}T00:00:00`);

  const selectedDateLabel = selectedDateObject.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const startOffset = (firstDay.getDay() + 6) % 7;
    const totalCells = Math.ceil((startOffset + lastDay.getDate()) / 7) * 7;

    return Array.from({ length: totalCells }, (_, index) => {
      return new Date(year, month, index - startOffset + 1);
    });
  }, [currentMonth]);

  const selectedItems = schedule[selectedDate] || [];

  const totalScheduled = Object.values(schedule).reduce(
    (total, items) => total + items.length,
    0,
  );

  const totalPosted = Object.values(schedule).reduce(
    (total, items) =>
      total + items.filter((item) => item.status === "posted").length,
    0,
  );

  const totalPending = totalScheduled - totalPosted;

  // =========================================
  // CALENDAR ACTIONS
  // =========================================

  const changeMonth = (direction) => {
    const nextMonth = new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth() + direction,
      1,
    );

    setCurrentMonth(nextMonth);
    setSelectedDate(getDateKey(nextMonth));
    setShowForm(false);
  };

  const selectDate = (date) => {
    setSelectedDate(getDateKey(date));
    setShowForm(false);
  };

  // =========================================
  // ADD CONTENT TO SUPABASE
  // =========================================

  const addContent = async (event) => {
    event.preventDefault();

    const title = contentTitle.trim();

    if (!title || isSaving) return;

    const currentItems = schedule[selectedDate] || [];

    if (currentItems.length >= 3) return;

    setIsSaving(true);
    setDbError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        throw new Error("Please sign in again.");
      }

      const { data, error } = await supabase
        .from("content_posts")
        .insert({
          user_id: user.id,
          title,
          scheduled_date: selectedDate,
          upload_time: uploadTime,
          platform,
          status: "planned",
        })
        .select("id, title, scheduled_date, upload_time, platform, status")
        .single();

      if (error) throw error;

      const newItem = {
        id: data.id,
        title: data.title,
        platform: data.platform,
        time: data.upload_time ? data.upload_time.slice(0, 5) : uploadTime,
        status: data.status,
      };

      setSchedule((previous) => ({
        ...previous,
        [selectedDate]: [...(previous[selectedDate] || []), newItem].sort(
          (a, b) => a.time.localeCompare(b.time),
        ),
      }));

      setContentTitle("");
      setPlatform("TikTok");
      setUploadTime(getLocalTime());
      setShowForm(false);
    } catch (error) {
      console.error("Failed to add content:", error);

      setDbError(error.message || "Failed to save your content.");
    } finally {
      setIsSaving(false);
    }
  };

  // =========================================
  // TOGGLE POSTED STATUS
  // =========================================

  const togglePosted = async (itemId) => {
    if (busyItemId) return;

    const currentItem = (schedule[selectedDate] || []).find(
      (item) => item.id === itemId,
    );

    if (!currentItem) return;

    const nextStatus = currentItem.status === "posted" ? "planned" : "posted";

    setBusyItemId(itemId);
    setDbError("");

    try {
      const { error } = await supabase
        .from("content_posts")
        .update({ status: nextStatus })
        .eq("id", itemId);

      if (error) throw error;

      setSchedule((previous) => ({
        ...previous,
        [selectedDate]: (previous[selectedDate] || []).map((item) =>
          item.id === itemId ? { ...item, status: nextStatus } : item,
        ),
      }));
    } catch (error) {
      console.error("Failed to update content status:", error);

      setDbError(error.message || "Failed to update content status.");
    } finally {
      setBusyItemId(null);
    }
  };

  // =========================================
  // DELETE CONTENT FROM SUPABASE
  // =========================================

  const deleteContent = async (itemId) => {
    if (busyItemId) return;

    setBusyItemId(itemId);
    setDbError("");

    try {
      const { error } = await supabase
        .from("content_posts")
        .delete()
        .eq("id", itemId);

      if (error) throw error;

      setSchedule((previous) => {
        const updatedItems = (previous[selectedDate] || []).filter(
          (item) => item.id !== itemId,
        );

        const updatedSchedule = { ...previous };

        if (updatedItems.length > 0) {
          updatedSchedule[selectedDate] = updatedItems;
        } else {
          delete updatedSchedule[selectedDate];
        }

        return updatedSchedule;
      });
    } catch (error) {
      console.error("Failed to delete content:", error);

      setDbError(error.message || "Failed to delete content.");
    } finally {
      setBusyItemId(null);
    }
  };

  // =========================================
  // OPEN TIME PICKER
  // =========================================

  const openTimePicker = (event) => {
    const input = event.currentTarget.querySelector("input");

    if (!input || isSaving) return;

    input.focus();

    try {
      input.showPicker?.();
    } catch {
      // Browser does not support showPicker.
    }
  };

  // =========================================
  // RENDER
  // =========================================

  return (
    <main className={`content-schedule ${theme || "dark"}`}>
      {isLoading ? (
        <div className="cs-loading-screen">
          <div className="cs-loading-spinner" />
          <span>LOADING YOUR WORKSPACE</span>
        </div>
      ) : (
        <div className="content-schedule__container">
          {/* DATABASE ERROR */}

          {dbError && (
            <div className="cs-database-error" role="alert">
              {dbError}
            </div>
          )}

          {/* HEADER */}

          <header className="cs-header">
            <div>
              <span className="cs-eyebrow">PERSONAL WORKSPACE</span>

              <h1>
                Content Schedule<span>.</span>
              </h1>

              <p>Plan your uploads. Stay consistent.</p>
            </div>

            <div className="cs-header__date">
              <FiCalendar />

              <span>
                {today.toLocaleDateString("en-US", {
                  weekday: "long",
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            </div>
          </header>

          {/* SUMMARY */}

          <section className="cs-stats">
            <div className="cs-stat">
              <span>TOTAL CONTENT</span>
              <strong>{String(totalScheduled).padStart(2, "0")}</strong>
            </div>

            <div className="cs-stat">
              <span>UPLOADED</span>
              <strong>{String(totalPosted).padStart(2, "0")}</strong>
            </div>

            <div className="cs-stat">
              <span>UPCOMING</span>
              <strong>{String(totalPending).padStart(2, "0")}</strong>
            </div>
          </section>

          {/* MAIN LAYOUT */}

          <section className="cs-workspace">
            {/* CALENDAR */}

            <div className="cs-calendar">
              <div className="cs-calendar__header">
                <div>
                  <span className="cs-eyebrow">UPLOAD PLANNER</span>
                  <h2>{monthLabel}</h2>
                </div>

                <div className="cs-calendar__navigation">
                  <button
                    type="button"
                    onClick={() => changeMonth(-1)}
                    aria-label="Previous month"
                  >
                    <FiChevronLeft />
                  </button>

                  <button
                    type="button"
                    onClick={() => changeMonth(1)}
                    aria-label="Next month"
                  >
                    <FiChevronRight />
                  </button>
                </div>
              </div>

              <div className="cs-calendar__grid">
                {WEEKDAYS.map((day) => (
                  <div className="cs-calendar__weekday" key={day}>
                    {day}
                  </div>
                ))}

                {calendarDays.map((date) => {
                  const key = getDateKey(date);
                  const items = schedule[key] || [];

                  const isCurrentMonth =
                    date.getMonth() === currentMonth.getMonth();

                  const isToday = key === getDateKey(today);
                  const isSelected = key === selectedDate;

                  return (
                    <button
                      type="button"
                      key={key}
                      className={[
                        "cs-calendar__day",
                        !isCurrentMonth && "is-outside",
                        isToday && "is-today",
                        isSelected && "is-selected",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      onClick={() => selectDate(date)}
                    >
                      <span className="cs-calendar__day-number">
                        {date.getDate()}
                      </span>

                      {items.length > 0 && (
                        <div className="cs-calendar__indicators">
                          {items.slice(0, 3).map((item) => (
                            <span
                              key={item.id}
                              className={
                                item.status === "posted"
                                  ? "is-posted"
                                  : "is-planned"
                              }
                            />
                          ))}
                        </div>
                      )}

                      {items.length > 0 && (
                        <span className="cs-calendar__day-count">
                          {items.length} Content
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="cs-calendar__legend">
                <span>
                  <i className="is-planned" /> PLANNED
                </span>

                <span>
                  <i className="is-posted" /> UPLOADED
                </span>
              </div>
            </div>

            {/* SELECTED DATE DETAIL */}

            <aside className="cs-detail">
              <div className="cs-detail__header">
                <span className="cs-eyebrow">DAILY CONTENT PLAN</span>
                <h3>{selectedDateObject.getDate()}</h3>
                <p>{selectedDateLabel}</p>
              </div>

              <div className="cs-detail__summary">
                <span>CONTENT SCHEDULED</span>
                <strong>{selectedItems.length} / 3</strong>
              </div>

              <div className="cs-detail__items">
                {selectedItems.length === 0 ? (
                  <div className="cs-empty">
                    <FiCalendar />
                    <span>NO CONTENT PLANNED</span>
                    <p>Nothing scheduled for this day yet.</p>
                  </div>
                ) : (
                  selectedItems.map((item, index) => (
                    <article
                      className={`cs-item ${
                        item.status === "posted" ? "is-posted" : ""
                      }`}
                      key={item.id}
                    >
                      <div className="cs-item__top">
                        <span>CONTENT 0{index + 1}</span>

                        <button
                          type="button"
                          onClick={() => deleteContent(item.id)}
                          aria-label="Delete content"
                          className="cs-item__delete"
                          disabled={busyItemId === item.id}
                        >
                          <FiTrash2 />
                        </button>
                      </div>

                      <h4>{item.title}</h4>

                      <div className="cs-item__meta">
                        <span>
                          <FiClock />
                          {item.time}
                        </span>

                        <span>{item.platform}</span>
                      </div>

                      <button
                        type="button"
                        className="cs-item__status"
                        onClick={() => togglePosted(item.id)}
                        disabled={busyItemId === item.id}
                      >
                        {item.status === "posted" ? (
                          <>
                            <FiCheck />
                            UPLOADED
                          </>
                        ) : (
                          <>
                            <span />
                            MARK AS UPLOADED
                          </>
                        )}
                      </button>
                    </article>
                  ))
                )}
              </div>

              {selectedItems.length < 3 && !showForm && (
                <button
                  type="button"
                  className="cs-add-button"
                  onClick={() => {
                    setPlatform("TikTok");
                    setUploadTime(getLocalTime());
                    setContentTitle("");
                    setShowForm(true);
                  }}
                >
                  <FiPlus />
                  ADD CONTENT
                </button>
              )}

              {selectedItems.length >= 3 && (
                <div className="cs-limit">DAILY LIMIT REACHED — 3 CONTENTS</div>
              )}

              {/* ADD CONTENT FORM */}

              {showForm && (
                <form className="cs-form" onSubmit={addContent}>
                  <div className="cs-form__header">
                    <span>NEW CONTENT</span>

                    <button
                      type="button"
                      onClick={() => setShowForm(false)}
                      aria-label="Close form"
                      disabled={isSaving}
                    >
                      <FiX />
                    </button>
                  </div>

                  <label htmlFor="cs-title">CONTENT TITLE</label>

                  <input
                    id="cs-title"
                    type="text"
                    placeholder="e.g. Mouse review - VXE"
                    value={contentTitle}
                    onChange={(event) => setContentTitle(event.target.value)}
                    maxLength={100}
                    required
                    autoFocus
                    disabled={isSaving}
                  />

                  {/* PLATFORM SELECTOR */}

                  <label>PLATFORM</label>

                  <div className="cs-platform-options">
                    {PLATFORMS.map((item) => (
                      <button
                        key={item}
                        type="button"
                        className={`cs-platform-option ${
                          platform === item ? "is-active" : ""
                        }`}
                        onClick={() => setPlatform(item)}
                        disabled={isSaving}
                        aria-pressed={platform === item}
                      >
                        <span className="cs-platform-option__indicator" />
                        {item}
                      </button>
                    ))}
                  </div>

                  {/* UPLOAD TIME */}

                  <label htmlFor="cs-time">UPLOAD TIME</label>

                  <div className="cs-time-field" onClick={openTimePicker}>
                    <FiClock />

                    <input
                      id="cs-time"
                      type="time"
                      value={uploadTime}
                      onChange={(event) => setUploadTime(event.target.value)}
                      required
                      disabled={isSaving}
                    />
                  </div>

                  <button
                    type="submit"
                    className="cs-form__submit"
                    disabled={isSaving}
                  >
                    {isSaving ? "SAVING..." : "SAVE SCHEDULE"}

                    {!isSaving && <FiCheck />}
                  </button>
                </form>
              )}
            </aside>
          </section>

          {/* FOOTER */}

          <footer className="cs-footer">
            <span>FESS / CONTENT MANAGEMENT</span>
            <span>SUPABASE CLOUD DATABASE</span>
          </footer>
        </div>
      )}
    </main>
  );
};

export default ContentSchedule;
