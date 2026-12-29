import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useOutletContext } from "react-router-dom";

import {
  FiChevronLeft,
  FiChevronRight,
  FiPlus,
  FiX,
  FiCheck,
  FiTrash2,
  FiCalendar,
  FiClock,
  FiEdit2,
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

const getLocalTime = () => {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");

  return `${hours}:${minutes}`;
};

const getDateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const ContentSchedule = ({ theme }) => {
  const { pageTitle } = useOutletContext();

  const today = new Date();
  const themeClass = theme || "dark";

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
  const [formDate, setFormDate] = useState(selectedDate);
  // null = mode tambah, object = mode edit
  const [editingItem, setEditingItem] = useState(null);

  // =========================================
  // MODAL BODY SCROLL LOCK
  // =========================================

  useEffect(() => {
    if (!showForm) return;

    document.body.classList.add("cs-modal-open");

    return () => {
      document.body.classList.remove("cs-modal-open");
    };
  }, [showForm]);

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
  // AUTO MARK AS UPLOADED
  // =========================================

  useEffect(() => {
    if (isLoading) return;

    let isRunning = false;

    const checkOverdueContent = async () => {
      if (isRunning) return;

      isRunning = true;

      try {
        const now = new Date();

        for (const [dateKey, items] of Object.entries(schedule)) {
          for (const item of items) {
            if (item.status !== "planned") continue;

            const scheduledDateTime = new Date(`${dateKey}T${item.time}:00`);

            if (now < scheduledDateTime) continue;

            const { data, error } = await supabase
              .from("content_posts")
              .update({ status: "posted" })
              .eq("id", item.id)
              .eq("status", "planned")
              .select("id");

            if (error) throw error;

            if (data && data.length > 0) {
              setSchedule((previous) => ({
                ...previous,
                [dateKey]: (previous[dateKey] || []).map((currentItem) =>
                  currentItem.id === item.id
                    ? { ...currentItem, status: "posted" }
                    : currentItem,
                ),
              }));
            }
          }
        }
      } catch (error) {
        console.error("Failed to auto-update content status:", error);
      } finally {
        isRunning = false;
      }
    };

    // Check immediately when schedule is loaded or updated
    checkOverdueContent();

    // Check again every 30 seconds
    const interval = setInterval(checkOverdueContent, 30000);

    return () => clearInterval(interval);
  }, [schedule, isLoading]);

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

  //   const totalScheduled = Object.values(schedule).reduce(
  //     (total, items) => total + items.length,
  //     0,
  //   );

  //   const totalPosted = Object.values(schedule).reduce(
  //     (total, items) =>
  //       total + items.filter((item) => item.status === "posted").length,
  //     0,
  //   );

  // //   const totalPending = totalScheduled - totalPosted;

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
  // OPEN ADD / EDIT MODAL
  // =========================================

  const openAddModal = () => {
    if (selectedItems.length >= 4) return;

    setEditingItem(null);
    setFormDate(selectedDate);
    setPlatform("TikTok");
    setUploadTime(getLocalTime());
    setContentTitle("");
    setDbError("");
    setShowForm(true);
  };

  const openEditModal = (item) => {
    setEditingItem({ ...item, date: selectedDate });
    setFormDate(selectedDate);
    setPlatform(item.platform);
    setUploadTime(item.time);
    setContentTitle(item.title);
    setDbError("");
    setShowForm(true);
  };

  const closeAddModal = () => {
    if (isSaving) return;
    setShowForm(false);
  };

  // =========================================
  // ADD / EDIT CONTENT IN SUPABASE
  // =========================================

  const saveContent = async (event) => {
    event.preventDefault();

    const title = contentTitle.trim();

    if (!title || isSaving) return;

    // Limit dicek di tanggal tujuan, item yang diedit tidak dihitung
    const otherItems = (schedule[formDate] || []).filter(
      (item) => item.id !== editingItem?.id,
    );

    if (otherItems.length >= 4) {
      setDbError(
        "Daily limit reached. You can only schedule 4 contents per day.",
      );
      return;
    }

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

      const payload = {
        title,
        platform,
        scheduled_date: formDate,
        upload_time: uploadTime,
      };

      // Kalau dipindah ke waktu yang belum lewat, balik jadi "planned"
      const isRescheduled =
        editingItem &&
        (editingItem.date !== formDate || editingItem.time !== uploadTime);

      if (
        isRescheduled &&
        new Date(`${formDate}T${uploadTime}:00`) > new Date()
      ) {
        payload.status = "planned";
      }

      const query = editingItem
        ? supabase
            .from("content_posts")
            .update(payload)
            .eq("id", editingItem.id)
            .eq("user_id", user.id)
        : supabase
            .from("content_posts")
            .insert({ ...payload, user_id: user.id, status: "planned" });

      const { data, error } = await query
        .select("id, title, upload_time, platform, status")
        .single();

      if (error) throw error;

      const savedItem = {
        id: data.id,
        title: data.title,
        platform: data.platform,
        time: data.upload_time ? data.upload_time.slice(0, 5) : uploadTime,
        status: data.status,
      };

      setSchedule((previous) => {
        const updated = { ...previous };

        // Lepas dari tanggal lama (penting kalau tanggalnya dipindah)
        if (editingItem) {
          updated[editingItem.date] = (updated[editingItem.date] || []).filter(
            (item) => item.id !== savedItem.id,
          );
        }

        updated[formDate] = [...(updated[formDate] || []), savedItem].sort(
          (a, b) => a.time.localeCompare(b.time),
        );

        return updated;
      });

      const savedDate = new Date(`${formDate}T00:00:00`);

      setSelectedDate(formDate);
      setCurrentMonth(
        new Date(savedDate.getFullYear(), savedDate.getMonth(), 1),
      );
      setShowForm(false);
    } catch (error) {
      console.error("Failed to save content:", error);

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
  // MODAL PORTAL
  // IMPORTANT:
  // Theme class is applied to the portal wrapper too.
  // This allows theme CSS variables to reach the modal.
  // =========================================

  const modal = showForm
    ? createPortal(
        <div className={`cs-theme-scope ${themeClass}`}>
          <div
            className="cs-modal-overlay"
            onClick={(event) => {
              if (event.target === event.currentTarget && !isSaving) {
                closeAddModal();
              }
            }}
          >
            <div
              className="cs-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="cs-modal-title"
            >
              <div className="cs-modal__header">
                <div>
                  <span className="cs-eyebrow">CONTENT PLANNER</span>

                  <h2 id="cs-modal-title">
                    {editingItem ? "Edit Content" : "Add New Content"}
                    <span>.</span>
                  </h2>

                  <p>
                    {editingItem
                      ? "Update your scheduled upload."
                      : "Schedule your next upload."}
                  </p>
                </div>

                <button
                  type="button"
                  className="cs-modal__close"
                  onClick={closeAddModal}
                  disabled={isSaving}
                  aria-label="Close modal"
                >
                  <FiX />
                </button>
              </div>

              <form className="cs-modal__form" onSubmit={saveContent}>
                {dbError && (
                  <div className="cs-database-error" role="alert">
                    {dbError}
                  </div>
                )}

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

                <label htmlFor="cs-date">SCHEDULE DATE</label>

                <div className="cs-modal__field">
                  <FiCalendar />

                  <input
                    id="cs-date"
                    type="date"
                    value={formDate}
                    onChange={(event) => setFormDate(event.target.value)}
                    required
                    disabled={isSaving}
                  />
                </div>

                <label htmlFor="cs-time">UPLOAD TIME</label>

                <div className="cs-modal__field" onClick={openTimePicker}>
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
                  className="cs-modal__submit"
                  disabled={isSaving}
                >
                  {isSaving
                    ? "SAVING..."
                    : editingItem
                      ? "SAVE CHANGES"
                      : "SAVE SCHEDULE"}
                  {!isSaving && <FiCheck />}
                </button>
              </form>
            </div>
          </div>
        </div>,
        document.body,
      )
    : null;

  // =========================================
  // RENDER
  // =========================================

  return (
    <main className={`content-schedule ${themeClass}`}>
      {isLoading ? (
        <div className="cs-loading-screen">
          <div className="cs-loading-spinner" />
          <span>LOADING YOUR WORKSPACE</span>
        </div>
      ) : (
        <div className="content-schedule__container">
          {dbError && (
            <div className="cs-database-error" role="alert">
              {dbError}
            </div>
          )}

          {/* HEADER */}

          <header className="cs-header">
            <div>
              <div className="dashboard-breadcrumb">
                <span>WORKSPACE</span>
                <span className="dashboard-breadcrumb__separator">/</span>
                <strong>{pageTitle.toUpperCase()}</strong>
              </div>

              <h1>
                Content Schedule<span>.</span>
              </h1>

              <p>Plan your uploads. Stay consistent.</p>
            </div>

            <button
              type="button"
              className="cs-header__add-button"
              onClick={openAddModal}
              disabled={selectedItems.length >= 4}
            >
              <FiPlus />
              <span>ADD CONTENT</span>
            </button>
          </header>

          {/* SUMMARY */}

          {/* <section className="cs-stats">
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
          </section> */}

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
                          {items.slice(0, 4).map((item) => (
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
                <strong>{selectedItems.length} / 4</strong>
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

                        <div style={{ display: "flex", gap: 4 }}>
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            aria-label="Edit content"
                            className="cs-item__delete"
                            disabled={busyItemId === item.id}
                          >
                            <FiEdit2 />
                          </button>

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

              {selectedItems.length >= 4 && (
                <div className="cs-limit">DAILY LIMIT REACHED — 4 CONTENTS</div>
              )}
            </aside>
          </section>
        </div>
      )}

      {modal}
    </main>
  );
};

export default ContentSchedule;
