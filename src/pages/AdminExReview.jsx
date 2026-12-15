import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiSave,
  FiX,
  FiCalendar,
  FiPackage,
  FiLayers,
  FiRefreshCw,
  FiArrowLeft,
  FiSearch,
  FiFilter,
  FiChevronRight,
  FiClock,
  FiCheckCircle,
  FiArchive,
  FiBox,
  FiAlertTriangle,
} from "react-icons/fi";

import {
  fetchExReviewData,
  createExReviewDrop,
  updateExReviewDrop,
  deleteExReviewDrop,
  saveExReviewItem,
  deleteExReviewItem,
  uploadExReviewImage,
  deleteExReviewImage,
  saveNextDropDate,
} from "../data/exReviewSupabase";

import "./AdminExReview.css";

const emptyProduct = {
  drop_id: "",
  brand: "",
  name: "",
  category: "",
  type: "",
  status: "AVAILABLE",
  used_for: "EX-REVIEW",
  price: "",
  shopee_price: "BY REQUEST",
  condition: "9/10",
  included: [],
  whatsapp_url: "https://wa.me/6285179583850",
  shopee_url: "",
  review_url: "",
  images: [],
};

const categories = [
  "KEYBOARD",
  "MOUSE",
  "MOUSEPAD",
  "MICROPHONE",
  "WEBCAM",
  "MONITOR",
  "BRACKET",
  "OTHER",
];

const statusOptions = [
  { value: "ALL", label: "All products" },
  { value: "AVAILABLE", label: "Available" },
  { value: "BOOKED", label: "Booked" },
  { value: "SOLD OUT", label: "Sold out" },
];

// ========================================
// HELPERS
// ========================================

const formatRupiah = (value) => {
  const numbers = String(value ?? "").replace(/\D/g, "");

  if (!numbers) return "";

  return `Rp${Number(numbers).toLocaleString("id-ID")}`;
};

const AdminExReview = () => {
  const [data, setData] = useState({
    drops: [],
    testimonials: [],
    settings: { next_drop_at: null },
  });

  const { pageTitle, pageSection } = useOutletContext();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Navigation
  const [selectedDropId, setSelectedDropId] = useState(null);
  const [view, setView] = useState("overview");

  // Drop editor
  const [dropTitle, setDropTitle] = useState("");
  const [editingDrop, setEditingDrop] = useState(null);

  // Product editor
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState(emptyProduct);
  const [selectedFiles, setSelectedFiles] = useState([]);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Product workspace filters
  const [productSearch, setProductSearch] = useState("");
  const [productStatusFilter, setProductStatusFilter] = useState("ALL");

  // Campaign date and time
  const [campaignDate, setCampaignDate] = useState("");
  const [campaignTime, setCampaignTime] = useState("12:00");

  const selectedDrop = useMemo(
    () => data.drops.find((drop) => drop.id === selectedDropId) || null,
    [data.drops, selectedDropId],
  );

  const selectedProducts = selectedDrop?.items || [];

  const filteredProducts = useMemo(() => {
    const search = productSearch.trim().toLowerCase();

    return selectedProducts.filter((product) => {
      const matchesSearch =
        !search ||
        product.name?.toLowerCase().includes(search) ||
        product.brand?.toLowerCase().includes(search) ||
        product.category?.toLowerCase().includes(search) ||
        product.type?.toLowerCase().includes(search);

      const matchesStatus =
        productStatusFilter === "ALL" || product.status === productStatusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [selectedProducts, productSearch, productStatusFilter]);

  const totalProducts = data.drops.reduce(
    (total, drop) => total + (drop.items?.length || 0),
    0,
  );

  const totalAvailable = data.drops.reduce(
    (total, drop) =>
      total +
      (drop.items || []).filter((item) => item.status === "AVAILABLE").length,
    0,
  );

  // ========================================
  // DATA
  // ========================================

  const applyCampaignSettings = (settings) => {
    const savedDate = settings?.next_drop_at;

    if (savedDate) {
      const localDate = toLocalInputValue(savedDate);

      setCampaignDate(localDate.slice(0, 10));
      setCampaignTime(localDate.slice(11, 16));
    } else {
      setCampaignDate("");
      setCampaignTime("12:00");
    }
  };

  const loadData = async ({ initial = false } = {}) => {
    try {
      if (initial) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }

      setError("");

      const result = await fetchExReviewData();

      setData(result);
      applyCampaignSettings(result.settings);

      setSelectedDropId((currentId) => {
        if (currentId && result.drops.some((drop) => drop.id === currentId)) {
          return currentId;
        }

        return result.drops[0]?.id || null;
      });

      return result;
    } catch (err) {
      setError(err.message || "Failed to load Ex-Review data.");
      throw err;
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const initialize = async () => {
      try {
        const result = await fetchExReviewData();

        if (cancelled) return;

        setData(result);
        applyCampaignSettings(result.settings);
        setSelectedDropId(result.drops[0]?.id || null);
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Failed to load Ex-Review data.");
        }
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

  // ========================================
  // NOTIFICATIONS
  // ========================================

  const notifySuccess = (message) => {
    setSuccess(message);
    setError("");

    window.setTimeout(() => {
      setSuccess("");
    }, 3000);
  };

  // ========================================
  // NAVIGATION
  // ========================================

  const openDrop = (drop) => {
    setSelectedDropId(drop.id);
    setProductSearch("");
    setProductStatusFilter("ALL");
    setView("products");
    setError("");
    setSuccess("");
  };

  const backToOverview = () => {
    if (saving) return;

    setView("overview");
    setProductSearch("");
    setProductStatusFilter("ALL");
    setError("");
  };

  // ========================================
  // CAMPAIGN
  // ========================================

  const handleCampaignSave = async (event) => {
    event.preventDefault();

    if (saving) return;

    try {
      setSaving(true);
      setError("");

      const isoValue = campaignDate
        ? new Date(`${campaignDate}T${campaignTime || "00:00"}`).toISOString()
        : null;

      await saveNextDropDate(isoValue);

      notifySuccess("Campaign schedule updated.");
    } catch (err) {
      setError(err.message || "Failed to save campaign schedule.");
    } finally {
      setSaving(false);
    }
  };

  const handleCampaignClear = () => {
    if (saving) return;

    setCampaignDate("");
    setCampaignTime("12:00");
  };

  // ========================================
  // DROP MANAGEMENT
  // ========================================

  const resetDropForm = () => {
    setEditingDrop(null);
    setDropTitle("");
  };

  const handleDropSubmit = async (event) => {
    event.preventDefault();

    if (!dropTitle.trim() || saving) return;

    try {
      setSaving(true);
      setError("");

      let createdDrop = null;

      if (editingDrop) {
        await updateExReviewDrop(editingDrop.id, dropTitle.trim());
        notifySuccess("Drop updated.");
      } else {
        createdDrop = await createExReviewDrop(dropTitle.trim());
        notifySuccess("New drop created.");
      }

      resetDropForm();

      const result = await loadData();

      if (createdDrop) {
        setSelectedDropId(createdDrop.id);
        setView("products");
        setProductSearch("");
        setProductStatusFilter("ALL");
      } else if (
        selectedDropId &&
        !result.drops.some((drop) => drop.id === selectedDropId)
      ) {
        setView("overview");
      }
    } catch (err) {
      setError(err.message || "Failed to save drop.");
    } finally {
      setSaving(false);
    }
  };

  const startEditDrop = (drop) => {
    if (saving) return;

    setEditingDrop(drop);
    setDropTitle(drop.title);
    setError("");
    setSuccess("");
  };

  const cancelEditDrop = () => {
    if (saving) return;

    resetDropForm();
  };

  // ========================================
  // PRODUCT MODAL
  // ========================================

  const closeProductModal = (force = false) => {
    if (saving && !force) return;

    setEditingProduct(null);
    setProductForm({ ...emptyProduct });
    setSelectedFiles([]);
  };

  const startNewProduct = (dropId) => {
    if (saving) return;

    setEditingProduct(null);

    setProductForm({
      ...emptyProduct,
      drop_id: dropId,
    });

    setSelectedFiles([]);
    setError("");
  };

  const startEditProduct = (product) => {
    if (saving) return;

    setEditingProduct(product);

    setProductForm({
      ...emptyProduct,
      ...product,
      drop_id: product.drop_id,
      price: String(product.price ?? "").replace(/\D/g, ""),
      included: Array.isArray(product.included) ? product.included : [],
      images: Array.isArray(product.images) ? product.images : [],
    });

    setSelectedFiles([]);
    setError("");
  };

  const updateProductField = (field, value) => {
    setProductForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const handleIncludedChange = (value) => {
    updateProductField("included", value.split("\n"));
  };

  // ========================================
  // DELETE CONFIRMATION MODAL
  // ========================================

  const openDeleteModal = (type, item) => {
    if (saving) return;

    setError("");
    setDeleteTarget({ type, item });
  };

  const closeDeleteModal = () => {
    if (saving) return;

    setDeleteTarget(null);
  };

  const handleDropDelete = (drop) => {
    openDeleteModal("drop", drop);
  };

  const handleProductDelete = (product) => {
    openDeleteModal("product", product);
  };

  const handleRemoveImage = (url) => {
    openDeleteModal("image", url);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || saving) return;

    const { type, item } = deleteTarget;

    // Image removal only updates the editor form.
    // Actual storage deletion happens after the product is saved.
    if (type === "image") {
      updateProductField(
        "images",
        (productForm.images || []).filter((image) => image !== item),
      );

      setDeleteTarget(null);
      return;
    }

    try {
      setSaving(true);
      setError("");

      if (type === "drop") {
        await deleteExReviewDrop(item.id);

        const result = await loadData();

        if (selectedDropId === item.id) {
          setView("overview");
          setSelectedDropId(result.drops[0]?.id || null);
        }

        if (editingDrop?.id === item.id) {
          resetDropForm();
        }

        setDeleteTarget(null);
        notifySuccess("Drop deleted.");
      } else if (type === "product") {
        await deleteExReviewItem(item);
        await loadData();

        setDeleteTarget(null);
        notifySuccess("Product deleted.");
      }
    } catch (err) {
      setError(
        err.message ||
          `Failed to delete ${type === "drop" ? "drop" : "product"}.`,
      );
    } finally {
      setSaving(false);
    }
  };

  // ========================================
  // PRODUCT SAVE
  // ========================================

  const handleProductSubmit = async (event) => {
    event.preventDefault();

    if (saving) return;

    const isEditing = Boolean(editingProduct);

    try {
      setSaving(true);
      setError("");

      let uploadedImages = [...(productForm.images || [])];

      for (const file of selectedFiles) {
        const url = await uploadExReviewImage(file);

        if (url) {
          uploadedImages.push(url);
        }
      }

      const saved = await saveExReviewItem({
        ...productForm,
        id: editingProduct?.id,
        brand: productForm.brand.trim(),
        name: productForm.name.trim(),
        price: String(productForm.price ?? "").replace(/\D/g, ""),
        included: (productForm.included || [])
          .map((item) => item.trim())
          .filter(Boolean),
        images: uploadedImages,
      });

      // Delete old images only after database update succeeds.
      const originalImages = editingProduct?.images || [];
      const remainingImages = productForm.images || [];

      const removedImages = originalImages.filter(
        (image) => !remainingImages.includes(image),
      );

      for (const image of removedImages) {
        try {
          await deleteExReviewImage(image);
        } catch (imageError) {
          console.error("Failed to remove old image:", imageError);
        }
      }

      const result = await loadData();

      setData(result);
      setSelectedDropId(saved.drop_id);
      setView("products");

      closeProductModal(true);

      notifySuccess(isEditing ? "Product updated." : "Product created.");
    } catch (err) {
      setError(err.message || "Failed to save product.");
    } finally {
      setSaving(false);
    }
  };

  // ========================================
  // HELPERS
  // ========================================

  const getDropCounts = (drop) => {
    const items = drop.items || [];

    return {
      total: items.length,
      available: items.filter((item) => item.status === "AVAILABLE").length,
      booked: items.filter((item) => item.status === "BOOKED").length,
      sold: items.filter((item) => item.status === "SOLD OUT").length,
    };
  };

  const getDropStatus = (drop) => {
    const counts = getDropCounts(drop);

    if (counts.available > 0) return "ACTIVE";
    if (counts.booked > 0) return "IN PROGRESS";

    if (counts.total > 0 && counts.sold === counts.total) {
      return "SOLD OUT";
    }

    return "EMPTY";
  };

  const getStatusClass = (status) => {
    switch (status) {
      case "AVAILABLE":
      case "ACTIVE":
        return "is-available";

      case "BOOKED":
      case "IN PROGRESS":
        return "is-booked";

      case "SOLD OUT":
        return "is-sold";

      default:
        return "is-empty";
    }
  };

  // ========================================
  // LOADING
  // ========================================

  if (loading) {
    return (
      <div className="admin-ex-review admin-ex-review--loading">
        <div className="admin-ex-review__loading">
          <div className="admin-ex-review__loading-spinner" />
          <span>LOADING EX-REVIEW</span>
        </div>
      </div>
    );
  }

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="admin-ex-review">
      {/* HEADER */}
      <header className="admin-ex-review__header">
        <div>
          <div className="collaboration-eyebrow dashboard-breadcrumb">
            <span>{pageSection}</span>
            <span className="dashboard-breadcrumb__separator">/</span>
            <strong>{pageTitle.toUpperCase()}</strong>
          </div>

          <h1>
            Ex-Review<span>.</span>
          </h1>

          <p>Manage your pre-loved products and upcoming campaigns.</p>
        </div>

        <button
          type="button"
          className="admin-ex-review__button admin-ex-review__button--secondary"
          onClick={() => loadData()}
          disabled={saving || refreshing}
        >
          <FiRefreshCw className={refreshing ? "is-spinning" : ""} />
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </header>

      {/* ALERTS */}
      {error && <div className="admin-ex-review__alert is-error">{error}</div>}

      {success && (
        <div className="admin-ex-review__alert is-success">{success}</div>
      )}

      {/* OVERVIEW */}
      {view === "overview" && (
        <>
          {/* STATISTICS */}
          <section className="admin-ex-review__stats">
            <div className="admin-ex-review__stat">
              <FiLayers />
              <div>
                <span>TOTAL DROPS</span>
                <strong>{data.drops.length}</strong>
              </div>
            </div>

            <div className="admin-ex-review__stat">
              <FiPackage />
              <div>
                <span>TOTAL PRODUCTS</span>
                <strong>{totalProducts}</strong>
              </div>
            </div>

            <div className="admin-ex-review__stat">
              <FiCheckCircle />
              <div>
                <span>AVAILABLE</span>
                <strong>{totalAvailable}</strong>
              </div>
            </div>
          </section>

          {/* CAMPAIGN SETTINGS */}
          <section className="admin-ex-review__section">
            <div className="admin-ex-review__section-heading">
              <div>
                <span className="admin-ex-review__eyebrow">
                  COUNTDOWN SETTINGS
                </span>
                <h2>Next Campaign</h2>
              </div>
              <FiCalendar />
            </div>

            <form
              className="admin-ex-review__campaign-form"
              onSubmit={handleCampaignSave}
            >
              <div className="admin-ex-review__campaign-inputs">
                <label>
                  Campaign date
                  <input
                    type="date"
                    value={campaignDate}
                    onChange={(event) => setCampaignDate(event.target.value)}
                  />
                </label>

                <label>
                  Campaign time
                  <input
                    type="time"
                    value={campaignTime}
                    onChange={(event) => setCampaignTime(event.target.value)}
                    disabled={!campaignDate}
                  />
                </label>
              </div>

              <div className="admin-ex-review__form-actions">
                <button
                  type="button"
                  className="admin-ex-review__button admin-ex-review__button--secondary"
                  onClick={handleCampaignClear}
                  disabled={saving}
                >
                  Clear schedule
                </button>

                <button
                  type="submit"
                  className="admin-ex-review__button"
                  disabled={saving || (campaignDate && !campaignTime)}
                >
                  <FiSave />
                  {saving ? "Saving..." : "Save campaign"}
                </button>
              </div>

              <p>
                Kosongkan tanggal untuk menonaktifkan countdown. Zona waktu
                mengikuti waktu lokal perangkat admin.
              </p>
            </form>
          </section>

          {/* DROP MANAGEMENT */}
          <section className="admin-ex-review__section">
            <div className="admin-ex-review__section-heading">
              <div>
                <span className="admin-ex-review__eyebrow">
                  DROP MANAGEMENT
                </span>
                <h2>All Drops</h2>
                <p>Manage your campaigns and product collections.</p>
              </div>

              <span className="admin-ex-review__section-count">
                {data.drops.length} DROPS
              </span>
            </div>

            {/* CREATE / EDIT DROP */}
            <form
              className="admin-ex-review__inline-form"
              onSubmit={handleDropSubmit}
            >
              <input
                type="text"
                placeholder="e.g. JAN 2027"
                value={dropTitle}
                onChange={(event) => setDropTitle(event.target.value)}
                required
              />

              <button
                type="submit"
                className="admin-ex-review__button"
                disabled={saving}
              >
                {editingDrop ? <FiSave /> : <FiPlus />}
                {saving
                  ? "Saving..."
                  : editingDrop
                    ? "Update drop"
                    : "Create new drop"}
              </button>

              {editingDrop && (
                <button
                  type="button"
                  className="admin-ex-review__icon-button"
                  onClick={cancelEditDrop}
                  disabled={saving}
                  aria-label="Cancel editing drop"
                >
                  <FiX />
                </button>
              )}
            </form>

            {/* DROP GRID */}
            {data.drops.length === 0 ? (
              <div className="admin-ex-review__empty-state">
                <FiLayers />
                <h3>No drops yet</h3>
                <p>Create your first drop to start managing products.</p>
              </div>
            ) : (
              <div className="admin-ex-review__drop-grid">
                {data.drops.map((drop, index) => {
                  const counts = getDropCounts(drop);
                  const status = getDropStatus(drop);

                  return (
                    <article
                      className="admin-ex-review__drop-card"
                      key={drop.id}
                    >
                      <div className="admin-ex-review__drop-card-top">
                        <div className="admin-ex-review__drop-card-icon">
                          <FiLayers />
                        </div>

                        <span
                          className={`admin-ex-review__status ${getStatusClass(status)}`}
                        >
                          {status}
                        </span>
                      </div>

                      <div className="admin-ex-review__drop-card-info">
                        <span>
                          DROP{" "}
                          {String(data.drops.length - index).padStart(2, "0")}
                        </span>
                        <h3>{drop.title}</h3>
                        <p>
                          {counts.total}{" "}
                          {counts.total === 1 ? "product" : "products"}
                        </p>
                      </div>

                      <div className="admin-ex-review__drop-card-stats">
                        <div>
                          <strong>{counts.available}</strong>
                          <span>Available</span>
                        </div>
                        <div>
                          <strong>{counts.booked}</strong>
                          <span>Booked</span>
                        </div>
                        <div>
                          <strong>{counts.sold}</strong>
                          <span>Sold out</span>
                        </div>
                      </div>

                      <div className="admin-ex-review__drop-card-actions">
                        <button
                          type="button"
                          className="admin-ex-review__button"
                          onClick={() => openDrop(drop)}
                        >
                          Manage products
                          <FiChevronRight />
                        </button>

                        <div className="admin-ex-review__actions">
                          <button
                            type="button"
                            className="admin-ex-review__icon-button"
                            onClick={() => startEditDrop(drop)}
                            disabled={saving}
                            aria-label={`Edit ${drop.title}`}
                          >
                            <FiEdit2 />
                          </button>

                          <button
                            type="button"
                            className="admin-ex-review__icon-button is-danger"
                            onClick={() => handleDropDelete(drop)}
                            disabled={saving}
                            aria-label={`Delete ${drop.title}`}
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* PRODUCT WORKSPACE */}
      {view === "products" && selectedDrop && (
        <>
          {/* WORKSPACE HEADER */}
          <section className="admin-ex-review__workspace-header">
            <button
              type="button"
              className="admin-ex-review__back-button"
              onClick={backToOverview}
            >
              <FiArrowLeft />
              Back to drops
            </button>

            <div className="admin-ex-review__workspace-title">
              <div>
                <span className="admin-ex-review__eyebrow">
                  PRODUCT WORKSPACE
                </span>
                <h2>{selectedDrop.title}</h2>
                <p>Manage all products in this campaign.</p>
              </div>

              <button
                type="button"
                className="admin-ex-review__button"
                onClick={() => startNewProduct(selectedDrop.id)}
                disabled={saving}
              >
                <FiPlus />
                Add product
              </button>
            </div>
          </section>

          {/* PRODUCT SUMMARY */}
          <section className="admin-ex-review__stats admin-ex-review__workspace-stats">
            <div className="admin-ex-review__stat">
              <FiPackage />
              <div>
                <span>TOTAL PRODUCTS</span>
                <strong>{selectedProducts.length}</strong>
              </div>
            </div>

            <div className="admin-ex-review__stat">
              <FiCheckCircle />
              <div>
                <span>AVAILABLE</span>
                <strong>
                  {
                    selectedProducts.filter(
                      (item) => item.status === "AVAILABLE",
                    ).length
                  }
                </strong>
              </div>
            </div>

            <div className="admin-ex-review__stat">
              <FiClock />
              <div>
                <span>BOOKED</span>
                <strong>
                  {
                    selectedProducts.filter((item) => item.status === "BOOKED")
                      .length
                  }
                </strong>
              </div>
            </div>

            <div className="admin-ex-review__stat">
              <FiArchive />
              <div>
                <span>SOLD OUT</span>
                <strong>
                  {
                    selectedProducts.filter(
                      (item) => item.status === "SOLD OUT",
                    ).length
                  }
                </strong>
              </div>
            </div>
          </section>

          {/* PRODUCT LIST */}
          <section className="admin-ex-review__section">
            <div className="admin-ex-review__section-heading">
              <div>
                <span className="admin-ex-review__eyebrow">INVENTORY</span>
                <h2>Products</h2>
                <p>
                  {filteredProducts.length} of {selectedProducts.length}{" "}
                  products
                </p>
              </div>
            </div>

            {/* SEARCH AND FILTER */}
            <div className="admin-ex-review__product-toolbar">
              <div className="admin-ex-review__search">
                <FiSearch />
                <input
                  type="search"
                  placeholder="Search brand or product..."
                  value={productSearch}
                  onChange={(event) => setProductSearch(event.target.value)}
                />
              </div>

              <div className="admin-ex-review__filter">
                <FiFilter />
                <select
                  value={productStatusFilter}
                  onChange={(event) =>
                    setProductStatusFilter(event.target.value)
                  }
                >
                  {statusOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* EMPTY STATE */}
            {selectedProducts.length === 0 ? (
              <div className="admin-ex-review__empty-state">
                <FiBox />
                <h3>No products in this drop</h3>
                <p>Add your first product to this campaign.</p>

                <button
                  type="button"
                  className="admin-ex-review__button"
                  onClick={() => startNewProduct(selectedDrop.id)}
                >
                  <FiPlus />
                  Add first product
                </button>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="admin-ex-review__empty-state">
                <FiSearch />
                <h3>No matching products</h3>
                <p>Try another search keyword or status filter.</p>
              </div>
            ) : (
              <div className="admin-ex-review__product-list">
                {filteredProducts.map((product) => (
                  <article
                    className="admin-ex-review__product"
                    key={product.id}
                  >
                    <div className="admin-ex-review__product-image">
                      {product.images?.[0] ? (
                        <img src={product.images[0]} alt={product.name} />
                      ) : (
                        <FiPackage />
                      )}
                    </div>

                    <div className="admin-ex-review__product-info">
                      <span>{product.brand}</span>
                      <strong>{product.name}</strong>

                      <small>
                        {product.category || product.type}
                        {product.price
                          ? ` · ${formatRupiah(product.price)}`
                          : ""}
                      </small>

                      <span
                        className={`admin-ex-review__status ${getStatusClass(product.status)}`}
                      >
                        {product.status}
                      </span>
                    </div>

                    <div className="admin-ex-review__actions">
                      <button
                        type="button"
                        className="admin-ex-review__icon-button"
                        onClick={() => startEditProduct(product)}
                        disabled={saving}
                        aria-label={`Edit ${product.name}`}
                      >
                        <FiEdit2 />
                      </button>

                      <button
                        type="button"
                        className="admin-ex-review__icon-button is-danger"
                        onClick={() => handleProductDelete(product)}
                        disabled={saving}
                        aria-label={`Delete ${product.name}`}
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* SELECTED DROP NOT FOUND */}
      {view === "products" && !selectedDrop && (
        <section className="admin-ex-review__empty-state">
          <FiLayers />
          <h3>Drop not found</h3>
          <p>This drop may have been deleted or is no longer available.</p>

          <button
            type="button"
            className="admin-ex-review__button"
            onClick={backToOverview}
          >
            <FiArrowLeft />
            Back to overview
          </button>
        </section>
      )}

      {/* PRODUCT EDITOR MODAL */}
      {(editingProduct || productForm.drop_id) && (
        <div
          className="admin-ex-review__editor-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeProductModal();
            }
          }}
        >
          <section
            className="admin-ex-review__editor"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ex-review-editor-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="admin-ex-review__section-heading">
              <div>
                <span className="admin-ex-review__eyebrow">PRODUCT EDITOR</span>
                <h2 id="ex-review-editor-title">
                  {editingProduct ? "Edit Product" : "New Product"}
                </h2>
              </div>

              <button
                type="button"
                className="admin-ex-review__icon-button"
                onClick={closeProductModal}
                disabled={saving}
                aria-label="Close product editor"
              >
                <FiX />
              </button>
            </div>

            <form onSubmit={handleProductSubmit}>
              <div className="admin-ex-review__form-grid">
                <label>
                  Drop
                  <select
                    value={productForm.drop_id}
                    onChange={(event) =>
                      updateProductField("drop_id", event.target.value)
                    }
                    required
                  >
                    <option value="">Select drop</option>
                    {data.drops.map((drop) => (
                      <option key={drop.id} value={drop.id}>
                        {drop.title}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Brand
                  <input
                    value={productForm.brand}
                    onChange={(event) =>
                      updateProductField("brand", event.target.value)
                    }
                    required
                  />
                </label>

                <label>
                  Product name
                  <input
                    value={productForm.name}
                    onChange={(event) =>
                      updateProductField("name", event.target.value)
                    }
                    required
                  />
                </label>

                <label>
                  Category
                  <select
                    value={productForm.category}
                    onChange={(event) =>
                      updateProductField("category", event.target.value)
                    }
                    required
                  >
                    <option value="">Select category</option>
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Type
                  <input
                    placeholder="WIRELESS MOUSE"
                    value={productForm.type}
                    onChange={(event) =>
                      updateProductField("type", event.target.value)
                    }
                    required
                  />
                </label>

                <label>
                  Status
                  <select
                    value={productForm.status}
                    onChange={(event) =>
                      updateProductField("status", event.target.value)
                    }
                  >
                    <option value="AVAILABLE">AVAILABLE</option>
                    <option value="BOOKED">BOOKED</option>
                    <option value="SOLD OUT">SOLD OUT</option>
                  </select>
                </label>

                <label>
                  Used for
                  <select
                    value={productForm.used_for}
                    onChange={(event) =>
                      updateProductField("used_for", event.target.value)
                    }
                  >
                    <option value="EX-REVIEW">EX-REVIEW</option>
                    <option value="PERSONAL">PERSONAL</option>
                  </select>
                </label>

                <label>
                  Price
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="250000"
                    value={formatRupiah(productForm.price)}
                    onChange={(event) => {
                      const numbers = event.target.value.replace(/\D/g, "");
                      updateProductField("price", numbers);
                    }}
                    required
                  />
                </label>

                <label>
                  Shopee price
                  <input
                    value={productForm.shopee_price || ""}
                    onChange={(event) =>
                      updateProductField("shopee_price", event.target.value)
                    }
                  />
                </label>

                <label>
                  Condition
                  <input
                    placeholder="9/10"
                    value={productForm.condition || ""}
                    onChange={(event) =>
                      updateProductField("condition", event.target.value)
                    }
                  />
                </label>

                <label>
                  WhatsApp URL
                  <input
                    value={productForm.whatsapp_url || ""}
                    onChange={(event) =>
                      updateProductField("whatsapp_url", event.target.value)
                    }
                  />
                </label>

                <label>
                  Shopee URL
                  <input
                    value={productForm.shopee_url || ""}
                    onChange={(event) =>
                      updateProductField("shopee_url", event.target.value)
                    }
                  />
                </label>

                <label>
                  Review URL
                  <input
                    value={productForm.review_url || ""}
                    onChange={(event) =>
                      updateProductField("review_url", event.target.value)
                    }
                  />
                </label>

                <label className="admin-ex-review__full">
                  Included items (one per line)
                  <textarea
                    rows="4"
                    value={(productForm.included || []).join("\n")}
                    onChange={(event) =>
                      handleIncludedChange(event.target.value)
                    }
                    placeholder={
                      "Mouse\nUSB Receiver\nUSB-C Cable\nUser Manual"
                    }
                  />
                </label>

                <label className="admin-ex-review__full">
                  Product images
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    onChange={(event) =>
                      setSelectedFiles(Array.from(event.target.files || []))
                    }
                  />
                  <small>{selectedFiles.length} new image(s) selected</small>
                </label>
              </div>

              {productForm.images?.length > 0 && (
                <div className="admin-ex-review__image-grid">
                  {productForm.images.map((image) => (
                    <div key={image}>
                      <img src={image} alt="Product" />

                      <button
                        type="button"
                        onClick={() => handleRemoveImage(image)}
                        disabled={saving}
                        aria-label="Remove image"
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="admin-ex-review__form-actions">
                <button
                  type="button"
                  className="admin-ex-review__button admin-ex-review__button--secondary"
                  onClick={closeProductModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="admin-ex-review__button"
                  disabled={saving}
                >
                  <FiSave />
                  {saving ? "Saving..." : "Save product"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div
          className="admin-ex-review__delete-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeDeleteModal();
            }
          }}
        >
          <section
            className="admin-ex-review__delete-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="ex-review-delete-title"
            aria-describedby="ex-review-delete-description"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="admin-ex-review__delete-icon">
              <FiAlertTriangle />
            </div>

            <div className="admin-ex-review__delete-content">
              <span className="admin-ex-review__eyebrow">
                CONFIRMATION REQUIRED
              </span>

              <h2 id="ex-review-delete-title">
                {deleteTarget.type === "drop"
                  ? "Delete this drop?"
                  : deleteTarget.type === "product"
                    ? "Delete this product?"
                    : "Remove this image?"}
              </h2>

              <p id="ex-review-delete-description">
                {deleteTarget.type === "drop" ? (
                  <>
                    You are about to delete{" "}
                    <strong>{deleteTarget.item.title}</strong> and all products
                    inside this drop. This action cannot be undone.
                  </>
                ) : deleteTarget.type === "product" ? (
                  <>
                    You are about to delete{" "}
                    <strong>
                      {deleteTarget.item.brand} {deleteTarget.item.name}
                    </strong>
                    . This action cannot be undone.
                  </>
                ) : (
                  <>
                    This image will be removed from the product. The actual
                    image file will be deleted when you save the product.
                  </>
                )}
              </p>
            </div>

            <div className="admin-ex-review__delete-actions">
              <button
                type="button"
                className="admin-ex-review__button admin-ex-review__button--secondary"
                onClick={closeDeleteModal}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="button"
                className="admin-ex-review__button admin-ex-review__button--danger"
                onClick={handleConfirmDelete}
                disabled={saving}
              >
                <FiTrash2 />
                {saving
                  ? "Deleting..."
                  : deleteTarget.type === "image"
                    ? "Remove image"
                    : "Delete permanently"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

// ========================================
// DATE HELPER
// ========================================

function toLocalInputValue(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const offset = date.getTimezoneOffset() * 60000;

  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export default AdminExReview;
