import { useEffect, useState, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import {
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiSave,
  FiX,
  FiMessageSquare,
  FiRefreshCw,
  FiImage,
  FiAlertTriangle,
} from "react-icons/fi";

import {
  fetchExReviewData,
  saveExReviewTestimonial,
  deleteExReviewTestimonial,
  uploadExReviewImage,
} from "../data/exReviewSupabase";

import "./AdminExReviewTestimonials.css";

const emptyForm = {
  alt: "",
  product_image_url: "",
  chat_image_url: "",
};

// =========================================
// IMAGE PREVIEW HOOK
// =========================================

const useImagePreview = (file) => {
  const preview = useMemo(() => {
    return file ? URL.createObjectURL(file) : "";
  }, [file]);

  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  return preview;
};

// =========================================
// IMAGE UPLOAD FIELD
// =========================================

const TestimonialImageField = ({
  label,
  image,
  file,
  onFileChange,
  onRemove,
  saving,
}) => {
  const preview = useImagePreview(file);

  return (
    <div className="admin-testimonial__image-field">
      <span>{label}</span>

      <div className="admin-testimonial__image-preview">
        {preview || image ? (
          <img src={preview || image} alt={label} />
        ) : (
          <div className="admin-testimonial__image-placeholder">
            <FiImage />
            <small>No image selected</small>
          </div>
        )}
      </div>

      <div className="admin-testimonial__image-actions">
        <label className="admin-testimonial__upload">
          Choose image
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => {
              onFileChange(event.target.files?.[0] || null);
              event.target.value = "";
            }}
            disabled={saving}
          />
        </label>

        {(image || file) && (
          <button
            type="button"
            className="admin-testimonial__remove-image"
            onClick={onRemove}
            disabled={saving}
          >
            <FiX />
            Remove
          </button>
        )}
      </div>
    </div>
  );
};

// =========================================
// MAIN COMPONENT
// =========================================

const AdminExReviewTestimonials = () => {
  const { pageTitle, pageSection } = useOutletContext();

  const [testimonials, setTestimonials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ ...emptyForm });

  const [productFile, setProductFile] = useState(null);
  const [chatFile, setChatFile] = useState(null);

  // =========================================
  // LOAD DATA
  // =========================================

  const loadData = async (showLoading = true) => {
    try {
      if (showLoading) {
        setLoading(true);
      }

      setError("");

      const result = await fetchExReviewData();

      setTestimonials(result.testimonials || []);
    } catch (err) {
      setError(err.message || "Failed to load testimonials.");
      throw err;
    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  };

  // Initial loading
  useEffect(() => {
    let cancelled = false;

    const initialize = async () => {
      try {
        const result = await fetchExReviewData();

        if (cancelled) return;

        setTestimonials(result.testimonials || []);
      } catch (err) {
        if (cancelled) return;

        setError(err.message || "Failed to load testimonials.");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    initialize();

    return () => {
      cancelled = true;
    };
  }, []);

  // =========================================
  // REFRESH
  // =========================================

  const handleRefresh = async () => {
    try {
      await loadData();
    } catch (err) {
      console.error("Failed to refresh testimonials:", err);
    }
  };

  // =========================================
  // NOTIFICATIONS
  // =========================================

  const notifySuccess = (message) => {
    setSuccess(message);
    setError("");

    window.setTimeout(() => {
      setSuccess("");
    }, 3000);
  };

  // =========================================
  // FORM MANAGEMENT
  // =========================================

  const updateField = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const resetForm = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setProductFile(null);
    setChatFile(null);
  };

  // Open new modal
  const openNewModal = () => {
    resetForm();
    setError("");
    setSuccess("");
    setModalOpen(true);
  };

  // Open edit modal
  const openEditModal = (item) => {
    setEditing(item);

    setForm({
      alt: item.alt || "",
      product_image_url: item.product_image_url || "",
      chat_image_url: item.chat_image_url || "",
    });

    setProductFile(null);
    setChatFile(null);

    setError("");
    setSuccess("");
    setModalOpen(true);
  };

  // Close form modal
  const closeModal = () => {
    if (saving) return;

    setModalOpen(false);
    resetForm();
    setError("");
  };

  // =========================================
  // IMAGE UPLOAD
  // =========================================

  const handleImageUpload = async (file) => {
    if (!file) return null;

    const maxSize = 10 * 1024 * 1024;

    if (file.size > maxSize) {
      throw new Error("Image size must not exceed 10MB.");
    }

    return uploadExReviewImage(file, "testimonials");
  };

  // =========================================
  // SAVE TESTIMONIAL
  // =========================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!productFile && !form.product_image_url) {
      setError("Please select a product image.");
      return;
    }

    if (!chatFile && !form.chat_image_url) {
      setError("Please select a review screenshot.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      let productImage = form.product_image_url;
      let chatImage = form.chat_image_url;

      if (productFile) {
        productImage = await handleImageUpload(productFile);
      }

      if (chatFile) {
        chatImage = await handleImageUpload(chatFile);
      }

      await saveExReviewTestimonial({
        id: editing?.id,
        product_name: "",
        quote: "",
        alt: form.alt,
        product_image_url: productImage,
        chat_image_url: chatImage,
      });

      // Delete replaced images after successful database save
      if (
        editing?.product_image_url &&
        productFile &&
        editing.product_image_url !== productImage
      ) {
        try {
          const { deleteExReviewImage } =
            await import("../data/exReviewSupabase");
          await deleteExReviewImage(editing.product_image_url);
        } catch (err) {
          console.error("Failed to delete old product image:", err);
        }
      }

      if (
        editing?.chat_image_url &&
        chatFile &&
        editing.chat_image_url !== chatImage
      ) {
        try {
          const { deleteExReviewImage } =
            await import("../data/exReviewSupabase");
          await deleteExReviewImage(editing.chat_image_url);
        } catch (err) {
          console.error("Failed to delete old chat image:", err);
        }
      }

      setModalOpen(false);
      resetForm();

      await loadData(false);

      notifySuccess(
        editing
          ? "Testimonial updated successfully."
          : "Testimonial added successfully.",
      );
    } catch (err) {
      console.error("[TESTIMONIAL] Save failed:", err);
      setError(err.message || "Failed to save testimonial.");
    } finally {
      setSaving(false);
    }
  };

  // =========================================
  // DELETE MODAL
  // =========================================

  const openDeleteModal = (item) => {
    if (saving) return;

    setDeleteTarget(item);
    setError("");
    setSuccess("");
    setDeleteModalOpen(true);
  };

  const closeDeleteModal = () => {
    if (saving) return;

    setDeleteModalOpen(false);
    setDeleteTarget(null);
  };

  // =========================================
  // CONFIRM DELETE
  // =========================================

  const handleConfirmDelete = async () => {
    if (!deleteTarget || saving) return;

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await deleteExReviewTestimonial(deleteTarget);

      setTestimonials((current) =>
        current.filter((item) => item.id !== deleteTarget.id),
      );

      setDeleteModalOpen(false);
      setDeleteTarget(null);

      notifySuccess("Testimonial deleted successfully.");
    } catch (err) {
      console.error("Failed to delete testimonial:", err);
      setError(err.message || "Failed to delete testimonial.");
    } finally {
      setSaving(false);
    }
  };

  // =========================================
  // FULL PAGE LOADING
  // =========================================

  if (loading) {
    return (
      <div className="admin-testimonial admin-testimonial--loading">
        <div className="admin-testimonial__loading">
          <div className="admin-testimonial__loading-spinner" />
          <span>LOADING TESTIMONIALS</span>
        </div>
      </div>
    );
  }

  // =========================================
  // MAIN RENDER
  // =========================================

  return (
    <div className="admin-testimonial">
      {/* HEADER */}
      <header className="admin-testimonial__header">
        <div>
          <div className="collaboration-eyebrow dashboard-breadcrumb">
            <span>{pageSection}</span>
            <span className="dashboard-breadcrumb__separator">/</span>
            <strong>{pageTitle.toUpperCase()}</strong>
          </div>

          <h1>
            Testimonials<span>.</span>
          </h1>

          <p>Manage product photos and real customer review screenshots.</p>
        </div>

        <div className="admin-testimonial__header-actions">
          <button
            type="button"
            className="admin-testimonial__button admin-testimonial__button--secondary"
            onClick={handleRefresh}
            disabled={saving || loading}
          >
            <FiRefreshCw className={loading ? "spin" : ""} />
            Refresh
          </button>

          <button
            type="button"
            className="admin-testimonial__button"
            onClick={openNewModal}
            disabled={saving}
          >
            <FiPlus />
            Add testimonial
          </button>
        </div>
      </header>

      {/* NOTIFICATIONS */}
      {error && (
        <div className="admin-testimonial__alert is-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="admin-testimonial__alert is-success" role="status">
          {success}
        </div>
      )}

      {/* STATS */}
      <section className="admin-testimonial__stats">
        <div>
          <FiMessageSquare />
          <span>TOTAL TESTIMONIALS</span>
          <strong>{testimonials.length}</strong>
        </div>
      </section>

      {/* CONTENT */}
      {testimonials.length === 0 ? (
        <div className="admin-testimonial__empty">
          <FiMessageSquare />
          <strong>No testimonials yet</strong>
          <p>Add your first testimonial to get started.</p>
        </div>
      ) : (
        <div className="admin-testimonial__grid">
          {testimonials.map((item) => (
            <article className="admin-testimonial__card" key={item.id}>
              <div className="admin-testimonial__card-images">
                {item.product_image_url ? (
                  <img
                    src={item.product_image_url}
                    alt={item.alt || "Product photo"}
                  />
                ) : (
                  <div className="admin-testimonial__missing-image">
                    <FiImage />
                  </div>
                )}

                {item.chat_image_url ? (
                  <img
                    src={item.chat_image_url}
                    alt={item.alt || "Customer review screenshot"}
                  />
                ) : (
                  <div className="admin-testimonial__missing-image">
                    <FiImage />
                  </div>
                )}
              </div>

              <div className="admin-testimonial__card-content">
                <span>REAL CUSTOMER REVIEW</span>
                <h3>{item.alt || "Untitled testimonial"}</h3>
              </div>

              <div className="admin-testimonial__card-actions">
                <button
                  type="button"
                  className="admin-testimonial__button admin-testimonial__button--secondary"
                  onClick={() => openEditModal(item)}
                  disabled={saving}
                >
                  <FiEdit2 />
                  Edit
                </button>

                <button
                  type="button"
                  className="admin-testimonial__icon-button is-danger"
                  onClick={() => openDeleteModal(item)}
                  disabled={saving}
                  aria-label="Delete testimonial"
                >
                  <FiTrash2 />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* =====================================
          ADD / EDIT MODAL
      ===================================== */}

      {modalOpen && (
        <div
          className="admin-testimonial__backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeModal();
            }
          }}
        >
          <section
            className="admin-testimonial__modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="testimonial-modal-title"
          >
            <div className="admin-testimonial__modal-heading">
              <div>
                <span className="admin-testimonial__eyebrow">
                  TESTIMONIAL EDITOR
                </span>

                <h2 id="testimonial-modal-title">
                  {editing ? "Edit Testimonial" : "New Testimonial"}
                </h2>
              </div>

              <button
                type="button"
                className="admin-testimonial__icon-button"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close"
              >
                <FiX />
              </button>
            </div>

            <form className="admin-testimonial__form" onSubmit={handleSubmit}>
              <label className="admin-testimonial__full">
                Alt text
                <input
                  value={form.alt}
                  onChange={(event) => updateField("alt", event.target.value)}
                  placeholder="e.g. Customer review for gaming mouse"
                />
              </label>

              <TestimonialImageField
                label="Product image"
                image={form.product_image_url}
                file={productFile}
                onFileChange={setProductFile}
                onRemove={() => {
                  setProductFile(null);
                  updateField("product_image_url", "");
                }}
                saving={saving}
              />

              <TestimonialImageField
                label="Real review screenshot"
                image={form.chat_image_url}
                file={chatFile}
                onFileChange={setChatFile}
                onRemove={() => {
                  setChatFile(null);
                  updateField("chat_image_url", "");
                }}
                saving={saving}
              />

              {error && (
                <div
                  className="admin-testimonial__alert is-error admin-testimonial__full"
                  role="alert"
                >
                  {error}
                </div>
              )}

              <div className="admin-testimonial__form-actions admin-testimonial__full">
                <button
                  type="button"
                  className="admin-testimonial__button admin-testimonial__button--secondary"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="admin-testimonial__button"
                  disabled={saving}
                >
                  <FiSave />
                  {saving ? "Saving..." : "Save testimonial"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* =====================================
          DELETE CONFIRMATION MODAL
      ===================================== */}

      {deleteModalOpen && deleteTarget && (
        <div
          className="admin-testimonial__backdrop admin-testimonial__backdrop--delete"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeDeleteModal();
            }
          }}
        >
          <section
            className="admin-testimonial__delete-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="testimonial-delete-title"
            aria-describedby="testimonial-delete-description"
          >
            <div className="admin-testimonial__delete-icon">
              <FiAlertTriangle />
            </div>

            <div className="admin-testimonial__delete-content">
              <span className="admin-testimonial__eyebrow">
                DELETE CONFIRMATION
              </span>

              <h2 id="testimonial-delete-title">Delete testimonial?</h2>

              <p id="testimonial-delete-description">
                Are you sure you want to delete this testimonial? This action
                cannot be undone.
              </p>

              {deleteTarget.alt && (
                <div className="admin-testimonial__delete-preview">
                  <div className="admin-testimonial__delete-preview-images">
                    {deleteTarget.product_image_url && (
                      <img src={deleteTarget.product_image_url} alt="Product" />
                    )}

                    {deleteTarget.chat_image_url && (
                      <img
                        src={deleteTarget.chat_image_url}
                        alt="Customer review"
                      />
                    )}
                  </div>

                  <span>{deleteTarget.alt}</span>
                </div>
              )}
            </div>

            <div className="admin-testimonial__delete-actions">
              <button
                type="button"
                className="admin-testimonial__button admin-testimonial__button--secondary"
                onClick={closeDeleteModal}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="button"
                className="admin-testimonial__button admin-testimonial__button--danger"
                onClick={handleConfirmDelete}
                disabled={saving}
              >
                <FiTrash2 />
                {saving ? "Deleting..." : "Yes, delete"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

export default AdminExReviewTestimonials;
