import { useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import * as XLSX from "xlsx";
import {
  FiPlus,
  FiSearch,
  FiFilter,
  FiArrowUpRight,
  FiChevronLeft,
  FiChevronRight,
  FiCalendar,
  FiCheck,
  FiClock,
  FiPackage,
  FiVideo,
  FiX,
  FiSave,
  FiTrash2,
  FiRefreshCw,
  FiUpload,
  FiDownload,
} from "react-icons/fi";
import { supabase } from "../lib/supabase";
import "./BrandCollaboration.css";

const PAGE_SIZE = 10;

const TYPE_OPTIONS = [
  { value: "paid", label: "Paid" },
  { value: "barter_product", label: "Barter Product" },
];

const STATUS_OPTIONS = [
  { value: "all", label: "All Status" },
  { value: "not_started", label: "Not Started" },
  { value: "in_progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
];

const DELIVERABLE_STATUS_OPTIONS = [
  { value: "not_started", label: "Not Started" },
  { value: "script_ready", label: "Script Ready" },
  { value: "content_ready", label: "Content Ready" },
  { value: "published", label: "Published" },
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest First" },
  { value: "oldest", label: "Oldest First" },
  { value: "name_asc", label: "Product Name (A-Z)" },
  { value: "name_desc", label: "Product Name (Z-A)" },
  { value: "deadline_asc", label: "Deadline (Earliest)" },
  { value: "deadline_desc", label: "Deadline (Latest)" },
  { value: "progress_asc", label: "Progress (Lowest)" },
  { value: "progress_desc", label: "Progress (Highest)" },
];

const EMPTY_FORM = {
  product_name: "",
  collaboration_type: "barter_product",
  sow_count: 2,
  deadline: "",
  notes: "",
};

const getTypeLabel = (type) => {
  return (
    TYPE_OPTIONS.find((item) => item.value === type)?.label ||
    type?.replaceAll("_", " ") ||
    "Other"
  );
};

const getStatusLabel = (status) => {
  const labels = {
    not_started: "Not Started",
    in_progress: "In Progress",
    completed: "Completed",
  };

  return labels[status] || "Not Started";
};

const getDeliverableStatusLabel = (status) => {
  return (
    DELIVERABLE_STATUS_OPTIONS.find((item) => item.value === status)?.label ||
    "Not Started"
  );
};

const formatDate = (date) => {
  if (!date) return "No deadline";

  return new Date(`${date}T00:00:00`).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const normalizeProductName = (name) =>
  String(name || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

const parseCSV = (text) => {
  if (!text?.trim()) {
    throw new Error("CSV file is empty.");
  }

  const workbook = XLSX.read(text.replace(/^\uFEFF/, ""), {
    type: "string",
    raw: true,
  });

  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];

  if (!firstSheet) {
    throw new Error("Unable to read CSV worksheet.");
  }

  const rows = XLSX.utils.sheet_to_json(firstSheet, {
    header: 1,
    defval: "",
    raw: false,
    blankrows: false,
  });

  if (!rows.length) {
    throw new Error("CSV file has no data.");
  }

  const headers = rows[0].map((header) =>
    String(header)
      .replace(/^\uFEFF/, "")
      .trim()
      .toLowerCase(),
  );

  const requiredColumns = [
    "product_name",
    "collaboration_type",
    "sow_count",
    "deadline",
    "notes",
  ];

  const missingColumns = requiredColumns.filter(
    (column) => !headers.includes(column),
  );

  if (missingColumns.length) {
    throw new Error(`Missing CSV columns: ${missingColumns.join(", ")}`);
  }

  return rows.slice(1).map((row) => {
    const item = {};

    headers.forEach((header, index) => {
      item[header] = String(row[index] ?? "").trim();
    });

    return {
      product_name: item.product_name || "",
      collaboration_type: item.collaboration_type.toLowerCase(),
      sow_count: Number(item.sow_count),
      deadline: item.deadline || "",
      notes: item.notes || "",
    };
  });
};

const isValidCSVDate = (value) => {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

// ==========================================
// AUTOMATIC COLLABORATION STATUS
// ==========================================

const getCollaborationStatus = (deliverables = []) => {
  if (deliverables.length === 0) return "not_started";

  const publishedCount = deliverables.filter(
    (item) => item.status === "published",
  ).length;

  const startedCount = deliverables.filter(
    (item) => item.status && item.status !== "not_started",
  ).length;

  if (publishedCount === deliverables.length) {
    return "completed";
  }

  if (startedCount > 0) {
    return "in_progress";
  }

  return "not_started";
};

// ==========================================
// PROGRESS
// ==========================================

const getProgress = (collaboration) => {
  const deliverables = collaboration.collaboration_deliverables || [];

  const completed = deliverables.filter(
    (item) => item.status === "published",
  ).length;

  const total = Number(collaboration.sow_count) || 0;

  return {
    completed,
    total,
    percentage: total ? Math.min((completed / total) * 100, 100) : 0,
  };
};

function BrandCollaboration({ theme = "dark" }) {
  const { pageTitle, pageSection } = useOutletContext();

  const themeClass = theme === "light" ? "light" : "dark";

  const [collaborations, setCollaborations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);

  const [showAddModal, setShowAddModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importPreview, setImportPreview] = useState([]);
  const [importError, setImportError] = useState("");
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);

  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [selectedCollaboration, setSelectedCollaboration] = useState(null);
  const [deliverables, setDeliverables] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailSaving, setDetailSaving] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [detailSuccess, setDetailSuccess] = useState("");

  // ==========================================
  // FETCH COLLABORATIONS
  // ==========================================

  const loadCollaborations = useCallback(async () => {
    const { data, error: fetchError } = await supabase
      .from("collaborations")
      .select(
        `
        *,
        collaboration_deliverables (
          id,
          status
        )
      `,
      )
      .order("sort_order", { ascending: false });

    if (fetchError) throw fetchError;

    return data || [];
  }, []);

  const fetchCollaborations = useCallback(async () => {
    setRefreshing(true);
    setError("");

    try {
      const data = await loadCollaborations();
      setCollaborations(data);
    } catch (err) {
      console.error("Error fetching collaborations:", err);
      setError(err.message || "Failed to load collaborations.");
    } finally {
      setRefreshing(false);
    }
  }, [loadCollaborations]);

  // ==========================================
  // INITIAL LOADING
  // ==========================================

  useEffect(() => {
    let isActive = true;

    const initializeCollaborations = async () => {
      try {
        const data = await loadCollaborations();

        if (isActive) {
          setCollaborations(data);
        }
      } catch (err) {
        console.error("Error fetching collaborations:", err);

        if (isActive) {
          setError(err.message || "Failed to load collaborations.");
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    initializeCollaborations();

    return () => {
      isActive = false;
    };
  }, [loadCollaborations]);

  // ==========================================
  // MODAL BODY SCROLL LOCK
  // ==========================================

  useEffect(() => {
    const hasModal = showAddModal || showDetailModal || showImportModal;

    document.body.classList.toggle("collaboration-modal-open", hasModal);

    return () => {
      document.body.classList.remove("collaboration-modal-open");
    };
  }, [showAddModal, showDetailModal, showImportModal]);

  // ==========================================
  // COLLABORATIONS WITH AUTOMATIC STATUS
  // ==========================================

  const collaborationsWithStatus = useMemo(() => {
    return collaborations.map((item) => ({
      ...item,
      status: getCollaborationStatus(item.collaboration_deliverables || []),
    }));
  }, [collaborations]);

  // ==========================================
  // FILTER COLLABORATIONS
  // ==========================================

  const filteredCollaborations = useMemo(() => {
    return collaborationsWithStatus.filter((item) => {
      const keyword = search.trim().toLowerCase();

      const matchesSearch =
        !keyword || item.product_name?.toLowerCase().includes(keyword);

      const matchesType =
        typeFilter === "all" || item.collaboration_type === typeFilter;

      const matchesStatus =
        statusFilter === "all" || item.status === statusFilter;

      return matchesSearch && matchesType && matchesStatus;
    });
  }, [collaborationsWithStatus, search, typeFilter, statusFilter]);

  // ==========================================
  // SORT COLLABORATIONS
  // ==========================================

  const sortedCollaborations = useMemo(() => {
    const items = [...filteredCollaborations];

    const getSortOrder = (item) => Number(item.sort_order) || 0;

    const getCreatedAt = (item) => new Date(item.created_at || 0).getTime();

    items.sort((a, b) => {
      switch (sortBy) {
        case "oldest":
          return (
            getSortOrder(a) - getSortOrder(b) ||
            getCreatedAt(a) - getCreatedAt(b)
          );

        case "name_asc":
          return (a.product_name || "").localeCompare(
            b.product_name || "",
            "id",
            { sensitivity: "base" },
          );

        case "name_desc":
          return (b.product_name || "").localeCompare(
            a.product_name || "",
            "id",
            { sensitivity: "base" },
          );

        case "deadline_asc":
          if (!a.deadline && !b.deadline) return 0;
          if (!a.deadline) return 1;
          if (!b.deadline) return -1;
          return new Date(a.deadline) - new Date(b.deadline);

        case "deadline_desc":
          if (!a.deadline && !b.deadline) return 0;
          if (!a.deadline) return 1;
          if (!b.deadline) return -1;
          return new Date(b.deadline) - new Date(a.deadline);

        case "progress_asc":
          return getProgress(a).percentage - getProgress(b).percentage;

        case "progress_desc":
          return getProgress(b).percentage - getProgress(a).percentage;

        case "newest":
        default:
          return (
            getSortOrder(b) - getSortOrder(a) ||
            getCreatedAt(b) - getCreatedAt(a)
          );
      }
    });

    return items;
  }, [filteredCollaborations, sortBy]);

  // ==========================================
  // PAGINATION
  // ==========================================

  const totalPages = Math.ceil(sortedCollaborations.length / PAGE_SIZE);

  const safeCurrentPage = Math.min(currentPage, Math.max(totalPages, 1));

  const paginatedCollaborations = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * PAGE_SIZE;

    return sortedCollaborations.slice(startIndex, startIndex + PAGE_SIZE);
  }, [sortedCollaborations, safeCurrentPage]);

  const startItem =
    sortedCollaborations.length === 0
      ? 0
      : (safeCurrentPage - 1) * PAGE_SIZE + 1;

  const endItem = Math.min(
    safeCurrentPage * PAGE_SIZE,
    sortedCollaborations.length,
  );

  // ==========================================
  // DASHBOARD STATISTICS
  // ==========================================

  const stats = useMemo(() => {
    const total = collaborationsWithStatus.length;

    const completed = collaborationsWithStatus.filter(
      (item) => item.status === "completed",
    ).length;

    const inProgress = collaborationsWithStatus.filter(
      (item) => item.status === "in_progress",
    ).length;

    const notStarted = collaborationsWithStatus.filter(
      (item) => item.status === "not_started",
    ).length;

    const totalVideos = collaborationsWithStatus.reduce(
      (sum, item) => sum + (Number(item.sow_count) || 0),
      0,
    );

    const completedVideos = collaborationsWithStatus.reduce((sum, item) => {
      return sum + getProgress(item).completed;
    }, 0);

    return {
      total,
      completed,
      inProgress,
      notStarted,
      totalVideos,
      completedVideos,
    };
  }, [collaborationsWithStatus]);

  // ==========================================
  // FORM HANDLERS
  // ==========================================

  const updateForm = (key, value) => {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const openAddModal = () => {
    setForm(EMPTY_FORM);
    setFormError("");
    setShowAddModal(true);
  };

  const closeAddModal = () => {
    if (saving) return;

    setShowAddModal(false);
    setFormError("");
  };

  // ==========================================
  // CSV IMPORT
  // ==========================================

  const downloadExcelTemplate = () => {
    const workbook = XLSX.utils.book_new();

    // 1. Collaboration Data
    const collaborationData = [
      ["product_name", "collaboration_type", "sow_count", "deadline", "notes"],
      ["Produk A", "barter_product", 2, "2027-01-15", "2 video review"],
      ["Produk B", "paid", 3, "2027-01-20", "3 video deliverables"],
      ["Produk C", "barter_product", 1, "2027-01-25", "1 video review"],
    ];

    const collaborationSheet = XLSX.utils.aoa_to_sheet(collaborationData);

    const instructionsDataEN = [
      ["BRAND COLLABORATION IMPORT TEMPLATE"],
      [""],
      ["HOW TO USE"],
      ["1. Open the Collaborations sheet and fill in your data."],
      ["2. Remove the example rows if you do not need them."],
      ["3. Keep the column headers unchanged."],
      ["4. In Excel, choose File > Save As > CSV UTF-8 (Comma delimited)."],
      ["5. Upload the exported .csv file to FESS STUDIO."],
      [""],
      ["COLUMN GUIDE"],
      ["Column", "Description", "Required", "Example"],
      ["product_name", "Product or campaign name", "Yes", "Product A"],
      [
        "collaboration_type",
        "Type of collaboration",
        "Yes",
        "paid / barter_product",
      ],
      ["sow_count", "Number of video deliverables (1-100)", "Yes", "2"],
      ["deadline", "Deadline in YYYY-MM-DD format", "No", "2027-01-15"],
      ["notes", "Additional notes or requirements", "No", "2 video reviews"],
      [""],
      ["IMPORTANT NOTES"],
      ["- collaboration_type must be paid or barter_product."],
      ["- sow_count must be a whole number between 1 and 100."],
      ["- deadline is optional. If provided, use YYYY-MM-DD."],
      ["- Duplicate product names are skipped during import."],
      ["- Do not rename, remove, or reorder the column headers."],
    ];

    const instructionsDataID = [
      ["TEMPLATE IMPOR KOLABORASI BRAND"],
      [""],
      ["CARA PENGGUNAAN"],
      ["1. Buka sheet Collaborations dan isi data kolaborasi kamu."],
      ["2. Hapus baris contoh jika tidak diperlukan."],
      ["3. Jangan mengubah nama atau urutan header kolom."],
      ["4. Di Excel, pilih File > Save As > CSV UTF-8 (Comma delimited)."],
      ["5. Unggah file .csv yang sudah diekspor ke FESS STUDIO."],
      [""],
      ["PANDUAN KOLOM"],
      ["Kolom", "Deskripsi", "Wajib Diisi", "Contoh"],
      ["product_name", "Nama produk atau kampanye", "Ya", "Produk A"],
      ["collaboration_type", "Jenis kolaborasi", "Ya", "paid / barter_product"],
      ["sow_count", "Jumlah video yang harus dibuat (1-100)", "Ya", "2"],
      [
        "deadline",
        "Batas waktu dalam format YYYY-MM-DD",
        "Tidak",
        "2027-01-15",
      ],
      ["notes", "Catatan atau persyaratan tambahan", "Tidak", "2 video review"],
      [""],
      ["CATATAN PENTING"],
      ["- collaboration_type harus berupa paid atau barter_product."],
      ["- sow_count harus berupa angka bulat antara 1 hingga 100."],
      ["- deadline bersifat opsional. Jika diisi, gunakan format YYYY-MM-DD."],
      ["- Data dengan nama produk yang duplikat akan dilewati saat impor."],
      [
        "- Jangan mengubah nama, menghapus, atau mengurutkan ulang header kolom.",
      ],
    ];

    // 4. Create Worksheets
    const instructionsSheetEN = XLSX.utils.aoa_to_sheet(instructionsDataEN);
    const instructionsSheetID = XLSX.utils.aoa_to_sheet(instructionsDataID);

    instructionsSheetEN["!cols"] = [
      { wch: 27 },
      { wch: 48 },
      { wch: 14 },
      { wch: 30 },
    ];

    instructionsSheetID["!cols"] = [
      { wch: 27 },
      { wch: 48 },
      { wch: 14 },
      { wch: 30 },
    ];

    // 5. Append Worksheets
    XLSX.utils.book_append_sheet(
      workbook,
      collaborationSheet,
      "Collaborations",
    );
    XLSX.utils.book_append_sheet(
      workbook,
      instructionsSheetEN,
      "Instructions (EN)",
    );
    XLSX.utils.book_append_sheet(workbook, instructionsSheetID, "Panduan (ID)");

    // 6. Download
    XLSX.writeFile(workbook, "brand-collaboration-template.xlsx");
  };

  const handleCSVFile = async (event) => {
    const file = event.target.files?.[0];
    setImportFile(null);
    setImportPreview([]);
    setImportError("");
    setImportResult(null);

    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setImportError("Please select a CSV file.");
      event.target.value = "";
      return;
    }

    try {
      const rows = parseCSV(await file.text());
      const existingNames = new Set(
        collaborations.map((item) => normalizeProductName(item.product_name)),
      );
      const seenNames = new Set();

      const preview = rows.map((item) => {
        const normalizedName = normalizeProductName(item.product_name);
        let issue = "";

        if (!item.product_name.trim()) {
          issue = "Product name is required";
        } else if (
          !["paid", "barter_product"].includes(item.collaboration_type)
        ) {
          issue = "Invalid collaboration type";
        } else if (
          !Number.isInteger(item.sow_count) ||
          item.sow_count < 1 ||
          item.sow_count > 100
        ) {
          issue = "SOW must be between 1 and 100";
        } else if (!isValidCSVDate(item.deadline)) {
          issue = "Deadline must be a valid YYYY-MM-DD date";
        } else if (existingNames.has(normalizedName)) {
          issue = "Already exists in workspace";
        } else if (seenNames.has(normalizedName)) {
          issue = "Duplicate in this CSV file";
        }

        if (!issue && normalizedName) seenNames.add(normalizedName);
        return { ...item, issue, valid: !issue };
      });

      setImportFile(file);
      setImportPreview(preview);
    } catch (err) {
      setImportError(err.message || "Unable to read CSV file.");
    } finally {
      event.target.value = "";
    }
  };

  const handleImportCSV = async () => {
    const validRows = importPreview.filter((item) => item.valid);
    if (!validRows.length) {
      setImportError("There are no valid rows to import.");
      return;
    }

    setImporting(true);
    setImportError("");
    setImportResult(null);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) throw new Error("Please sign in again.");

      // Recheck names from Supabase immediately before inserting.
      const { data: latestRows, error: latestError } = await supabase
        .from("collaborations")
        .select("product_name");

      if (latestError) throw latestError;

      const latestNames = new Set(
        (latestRows || []).map((item) =>
          normalizeProductName(item.product_name),
        ),
      );

      const rowsToInsert = validRows.filter(
        (item) => !latestNames.has(normalizeProductName(item.product_name)),
      );

      const newlySkipped = validRows.length - rowsToInsert.length;

      if (!rowsToInsert.length) {
        setImportResult({ imported: 0, skipped: importPreview.length });
        return;
      }

      const nextSortOrder =
        Math.max(
          0,
          ...collaborations.map((item) => Number(item.sort_order) || 0),
        ) + 1;

      const payload = rowsToInsert.map((item, index) => ({
        user_id: user.id,
        product_name: item.product_name.trim(),
        collaboration_type: item.collaboration_type,
        sow_count: item.sow_count,
        deadline: item.deadline || null,
        notes: item.notes || null,
        status: "not_started",
        sort_order: nextSortOrder + index,
      }));

      const { data, error: insertError } = await supabase
        .from("collaborations")
        .insert(payload)
        .select();

      if (insertError) throw insertError;

      const insertedCollaborations = data || [];

      const deliverableRows = insertedCollaborations.flatMap((item) =>
        Array.from({ length: Number(item.sow_count) }, (_, index) => ({
          collaboration_id: item.id,
          video_number: index + 1,
          status: "not_started",
        })),
      );

      const { error: deliverableError } = await supabase
        .from("collaboration_deliverables")
        .insert(deliverableRows);

      if (deliverableError) {
        const { error: rollbackError } = await supabase
          .from("collaborations")
          .delete()
          .in(
            "id",
            insertedCollaborations.map((item) => item.id),
          );
        if (rollbackError) {
          console.error("CSV import rollback failed:", rollbackError);
        }
        throw deliverableError;
      }

      setImportResult({
        imported: insertedCollaborations.length,
        skipped: importPreview.length - insertedCollaborations.length,
        newlySkipped,
      });
      await fetchCollaborations();
    } catch (err) {
      console.error("CSV import failed:", err);
      setImportError(err.message || "Failed to import CSV.");
    } finally {
      setImporting(false);
    }
  };

  const closeImportModal = () => {
    if (importing) return;
    setShowImportModal(false);
    setImportFile(null);
    setImportPreview([]);
    setImportError("");
    setImportResult(null);
  };

  // ==========================================
  // CREATE COLLABORATION
  // ==========================================

  const handleCreateCollaboration = async (event) => {
    event.preventDefault();

    if (!form.product_name.trim()) {
      setFormError("Product name is required.");
      return;
    }

    const sowCount = Number(form.sow_count);

    if (!Number.isInteger(sowCount) || sowCount < 1 || sowCount > 100) {
      setFormError("SOW must be between 1 and 100 videos.");
      return;
    }

    setSaving(true);
    setFormError("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) throw new Error("Please sign in again.");

      const nextSortOrder =
        Math.max(
          0,
          ...collaborations.map((item) => Number(item.sort_order) || 0),
        ) + 1;

      const { data: collaboration, error: insertError } = await supabase
        .from("collaborations")
        .insert({
          user_id: user.id,
          product_name: form.product_name.trim(),
          collaboration_type: form.collaboration_type,
          sow_count: sowCount,
          deadline: form.deadline || null,
          notes: form.notes.trim() || null,
          status: "not_started",
          sort_order: nextSortOrder,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      const videoRows = Array.from({ length: sowCount }, (_, index) => ({
        collaboration_id: collaboration.id,
        video_number: index + 1,
        status: "not_started",
      }));

      const { error: deliverableError } = await supabase
        .from("collaboration_deliverables")
        .insert(videoRows);

      if (deliverableError) {
        await supabase
          .from("collaborations")
          .delete()
          .eq("id", collaboration.id);

        throw deliverableError;
      }

      setShowAddModal(false);
      setForm(EMPTY_FORM);
      setCurrentPage(1);

      await fetchCollaborations();
    } catch (err) {
      console.error("Error creating collaboration:", err);
      setFormError(err.message || "Failed to create collaboration.");
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // OPEN COLLABORATION DETAIL
  // ==========================================

  const openDetailModal = async (collaboration) => {
    setSelectedCollaboration(collaboration);
    setShowDetailModal(true);
    setDetailLoading(true);
    setDetailError("");
    setDetailSuccess("");

    try {
      const { data, error: fetchError } = await supabase
        .from("collaboration_deliverables")
        .select("*")
        .eq("collaboration_id", collaboration.id)
        .order("video_number", { ascending: true });

      if (fetchError) throw fetchError;

      setDeliverables(data || []);
    } catch (err) {
      console.error("Error fetching deliverables:", err);
      setDetailError(err.message || "Failed to load video checklist.");
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetailModal = () => {
    if (detailSaving) return;

    setShowDetailModal(false);
    setSelectedCollaboration(null);
    setDeliverables([]);
    setDetailError("");
    setDetailSuccess("");
  };

  // ==========================================
  // UPDATE DELIVERABLE
  // ==========================================

  const updateDeliverable = (id, key, value) => {
    setDeliverables((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [key]: value } : item)),
    );
  };

  // ==========================================
  // SAVE COLLABORATION DETAIL
  // ==========================================

  const handleSaveDetail = async (event) => {
    event.preventDefault();

    if (!selectedCollaboration) return;

    setDetailSaving(true);
    setDetailError("");
    setDetailSuccess("");

    try {
      const { error: parentError } = await supabase
        .from("collaborations")
        .update({
          product_name: selectedCollaboration.product_name.trim(),
          collaboration_type: selectedCollaboration.collaboration_type,
          deadline: selectedCollaboration.deadline || null,
          notes: selectedCollaboration.notes?.trim() || null,
        })
        .eq("id", selectedCollaboration.id);

      if (parentError) throw parentError;

      for (const item of deliverables) {
        const { error: deliverableError } = await supabase
          .from("collaboration_deliverables")
          .update({
            status: item.status,
            deadline: item.deadline || null,
            post_url: item.post_url?.trim() || null,
            notes: item.notes?.trim() || null,
            title: item.title?.trim() || null,
          })
          .eq("id", item.id);

        if (deliverableError) throw deliverableError;
      }

      const collaborationStatus = getCollaborationStatus(deliverables);

      const { error: statusError } = await supabase
        .from("collaborations")
        .update({
          status: collaborationStatus,
        })
        .eq("id", selectedCollaboration.id);

      if (statusError) throw statusError;

      setDetailSuccess("Collaboration updated successfully.");

      await fetchCollaborations();
    } catch (err) {
      console.error("Error updating collaboration:", err);
      setDetailError(err.message || "Failed to update collaboration.");
    } finally {
      setDetailSaving(false);
    }
  };

  // ==========================================
  // DELETE COLLABORATION
  // ==========================================

  const handleDeleteCollaboration = async () => {
    if (!selectedCollaboration) return;

    const confirmed = window.confirm(
      `Delete "${selectedCollaboration.product_name}"? This will also delete its video checklist.`,
    );

    if (!confirmed) return;

    setDetailSaving(true);
    setDetailError("");

    try {
      const { error: deleteError } = await supabase
        .from("collaborations")
        .delete()
        .eq("id", selectedCollaboration.id);

      if (deleteError) throw deleteError;

      setShowDetailModal(false);
      setSelectedCollaboration(null);
      setDeliverables([]);

      await fetchCollaborations();
    } catch (err) {
      console.error("Error deleting collaboration:", err);
      setDetailError(err.message || "Failed to delete collaboration.");
    } finally {
      setDetailSaving(false);
    }
  };

  // ==========================================
  // DETAIL PROGRESS
  // ==========================================

  const detailProgress = useMemo(() => {
    const completed = deliverables.filter(
      (item) => item.status === "published",
    ).length;

    const total = Number(selectedCollaboration?.sow_count) || 0;

    return {
      completed,
      total,
      percentage: total ? Math.min((completed / total) * 100, 100) : 0,
    };
  }, [deliverables, selectedCollaboration]);

  // ==========================================
  // INITIAL LOADING
  // ==========================================

  if (loading) {
    return (
      <main className={`collaboration-loading ${themeClass}`}>
        <span className="collaboration-spinner" />
        <span>LOADING COLLABORATIONS</span>
      </main>
    );
  }

  // ==========================================
  // MAIN PAGE
  // ==========================================

  return (
    <main className={`brand-collaboration ${themeClass}`}>
      <div className="collaboration-header collaboration-animate collaboration-animate--1">
        <div>
          <div className="collaboration-eyebrow dashboard-breadcrumb">
            <span>{pageSection}</span>
            <span className="dashboard-breadcrumb__separator">/</span>
            <strong>{pageTitle.toUpperCase()}</strong>
          </div>

          <h1>
            Brand Collaboration<span>.</span>
          </h1>

          <p>Manage your brand partnerships and content deliverables.</p>
        </div>

        <div className="collaboration-header-actions">
          <button
            type="button"
            className="collaboration-import-button"
            onClick={() => {
              setImportError("");
              setImportResult(null);
              setShowImportModal(true);
            }}
          >
            <FiUpload />
            <span>Import CSV</span>
          </button>

          <button
            type="button"
            className="collaboration-add-button"
            onClick={openAddModal}
          >
            <FiPlus />
            <span>Add Collaboration</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="collaboration-alert collaboration-alert--error">
          {error}

          <button type="button" onClick={() => fetchCollaborations()}>
            Try again
          </button>
        </div>
      )}

      {/* STATISTICS */}

      <section className="collaboration-stats collaboration-animate collaboration-animate--2">
        <article className="collaboration-stat-card">
          <div className="collaboration-stat-top">
            <span>Total Collaboration</span>
            <FiPackage />
          </div>

          <strong>{stats.total}</strong>
          <small>All partnerships</small>
        </article>

        <article className="collaboration-stat-card">
          <div className="collaboration-stat-top">
            <span>Completed</span>
            <FiCheck />
          </div>

          <strong>{stats.completed}</strong>
          <small>Finished collaborations</small>
        </article>

        <article className="collaboration-stat-card">
          <div className="collaboration-stat-top">
            <span>In Progress</span>
            <FiClock />
          </div>

          <strong>{stats.inProgress}</strong>
          <small>Currently working on</small>
        </article>

        <article className="collaboration-stat-card">
          <div className="collaboration-stat-top">
            <span>Total Deliverables</span>
            <FiVideo />
          </div>

          <strong>{stats.totalVideos}</strong>
          <small>{stats.completedVideos} videos published</small>
        </article>
      </section>

      {/* COLLABORATION LIST */}

      <section className="collaboration-list-section collaboration-animate collaboration-animate--3">
        <div className="collaboration-list-heading">
          <div>
            <span className="collaboration-eyebrow-2">WORKSPACE</span>
            <h2>All Collaborations</h2>
            <p>Track and manage every brand partnership.</p>
          </div>

          <button
            type="button"
            className="collaboration-refresh-button"
            onClick={() => fetchCollaborations()}
            disabled={refreshing}
            aria-label="Refresh collaborations"
          >
            <FiRefreshCw className={refreshing ? "is-spinning" : ""} />
          </button>
        </div>

        {/* TOOLBAR */}

        <div className="collaboration-toolbar">
          <div className="collaboration-search">
            <FiSearch />

            <input
              type="search"
              placeholder="Search product..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setCurrentPage(1);
              }}
            />

            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setCurrentPage(1);
                }}
                aria-label="Clear search"
              >
                <FiX />
              </button>
            )}
          </div>

          <div className="collaboration-toolbar-controls">
            <label className="collaboration-filter collaboration-sort">
              <span>Sort:</span>

              <select
                value={sortBy}
                onChange={(event) => {
                  setSortBy(event.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Sort collaborations"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="collaboration-filters">
              <label className="collaboration-filter">
                <FiFilter />

                <select
                  value={typeFilter}
                  onChange={(event) => {
                    setTypeFilter(event.target.value);
                    setCurrentPage(1);
                  }}
                  aria-label="Filter by type"
                >
                  <option value="all">All Types</option>

                  {TYPE_OPTIONS.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="collaboration-filter">
                <select
                  value={statusFilter}
                  onChange={(event) => {
                    setStatusFilter(event.target.value);
                    setCurrentPage(1);
                  }}
                  aria-label="Filter by status"
                >
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status.value} value={status.value}>
                      {status.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        </div>

        {/* TABLE */}

        <div className="collaboration-table-wrap">
          <table className="collaboration-table">
            <thead>
              <tr>
                <th>PRODUCT</th>
                <th>STATUS</th>
                <th>SOW</th>
                <th>TYPE</th>
                <th>PROGRESS</th>
                <th>DEADLINE</th>
                <th />
              </tr>
            </thead>

            <tbody>
              {paginatedCollaborations.map((item) => {
                const progress = getProgress(item);

                return (
                  <tr
                    key={item.id}
                    onClick={() => openDetailModal(item)}
                    className="collaboration-table-row"
                  >
                    <td>
                      <div className="collaboration-product-cell">
                        <strong>{item.product_name}</strong>
                      </div>
                    </td>

                    <td>
                      <span
                        className={`collaboration-status collaboration-status--${item.status}`}
                      >
                        <i />
                        {getStatusLabel(item.status)}
                      </span>
                    </td>

                    <td>
                      <span className="collaboration-sow">
                        {item.sow_count} VT
                      </span>
                    </td>

                    <td>
                      <span className="collaboration-type-label">
                        {getTypeLabel(item.collaboration_type)}
                      </span>
                    </td>

                    <td>
                      <div className="collaboration-progress-cell">
                        <div className="collaboration-progress-track">
                          <span
                            style={{
                              width: `${progress.percentage}%`,
                            }}
                          />
                        </div>

                        <small>
                          {progress.completed}/{progress.total}
                        </small>
                      </div>
                    </td>

                    <td>
                      <span className="collaboration-deadline">
                        {item.deadline ? (
                          <>
                            <FiCalendar />
                            {formatDate(item.deadline)}
                          </>
                        ) : (
                          "—"
                        )}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="collaboration-row-action"
                        aria-label={`View ${item.product_name}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          openDetailModal(item);
                        }}
                      >
                        <FiArrowUpRight />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {sortedCollaborations.length === 0 && (
            <div className="collaboration-empty">
              <div className="collaboration-empty-icon">
                <FiPackage />
              </div>

              <strong>No collaborations found</strong>

              <p>
                {collaborations.length === 0
                  ? "Start by adding your first brand collaboration."
                  : "Try changing your search or filters."}
              </p>

              {collaborations.length === 0 && (
                <button type="button" onClick={openAddModal}>
                  <FiPlus />
                  Add Collaboration
                </button>
              )}
            </div>
          )}
        </div>

        {/* PAGINATION */}

        {totalPages > 1 && (
          <div className="collaboration-pagination">
            <button
              type="button"
              className="collaboration-pagination-arrow"
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              disabled={safeCurrentPage === 1}
              aria-label="Previous page"
            >
              <FiChevronLeft />
              <span>Prev</span>
            </button>

            <span className="collaboration-pagination-info">
              <strong>{safeCurrentPage}</strong>
              <span>/ {totalPages}</span>
            </span>

            <button
              type="button"
              className="collaboration-pagination-arrow"
              onClick={() =>
                setCurrentPage((prev) => Math.min(prev + 1, totalPages))
              }
              disabled={safeCurrentPage === totalPages || totalPages === 0}
              aria-label="Next page"
            >
              <span>Next</span>
              <FiChevronRight />
            </button>
          </div>
        )}

        {/* LIST FOOTER */}

        <div className="collaboration-list-footer">
          <span>
            Showing {startItem}–{endItem} of {sortedCollaborations.length}{" "}
            collaborations
          </span>

          <span>
            Sorted by{" "}
            {SORT_OPTIONS.find((option) => option.value === sortBy)?.label}
          </span>
        </div>
      </section>

      {/* ADD COLLABORATION MODAL */}

      {showAddModal && (
        <div
          className="collaboration-modal-backdrop"
          onMouseDown={closeAddModal}
        >
          <section
            className="collaboration-modal collaboration-modal--add"
            onMouseDown={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-collaboration-title"
          >
            <div className="collaboration-modal-header">
              <div>
                <span className="collaboration-eyebrow">NEW PARTNERSHIP</span>

                <h2 id="add-collaboration-title">Add Collaboration</h2>

                <p>Create a new brand collaboration record.</p>
              </div>

              <button
                type="button"
                className="collaboration-modal-close"
                onClick={closeAddModal}
                disabled={saving}
                aria-label="Close"
              >
                <FiX />
              </button>
            </div>

            <form onSubmit={handleCreateCollaboration}>
              <div className="collaboration-form-grid">
                <label className="collaboration-form-field collaboration-form-field--full">
                  <span>Product Name *</span>

                  <input
                    type="text"
                    value={form.product_name}
                    onChange={(event) =>
                      updateForm("product_name", event.target.value)
                    }
                    placeholder="e.g. Product XYZ"
                    required
                  />
                </label>

                <label className="collaboration-form-field">
                  <span>Collaboration Type *</span>

                  <select
                    value={form.collaboration_type}
                    onChange={(event) =>
                      updateForm("collaboration_type", event.target.value)
                    }
                  >
                    {TYPE_OPTIONS.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="collaboration-form-field">
                  <span>SOW / Total Videos *</span>

                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={form.sow_count}
                    onChange={(event) =>
                      updateForm("sow_count", event.target.value)
                    }
                    required
                  />
                </label>

                <label className="collaboration-form-field">
                  <span>Overall Deadline</span>

                  <div className="collaboration-date-control">
                    <input
                      type="date"
                      value={form.deadline}
                      onChange={(event) =>
                        updateForm("deadline", event.target.value)
                      }
                    />

                    {form.deadline && (
                      <button
                        type="button"
                        onClick={() => updateForm("deadline", "")}
                        aria-label="Reset deadline"
                      >
                        <FiX />
                      </button>
                    )}
                  </div>
                </label>

                <label className="collaboration-form-field collaboration-form-field--full">
                  <span>Notes</span>

                  <textarea
                    rows="3"
                    value={form.notes}
                    onChange={(event) =>
                      updateForm("notes", event.target.value)
                    }
                    placeholder="Brief, requirements, or additional notes..."
                  />
                </label>
              </div>

              {formError && (
                <p className="collaboration-form-error">{formError}</p>
              )}

              <div className="collaboration-modal-actions">
                <button
                  type="button"
                  className="collaboration-button collaboration-button--secondary"
                  onClick={closeAddModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="collaboration-button collaboration-button--primary"
                  disabled={saving}
                >
                  {saving ? (
                    "Creating..."
                  ) : (
                    <>
                      <FiPlus />
                      Create Collaboration
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* IMPORT CSV MODAL */}

      {showImportModal && (
        <div
          className="collaboration-modal-backdrop"
          onMouseDown={closeImportModal}
        >
          <section
            className="collaboration-modal collaboration-modal--import"
            onMouseDown={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-csv-title"
          >
            <div className="collaboration-modal-header">
              <div>
                <span className="collaboration-eyebrow">BULK IMPORT</span>
                <h2 id="import-csv-title">Import Collaborations</h2>
                <p>Import multiple collaborations using a CSV file.</p>
              </div>

              <button
                type="button"
                className="collaboration-modal-close"
                onClick={closeImportModal}
                disabled={importing}
                aria-label="Close"
              >
                <FiX />
              </button>
            </div>

            <div className="collaboration-import-content">
              <div className="collaboration-import-guide">
                <h3>How to import</h3>
                <ol>
                  <li>Download the Excel template below.</li>
                  <li>
                    Fill in your collaboration details in the Collaborations
                    sheet.
                  </li>
                  <li>In Excel, choose Save As and select CSV UTF-8.</li>
                  <li>Upload the exported CSV file and review the preview.</li>
                  <li>Import the valid rows.</li>
                </ol>

                <button
                  type="button"
                  className="collaboration-button collaboration-button--secondary"
                  onClick={downloadExcelTemplate}
                >
                  <FiDownload />
                  Download Excel Template
                </button>
              </div>

              <div className="collaboration-import-format">
                <h3>CSV Export Format</h3>
                <p>
                  After filling the Excel template, export it as CSV UTF-8. Keep
                  these exact column names in the first row:
                </p>
                <div className="collaboration-import-columns">
                  <code>product_name</code>
                  <code>collaboration_type</code>
                  <code>sow_count</code>
                  <code>deadline</code>
                  <code>notes</code>
                </div>
                <p className="collaboration-import-hint">
                  Type must be <strong>paid</strong> or{" "}
                  <strong>barter_product</strong>. SOW must be between 1 and
                  100. Deadline is optional and uses YYYY-MM-DD. Duplicate
                  product names are skipped.
                </p>
              </div>

              <label className="collaboration-import-upload">
                <FiUpload />
                <strong>
                  {importFile ? importFile.name : "Choose CSV File"}
                </strong>
                <span>
                  Upload the .csv file exported from your Excel template
                </span>
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleCSVFile}
                  disabled={importing}
                />
              </label>

              {importPreview.length > 0 && (
                <div className="collaboration-import-preview">
                  <div className="collaboration-import-preview-heading">
                    <h3>Import Preview</h3>
                    <span>
                      {importPreview.filter((item) => item.valid).length} valid
                      / {importPreview.length} total
                    </span>
                  </div>

                  <div className="collaboration-import-table-wrap">
                    <table className="collaboration-import-table">
                      <thead>
                        <tr>
                          <th>PRODUCT</th>
                          <th>SOW</th>
                          <th>TYPE</th>
                          <th>RESULT</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importPreview.map((item) => (
                          <tr key={item.rowNumber}>
                            <td>{item.product_name || "—"}</td>
                            <td>{item.sow_count || "—"}</td>
                            <td>{item.collaboration_type}</td>
                            <td>
                              {item.valid ? (
                                <span className="collaboration-import-valid">
                                  <FiCheck /> Ready
                                </span>
                              ) : (
                                <span
                                  className="collaboration-import-invalid"
                                  title={item.issue}
                                >
                                  <FiX /> {item.issue}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="collaboration-import-hint">
                    Duplicate and invalid rows will not be saved to Supabase.
                  </p>
                </div>
              )}

              {importError && (
                <p className="collaboration-form-error">{importError}</p>
              )}

              {importResult && (
                <p className="collaboration-form-success">
                  Imported {importResult.imported} collaborations.{" "}
                  {importResult.skipped} rows skipped.
                </p>
              )}
            </div>

            <div className="collaboration-modal-actions">
              <button
                type="button"
                className="collaboration-button collaboration-button--secondary"
                onClick={closeImportModal}
                disabled={importing}
              >
                {importResult ? "Done" : "Cancel"}
              </button>

              {!importResult && (
                <button
                  type="button"
                  className="collaboration-button collaboration-button--primary"
                  onClick={handleImportCSV}
                  disabled={
                    importing || !importPreview.some((item) => item.valid)
                  }
                >
                  <FiUpload />
                  {importing ? "Importing..." : "Import Valid Rows"}
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {/* COLLABORATION DETAIL MODAL */}

      {showDetailModal && selectedCollaboration && (
        <div
          className="collaboration-modal-backdrop"
          onMouseDown={closeDetailModal}
        >
          <section
            className="collaboration-modal collaboration-modal--detail"
            onMouseDown={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="collaboration-detail-title"
          >
            <div className="collaboration-modal-header">
              <div>
                <span className="collaboration-eyebrow">
                  COLLABORATION DETAILS
                </span>

                <h2 id="collaboration-detail-title">
                  {selectedCollaboration.product_name}
                </h2>

                <p>{getTypeLabel(selectedCollaboration.collaboration_type)}</p>
              </div>

              <button
                type="button"
                className="collaboration-modal-close"
                onClick={closeDetailModal}
                disabled={detailSaving}
                aria-label="Close"
              >
                <FiX />
              </button>
            </div>

            {detailLoading ? (
              <div className="collaboration-detail-loading">
                <span className="collaboration-spinner" />
                <span>LOADING DETAILS</span>
              </div>
            ) : (
              <form onSubmit={handleSaveDetail}>
                {/* DETAIL PROGRESS */}

                <div className="collaboration-detail-progress">
                  <div className="collaboration-detail-progress-heading">
                    <div>
                      <span>CONTENT PROGRESS</span>

                      <strong>
                        {detailProgress.completed}/{detailProgress.total} Videos
                      </strong>
                    </div>

                    <strong>{Math.round(detailProgress.percentage)}%</strong>
                  </div>

                  <div className="collaboration-progress-track collaboration-progress-track--large">
                    <span
                      style={{
                        width: `${detailProgress.percentage}%`,
                      }}
                    />
                  </div>
                </div>

                {/* COLLABORATION INFORMATION */}

                <div className="collaboration-detail-section">
                  <div className="collaboration-detail-section-heading">
                    <h3>Collaboration Information</h3>
                  </div>

                  <div className="collaboration-form-grid">
                    <label className="collaboration-form-field collaboration-form-field--full">
                      <span>Product Name</span>

                      <input
                        type="text"
                        value={selectedCollaboration.product_name}
                        onChange={(event) =>
                          setSelectedCollaboration((prev) => ({
                            ...prev,
                            product_name: event.target.value,
                          }))
                        }
                        required
                      />
                    </label>

                    <label className="collaboration-form-field">
                      <span>Collaboration Type</span>

                      <select
                        value={selectedCollaboration.collaboration_type}
                        onChange={(event) =>
                          setSelectedCollaboration((prev) => ({
                            ...prev,
                            collaboration_type: event.target.value,
                          }))
                        }
                      >
                        {TYPE_OPTIONS.map((type) => (
                          <option key={type.value} value={type.value}>
                            {type.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="collaboration-form-field">
                      <span>Overall Deadline</span>

                      <input
                        type="date"
                        value={selectedCollaboration.deadline || ""}
                        onChange={(event) =>
                          setSelectedCollaboration((prev) => ({
                            ...prev,
                            deadline: event.target.value,
                          }))
                        }
                      />
                    </label>

                    <label className="collaboration-form-field collaboration-form-field--full">
                      <span>General Notes</span>

                      <textarea
                        rows="3"
                        value={selectedCollaboration.notes || ""}
                        onChange={(event) =>
                          setSelectedCollaboration((prev) => ({
                            ...prev,
                            notes: event.target.value,
                          }))
                        }
                        placeholder="Brief and additional requirements..."
                      />
                    </label>
                  </div>
                </div>

                {/* CONTENT CHECKLIST */}

                <div className="collaboration-detail-section">
                  <div className="collaboration-detail-section-heading">
                    <div>
                      <h3>Content Checklist</h3>
                      <p>Track your video deliverables.</p>
                    </div>

                    <span className="collaboration-video-count">
                      {deliverables.length} VIDEOS
                    </span>
                  </div>

                  {(() => {
                    const completedCount = deliverables.filter(
                      (item) => item.status === "published",
                    ).length;

                    const progress = deliverables.length
                      ? Math.round((completedCount / deliverables.length) * 100)
                      : 0;

                    return (
                      <>
                        <div className="collaboration-checklist-progress">
                          <div className="collaboration-checklist-progress-info">
                            <span>
                              {completedCount} of {deliverables.length}{" "}
                              published
                            </span>

                            <strong>{progress}%</strong>
                          </div>

                          <div className="collaboration-checklist-progress-track">
                            <div
                              className="collaboration-checklist-progress-fill"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>

                        <div className="collaboration-compact-list">
                          {deliverables.map((item) => (
                            <article
                              className={`collaboration-compact-item collaboration-compact-item--${item.status || "not_started"}`}
                              key={item.id}
                            >
                              <div className="collaboration-compact-row">
                                <div className="collaboration-compact-title">
                                  <strong>Video {item.video_number}</strong>

                                  <small>
                                    {getDeliverableStatusLabel(
                                      item.status || "not_started",
                                    )}
                                  </small>
                                </div>

                                <select
                                  className={`collaboration-deliverable-status collaboration-deliverable-status--${item.status || "not_started"}`}
                                  value={item.status || "not_started"}
                                  onChange={(event) =>
                                    updateDeliverable(
                                      item.id,
                                      "status",
                                      event.target.value,
                                    )
                                  }
                                  aria-label={`Status Video ${item.video_number}`}
                                >
                                  {DELIVERABLE_STATUS_OPTIONS.map((option) => (
                                    <option
                                      key={option.value}
                                      value={option.value}
                                    >
                                      {option.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </article>
                          ))}
                        </div>
                      </>
                    );
                  })()}
                </div>

                {/* DETAIL FEEDBACK */}

                {detailError && (
                  <p className="collaboration-form-error">{detailError}</p>
                )}

                {detailSuccess && (
                  <p className="collaboration-form-success">{detailSuccess}</p>
                )}

                {/* DETAIL ACTIONS */}

                <div className="collaboration-modal-actions collaboration-modal-actions--detail">
                  <button
                    type="button"
                    className="collaboration-delete-button"
                    onClick={handleDeleteCollaboration}
                    disabled={detailSaving}
                  >
                    <FiTrash2 />
                    Delete
                  </button>

                  <div>
                    <button
                      type="button"
                      className="collaboration-button collaboration-button--secondary"
                      onClick={closeDetailModal}
                      disabled={detailSaving}
                    >
                      Close
                    </button>

                    <button
                      type="submit"
                      className="collaboration-button collaboration-button--primary"
                      disabled={detailSaving}
                    >
                      <FiSave />
                      {detailSaving ? "Saving..." : "Save Changes"}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

export default BrandCollaboration;
