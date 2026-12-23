import { useEffect, useRef, useState } from "react";
import { Loader2, Save, X } from "lucide-react";
import api from "../../services/api.js";
import { getApiErrorMessage } from "../../utils/formatters.js";

const CATEGORY_OPTIONS = [
  { value: "base", label: "Base" },
  { value: "sauce", label: "Sauce" },
  { value: "cheese", label: "Cheese" },
  { value: "vegetable", label: "Vegetable" },
];

const FIELD_KEYS = new Set([
  "name",
  "category",
  "stock",
  "lowStockThreshold",
  "price",
  "description",
  "available",
]);

function emptyForm() {
  return {
    name: "",
    category: "base",
    stock: "0",
    lowStockThreshold: "20",
    price: "",
    description: "",
    available: true,
  };
}

function formFromItem(item) {
  if (!item) {
    return emptyForm();
  }
  return {
    name: item.name ?? "",
    category: item.category ?? "base",
    stock: String(item.stock ?? 0),
    lowStockThreshold: String(item.lowStockThreshold ?? 20),
    price: String(item.price ?? ""),
    description: item.description ?? "",
    available: item.available !== false,
  };
}

function parseErrorResponse(err) {
  const status = err?.response?.status;
  const data = err?.response?.data;
  const fieldErrors = {};
  let formError = "";

  if (Array.isArray(data?.errors)) {
    for (const entry of data.errors) {
      const field = typeof entry?.field === "string" ? entry.field : "";
      const message =
        typeof entry?.message === "string" ? entry.message.trim() : "";
      if (!message) continue;
      if (FIELD_KEYS.has(field)) {
        if (!fieldErrors[field]) fieldErrors[field] = message;
      } else if (!formError && field !== "body" && field !== "") {
        formError = message;
      } else if (!formError) {
        formError = message;
      }
    }
  }

  if (!formError) {
    if (status === 409) {
      formError =
        typeof data?.message === "string" && data.message.trim()
          ? data.message.trim()
          : "An ingredient with this name already exists in that category.";
    } else {
      formError = getApiErrorMessage(
        err,
        "Could not save the inventory item."
      );
    }
  }

  return { fieldErrors, formError };
}

export default function InventoryFormModal({
  open,
  mode = "create",
  item = null,
  onClose,
  onSaved,
}) {
  const isEdit = mode === "edit" && Boolean(item);
  const [form, setForm] = useState(() =>
    isEdit ? formFromItem(item) : emptyForm()
  );
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const panelRef = useRef(null);
  const firstFieldRef = useRef(null);
  const savingRef = useRef(false);

  useEffect(() => {
    savingRef.current = saving;
  }, [saving]);

  // Reset the form whenever the modal opens or the target item changes.
  useEffect(() => {
    if (!open) {
      return;
    }
    setForm(isEdit ? formFromItem(item) : emptyForm());
    setFieldErrors({});
    setFormError("");
  }, [open, isEdit, item]);

  // Focus the first field when the dialog opens.
  useEffect(() => {
    if (!open) {
      return;
    }
    const timer = window.setTimeout(() => {
      firstFieldRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  // Escape closes the dialog and body scroll is locked while it is open.
  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !savingRef.current) {
        onClose?.();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const updateField = (field) => (event) => {
    const value =
      event.target.type === "checkbox"
        ? event.target.checked
        : event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (formError) setFormError("");
  };

  const validate = () => {
    const errors = {};

    if (!form.name.trim()) {
      errors.name = "Name is required.";
    } else if (form.name.trim().length > 120) {
      errors.name = "Name must be at most 120 characters.";
    }

    if (!isEdit && !CATEGORY_OPTIONS.some((opt) => opt.value === form.category)) {
      errors.category = "Choose a valid category.";
    }

    const stockNumber = Number(form.stock);
    if (
      form.stock === "" ||
      !Number.isInteger(stockNumber) ||
      stockNumber < 0
    ) {
      errors.stock = "Stock must be a whole number of 0 or more.";
    }

    const thresholdNumber = Number(form.lowStockThreshold);
    if (
      form.lowStockThreshold === "" ||
      !Number.isInteger(thresholdNumber) ||
      thresholdNumber < 0
    ) {
      errors.lowStockThreshold =
        "Low-stock threshold must be a whole number of 0 or more.";
    }

    const priceNumber = Number(form.price);
    if (form.price === "" || !Number.isFinite(priceNumber) || priceNumber < 0) {
      errors.price = "Enter a valid unit price of 0 or more.";
    }

    if (form.description.trim().length > 500) {
      errors.description = "Description must be at most 500 characters.";
    }

    return errors;
  };

  const handleBackdropMouseDown = (event) => {
    if (event.target === event.currentTarget && !saving) {
      onClose?.();
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (saving) {
      return;
    }

    setFormError("");
    const clientErrors = validate();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setFormError("Please check the highlighted fields.");
      return;
    }

    const stockNumber = Number(form.stock);
    const thresholdNumber = Number(form.lowStockThreshold);
    const priceNumber = Number(form.price);

    // Edit payload sends an absolute `stock` value only — never stockDelta.
    const payload = isEdit
      ? {
          name: form.name.trim(),
          stock: stockNumber,
          lowStockThreshold: thresholdNumber,
          price: priceNumber,
          description: form.description.trim(),
          available: Boolean(form.available),
        }
      : {
          name: form.name.trim(),
          category: form.category,
          stock: stockNumber,
          lowStockThreshold: thresholdNumber,
          price: priceNumber,
          description: form.description.trim(),
          available: Boolean(form.available),
        };

    setSaving(true);

    try {
      const { data } = isEdit
        ? await api.patch(`/admin/inventory/${item.id}`, payload)
        : await api.post("/admin/inventory", payload);

      const savedItem = data?.item || null;
      onSaved?.(savedItem, mode);
      onClose?.();
    } catch (err) {
      const parsed = parseErrorResponse(err);
      setFieldErrors(parsed.fieldErrors);
      setFormError(parsed.formError);
    } finally {
      setSaving(false);
    }
  };

  const inputClass = (field) =>
    `w-full rounded-md border bg-white px-3.5 py-2.5 text-sm text-charcoal placeholder:text-charcoal/40 transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-cream disabled:text-charcoal/55 ${
      fieldErrors[field]
        ? "border-terracotta focus:border-terracotta focus:ring-terracotta/20"
        : "border-warmBorder focus:border-terracotta focus:ring-terracotta/15"
    }`;

  const fieldError = (field) =>
    fieldErrors[field] ? (
      <p
        id={`inventory-${field}-error`}
        role="alert"
        className="mt-1.5 text-xs text-terracotta"
      >
        {fieldErrors[field]}
      </p>
    ) : null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center overflow-y-auto bg-charcoal/60 p-4 backdrop-blur-sm sm:items-center"
      onMouseDown={handleBackdropMouseDown}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="inventory-modal-title"
        aria-describedby="inventory-modal-description"
        className="relative my-auto w-full max-w-lg rounded-sm border border-warmBorder bg-white text-charcoal shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-warmBorder px-5 py-4 sm:px-6">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-terracotta">
              {isEdit ? "Edit Ingredient" : "New Ingredient"}
            </p>
            <h2
              id="inventory-modal-title"
              className="mt-1 font-serif text-2xl font-semibold text-charcoal"
            >
              {isEdit ? `Edit ${item.name}` : "Add Ingredient"}
            </h2>
            <p
              id="inventory-modal-description"
              className="mt-1 text-xs text-charcoal/55"
            >
              {isEdit
                ? "Update details or set the exact stock count."
                : "Create a new ingredient for the kitchen inventory."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => !saving && onClose?.()}
            disabled={saving}
            aria-label="Close dialog"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-charcoal/50 transition-colors hover:bg-cream hover:text-charcoal disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-4 px-5 py-5 sm:px-6"
        >
          {formError ? (
            <p
              role="alert"
              className="rounded-md border border-terracotta/25 bg-terracotta/5 px-3.5 py-2.5 text-sm leading-relaxed text-terracotta"
            >
              {formError}
            </p>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="inventory-name" className="field-label">
                Name
              </label>
              <input
                ref={firstFieldRef}
                id="inventory-name"
                name="name"
                type="text"
                value={form.name}
                onChange={updateField("name")}
                placeholder="e.g. San Marzano Marinara"
                disabled={saving}
                aria-invalid={fieldErrors.name ? "true" : undefined}
                aria-describedby={
                  fieldErrors.name ? "inventory-name-error" : undefined
                }
                className={inputClass("name")}
              />
              {fieldError("name")}
            </div>

            <div>
              <label htmlFor="inventory-category" className="field-label">
                Category
              </label>
              <select
                id="inventory-category"
                name="category"
                value={form.category}
                onChange={updateField("category")}
                disabled={saving || isEdit}
                aria-invalid={fieldErrors.category ? "true" : undefined}
                aria-describedby={
                  fieldErrors.category
                    ? "inventory-category-error"
                    : undefined
                }
                className={inputClass("category")}
              >
                {CATEGORY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {isEdit ? (
                <p className="mt-1.5 text-[11px] text-charcoal/45">
                  Category is locked after creation.
                </p>
              ) : null}
              {fieldError("category")}
            </div>

            <div>
              <label htmlFor="inventory-price" className="field-label">
                Unit Price (LKR)
              </label>
              <input
                id="inventory-price"
                name="price"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={form.price}
                onChange={updateField("price")}
                placeholder="0"
                disabled={saving}
                aria-invalid={fieldErrors.price ? "true" : undefined}
                aria-describedby={
                  fieldErrors.price ? "inventory-price-error" : undefined
                }
                className={inputClass("price")}
              />
              {fieldError("price")}
            </div>

            <div>
              <label htmlFor="inventory-stock" className="field-label">
                Current Stock
              </label>
              <input
                id="inventory-stock"
                name="stock"
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={form.stock}
                onChange={updateField("stock")}
                placeholder="0"
                disabled={saving}
                aria-invalid={fieldErrors.stock ? "true" : undefined}
                aria-describedby={
                  fieldErrors.stock ? "inventory-stock-error" : undefined
                }
                className={inputClass("stock")}
              />
              {fieldError("stock")}
            </div>

            <div>
              <label htmlFor="inventory-threshold" className="field-label">
                Low-Stock Threshold
              </label>
              <input
                id="inventory-threshold"
                name="lowStockThreshold"
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={form.lowStockThreshold}
                onChange={updateField("lowStockThreshold")}
                placeholder="20"
                disabled={saving}
                aria-invalid={
                  fieldErrors.lowStockThreshold ? "true" : undefined
                }
                aria-describedby={
                  fieldErrors.lowStockThreshold
                    ? "inventory-lowStockThreshold-error"
                    : undefined
                }
                className={inputClass("lowStockThreshold")}
              />
              {fieldError("lowStockThreshold")}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="inventory-description" className="field-label">
                Description
              </label>
              <textarea
                id="inventory-description"
                name="description"
                rows={3}
                value={form.description}
                onChange={updateField("description")}
                placeholder="Short kitchen note or ingredient description"
                disabled={saving}
                aria-invalid={fieldErrors.description ? "true" : undefined}
                aria-describedby={
                  fieldErrors.description
                    ? "inventory-description-error"
                    : undefined
                }
                className={`${inputClass("description")} resize-none`}
              />
              {fieldError("description")}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-md border border-warmBorder bg-cream/60 px-3.5 py-3">
            <div>
              <p className="text-sm font-medium text-charcoal">
                Available for ordering
              </p>
              <p className="text-[11px] text-charcoal/50">
                Unavailable items cannot be used in new pizza orders.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.available}
              aria-label="Available for ordering"
              onClick={() =>
                !saving &&
                setForm((prev) => ({ ...prev, available: !prev.available }))
              }
              disabled={saving}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40 disabled:cursor-not-allowed disabled:opacity-60 ${
                form.available ? "bg-basil" : "bg-charcoal/20"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  form.available ? "translate-x-5" : "translate-x-0.5"
                }`}
                aria-hidden="true"
              />
            </button>
          </div>
          {fieldError("available")}

          <div className="flex flex-col-reverse gap-2 border-t border-warmBorder pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => !saving && onClose?.()}
              disabled={saving}
              className="btn-outline h-10 px-4 py-0 text-[11px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary h-10 px-5 py-0 text-[11px]"
            >
              {saving ? (
                <>
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  {isEdit ? "Saving..." : "Adding..."}
                </>
              ) : (
                <>
                  <Save
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  {isEdit ? "Save Changes" : "Add Ingredient"}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
