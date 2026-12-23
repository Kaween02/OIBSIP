import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Clock,
  Loader2,
  Play,
  Save,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../../services/api.js";
import { getApiErrorMessage } from "../../utils/formatters.js";
import { formatOrderDateTime } from "../../utils/orderHelpers.js";
import AdminStatusBadge from "./AdminStatusBadge.jsx";

const CRON_PRESETS = [
  { label: "Every 5 min", value: "*/5 * * * *" },
  { label: "Every 15 min", value: "*/15 * * * *" },
  { label: "Hourly", value: "0 * * * *" },
  { label: "Daily 9 AM", value: "0 9 * * *" },
];

const SETTINGS_FIELDS = new Set([
  "adminAlertEmail",
  "globalLowStockThreshold",
  "cronSchedule",
  "alertCooldownMinutes",
]);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const RUN_BANNER_CLASSES = {
  success: "border-basil/30 bg-basil/10 text-basil",
  info: "border-warmBorder bg-cream text-charcoal/75",
  warning: "border-amber-300/80 bg-amber-50 text-amber-800",
  error: "border-terracotta/25 bg-terracotta/5 text-terracotta",
};

function parseSettingsError(err) {
  const data = err?.response?.data;
  const fieldErrors = {};
  let general = "";

  if (Array.isArray(data?.errors)) {
    for (const entry of data.errors) {
      const field = typeof entry?.field === "string" ? entry.field : "";
      const message =
        typeof entry?.message === "string" ? entry.message.trim() : "";
      if (!message) continue;
      if (SETTINGS_FIELDS.has(field)) {
        if (!fieldErrors[field]) fieldErrors[field] = message;
      } else if (!general) {
        general = message;
      }
    }
  }

  if (!general && Object.keys(fieldErrors).length === 0) {
    general = getApiErrorMessage(err, "Could not save alert settings.");
  }

  return { fieldErrors, general };
}

export default function AdminAlertsTab({
  settings = null,
  logs = [],
  lowStockItems = [],
  loading = false,
  cronActive = false,
  onRefreshData,
  onSettingsUpdated,
  onJumpToInventory,
}) {
  // Manual check state
  const [ignoreCooldown, setIgnoreCooldown] = useState(true);
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState(null);

  // Settings form state
  const [alertEmail, setAlertEmail] = useState("");
  const [threshold, setThreshold] = useState("20");
  const [cooldown, setCooldown] = useState("60");
  const [cronSchedule, setCronSchedule] = useState("*/15 * * * *");
  const [applyToAll, setApplyToAll] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState("");
  const [saving, setSaving] = useState(false);

  const syncedStampRef = useRef(null);

  // Sync the form from server settings once per settings revision.
  useEffect(() => {
    if (!settings) {
      return;
    }
    const stamp = settings.updatedAt || "initial";
    if (syncedStampRef.current === stamp) {
      return;
    }
    syncedStampRef.current = stamp;
    setAlertEmail(settings.adminAlertEmail || "");
    setThreshold(String(settings.globalLowStockThreshold ?? 20));
    setCooldown(String(settings.alertCooldownMinutes ?? 60));
    setCronSchedule(settings.cronSchedule || "*/15 * * * *");
  }, [settings]);

  const clearFieldError = (field) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (generalError) setGeneralError("");
  };

  const latestLog = logs.length > 0 ? logs[0] : null;

  const handleRunCheck = async () => {
    if (running) {
      return;
    }

    setRunning(true);
    setRunResult(null);

    try {
      const { data } = await api.post("/admin/ops/alerts/run", {
        ignoreCooldown,
      });
      const result = data?.result || {};
      let tone = "info";
      let title = "";
      let detail = "";

      if (result.sent) {
        const items = Array.isArray(result.items) ? result.items : [];
        const count = result.itemCount ?? items.length;
        const itemLabel = `${count} low-stock item${count === 1 ? "" : "s"}`;

        if (result.status === "sent") {
          tone = "success";
          title = `Alert email sent to ${result.sentTo} for ${itemLabel}.`;
          toast.success(title);
        } else {
          tone = "info";
          title = `Alert logged to the dev console for ${result.sentTo} (${itemLabel}). Email delivery is simulated in this environment.`;
          toast(title);
        }

        detail =
          items.length > 0
            ? `Items alerted: ${items
                .map((item) => `${item.name} (${item.stock}/${item.threshold})`)
                .join(", ")}`
            : "";
      } else if (result.reason === "no_low_stock") {
        tone = "info";
        title = "No ingredients eligible for alert.";
        detail =
          "Every ingredient is at or above its low-stock threshold, or still inside the cooldown window.";
        toast(title);
      } else if (result.reason === "no_recipient") {
        tone = "warning";
        title = "No alert recipient email is configured.";
        detail =
          "Add an Admin Alert Email in Alert Configuration, save settings, then run the check again.";
        toast.error(title);
      } else if (result.reason === "in_progress") {
        tone = "warning";
        title = "A low-stock check is already running.";
        detail = "Wait a few seconds and try again.";
        toast.error(title);
      } else {
        tone = "info";
        title = data?.message || "Low-stock check finished. No email was sent.";
        toast(title);
      }

      setRunResult({ tone, title, detail });
    } catch (err) {
      const message = getApiErrorMessage(
        err,
        "Could not run the low-stock check."
      );
      setRunResult({
        tone: "error",
        title: "Low-stock check failed.",
        detail: message,
      });
      toast.error(message);
    } finally {
      setRunning(false);
      try {
        await onRefreshData?.();
      } catch {
        // Parent refresh errors are shown by the dashboard.
      }
    }
  };

  const handleSaveSettings = async (event) => {
    event.preventDefault();

    if (saving) {
      return;
    }

    setGeneralError("");
    setFieldErrors({});

    const errors = {};
    const emailTrimmed = alertEmail.trim();
    const thresholdNumber = Number(threshold);
    const cooldownNumber = Number(cooldown);
    const cronTrimmed = cronSchedule.trim();

    if (!emailTrimmed) {
      errors.adminAlertEmail = "Admin alert email is required.";
    } else if (!EMAIL_PATTERN.test(emailTrimmed)) {
      errors.adminAlertEmail = "Enter a valid email address.";
    }

    if (
      threshold === "" ||
      !Number.isInteger(thresholdNumber) ||
      thresholdNumber < 0 ||
      thresholdNumber > 500
    ) {
      errors.globalLowStockThreshold =
        "Threshold must be a whole number between 0 and 500.";
    }

    if (
      cooldown === "" ||
      !Number.isInteger(cooldownNumber) ||
      cooldownNumber < 1 ||
      cooldownNumber > 1440
    ) {
      errors.alertCooldownMinutes =
        "Cooldown must be a whole number between 1 and 1440 minutes.";
    }

    if (!cronTrimmed) {
      errors.cronSchedule = "Cron schedule is required.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    const payload = {
      adminAlertEmail: emailTrimmed,
      globalLowStockThreshold: thresholdNumber,
      cronSchedule: cronTrimmed,
      alertCooldownMinutes: cooldownNumber,
    };

    setSaving(true);

    try {
      const { data } = await api.patch("/admin/ops/alert-settings", payload);
      const nextSettings = data?.settings;
      if (nextSettings) {
        onSettingsUpdated?.(nextSettings);
      }
      toast.success(data?.message || "Alert settings updated.");

      if (applyToAll) {
        try {
          const { data: inventoryData } = await api.get("/admin/inventory");
          const inventoryItems = Array.isArray(inventoryData?.items)
            ? inventoryData.items
            : [];
          const changed = await Promise.all(
            inventoryItems.map(async (item) => {
              if (item.lowStockThreshold === thresholdNumber) {
                return false;
              }
              await api.patch(`/admin/inventory/${item.id}`, {
                lowStockThreshold: thresholdNumber,
              });
              return true;
            })
          );
          const appliedCount = changed.filter(Boolean).length;
          if (appliedCount > 0) {
            toast.success(
              `Applied threshold ${thresholdNumber} to ${appliedCount} inventory item${
                appliedCount === 1 ? "" : "s"
              }.`
            );
          }
        } catch (applyErr) {
          const message = getApiErrorMessage(
            applyErr,
            "Settings were saved, but applying the threshold to all inventory items failed."
          );
          setGeneralError(message);
          toast.error(message);
        }
      }

      await onRefreshData?.();
    } catch (err) {
      const parsed = parseSettingsError(err);
      setFieldErrors(parsed.fieldErrors);
      setGeneralError(parsed.general);
      const firstFieldMessage = Object.values(parsed.fieldErrors)[0];
      toast.error(
        parsed.general ||
          firstFieldMessage ||
          "Could not save alert settings."
      );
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
        id={`alert-settings-${field}-error`}
        role="alert"
        className="mt-1.5 text-xs text-terracotta"
      >
        {fieldErrors[field]}
      </p>
    ) : null;

  const latestLogItemCount = Array.isArray(latestLog?.items)
    ? latestLog.items.length
    : 0;

  return (
    <div className="space-y-6">
      {/* Scheduler status & manual check */}
      <section className="rounded-sm border border-warmBorder bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="inline-flex items-center gap-2 font-serif text-xl font-semibold text-charcoal">
              <Clock
                className="h-4 w-4 text-terracotta"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              Scheduler &amp; Manual Check
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-charcoal/55">
              node-cron monitors ingredient stock and alerts the admin when
              items drop below their threshold.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
              cronActive
                ? "border-basil/30 bg-basil/10 text-basil"
                : "border-warmBorder bg-cream text-charcoal/55"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                cronActive ? "bg-basil" : "bg-charcoal/30"
              }`}
              aria-hidden="true"
            />
            {cronActive ? "Active" : "Inactive"}
          </span>
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-sm border border-warmBorder bg-cream/40 p-3.5">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-charcoal/50">
              Scheduler
            </dt>
            <dd
              className={`mt-1.5 font-sans text-sm font-semibold ${
                cronActive ? "text-basil" : "text-charcoal/60"
              }`}
            >
              {cronActive ? "Active" : "Inactive"}
            </dd>
          </div>
          <div className="rounded-sm border border-warmBorder bg-cream/40 p-3.5">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-charcoal/50">
              Active Schedule
            </dt>
            <dd className="mt-1.5">
              <code className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-charcoal">
                {settings?.cronSchedule || "—"}
              </code>
            </dd>
          </div>
          <div className="rounded-sm border border-warmBorder bg-cream/40 p-3.5">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-charcoal/50">
              Last Run
            </dt>
            <dd className="mt-1.5">
              {latestLog ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <AdminStatusBadge kind="alert" value={latestLog.status} />
                  <span className="font-sans text-[11px] tabular-nums text-charcoal/55">
                    {formatOrderDateTime(latestLog.createdAt)} ·{" "}
                    {latestLogItemCount} item
                    {latestLogItemCount === 1 ? "" : "s"}
                  </span>
                </div>
              ) : (
                <span className="text-xs text-charcoal/55">
                  No alert runs recorded yet
                </span>
              )}
            </dd>
          </div>
          <div className="rounded-sm border border-warmBorder bg-cream/40 p-3.5">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-charcoal/50">
              Active Low-Stock Items
            </dt>
            <dd className="mt-1 font-sans text-2xl font-semibold tabular-nums text-terracotta">
              {lowStockItems.length}
            </dd>
          </div>
        </dl>

        <div className="mt-4 flex flex-col gap-3 border-t border-warmBorder pt-4 lg:flex-row lg:items-center lg:justify-between">
          <label className="inline-flex cursor-pointer items-start gap-2.5 text-sm text-charcoal/75">
            <input
              type="checkbox"
              checked={ignoreCooldown}
              onChange={(event) => setIgnoreCooldown(event.target.checked)}
              disabled={running}
              className="mt-0.5 h-4 w-4 rounded border-warmBorder accent-terracotta focus:ring-2 focus:ring-terracotta/30"
            />
            <span>Ignore cooldown timer for manual test run</span>
          </label>

          <button
            type="button"
            onClick={handleRunCheck}
            disabled={running}
            className="btn-primary h-11 shrink-0 px-5"
          >
            {running ? (
              <>
                <Loader2
                  className="h-4 w-4 animate-spin"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                Running Check...
              </>
            ) : (
              <>
                <Play
                  className="h-3.5 w-3.5"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                Run Low-Stock Check Now
              </>
            )}
          </button>
        </div>

        {runResult ? (
          <div
            role={runResult.tone === "error" ? "alert" : "status"}
            className={`mt-4 rounded-md border px-4 py-3 ${
              RUN_BANNER_CLASSES[runResult.tone] || RUN_BANNER_CLASSES.info
            }`}
          >
            <p className="text-sm font-semibold">{runResult.title}</p>
            {runResult.detail ? (
              <p className="mt-0.5 text-xs leading-relaxed opacity-80">
                {runResult.detail}
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Lower two-column layout */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Alert configuration form */}
        <section className="rounded-sm border border-warmBorder bg-white p-5 shadow-sm lg:col-span-5">
          <h2 className="font-serif text-xl font-semibold text-charcoal">
            Alert Configuration
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-charcoal/55">
            Control where alerts go, how often the scheduler runs, and the
            global low-stock threshold.
          </p>

          <form
            onSubmit={handleSaveSettings}
            noValidate
            className="mt-4 space-y-4"
          >
            {generalError ? (
              <p
                role="alert"
                className="rounded-md border border-terracotta/25 bg-terracotta/5 px-3.5 py-2.5 text-sm leading-relaxed text-terracotta"
              >
                {generalError}
              </p>
            ) : null}

            <div>
              <label htmlFor="alert-settings-email" className="field-label">
                Admin Alert Email
              </label>
              <input
                id="alert-settings-email"
                name="adminAlertEmail"
                type="email"
                autoComplete="email"
                value={alertEmail}
                onChange={(event) => {
                  setAlertEmail(event.target.value);
                  clearFieldError("adminAlertEmail");
                }}
                placeholder="admin@sliceandcraft.example"
                disabled={saving}
                aria-invalid={fieldErrors.adminAlertEmail ? "true" : undefined}
                aria-describedby={
                  fieldErrors.adminAlertEmail
                    ? "alert-settings-adminAlertEmail-error"
                    : undefined
                }
                className={inputClass("adminAlertEmail")}
              />
              {fieldError("adminAlertEmail")}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="alert-settings-threshold"
                  className="field-label"
                >
                  Global Low-Stock Threshold
                </label>
                <input
                  id="alert-settings-threshold"
                  name="globalLowStockThreshold"
                  type="number"
                  min="0"
                  max="500"
                  step="1"
                  inputMode="numeric"
                  value={threshold}
                  onChange={(event) => {
                    setThreshold(event.target.value);
                    clearFieldError("globalLowStockThreshold");
                  }}
                  disabled={saving}
                  aria-invalid={
                    fieldErrors.globalLowStockThreshold ? "true" : undefined
                  }
                  aria-describedby={
                    fieldErrors.globalLowStockThreshold
                      ? "alert-settings-globalLowStockThreshold-error"
                      : undefined
                  }
                  className={inputClass("globalLowStockThreshold")}
                />
                {fieldError("globalLowStockThreshold")}
              </div>

              <div>
                <label htmlFor="alert-settings-cooldown" className="field-label">
                  Alert Cooldown (minutes)
                </label>
                <input
                  id="alert-settings-cooldown"
                  name="alertCooldownMinutes"
                  type="number"
                  min="1"
                  max="1440"
                  step="1"
                  inputMode="numeric"
                  value={cooldown}
                  onChange={(event) => {
                    setCooldown(event.target.value);
                    clearFieldError("alertCooldownMinutes");
                  }}
                  disabled={saving}
                  aria-invalid={
                    fieldErrors.alertCooldownMinutes ? "true" : undefined
                  }
                  aria-describedby={
                    fieldErrors.alertCooldownMinutes
                      ? "alert-settings-alertCooldownMinutes-error"
                      : undefined
                  }
                  className={inputClass("alertCooldownMinutes")}
                />
                {fieldError("alertCooldownMinutes")}
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-warmBorder bg-cream/50 px-3.5 py-3 text-sm text-charcoal/75">
              <input
                type="checkbox"
                checked={applyToAll}
                onChange={(event) => setApplyToAll(event.target.checked)}
                disabled={saving}
                className="mt-0.5 h-4 w-4 rounded border-warmBorder accent-terracotta focus:ring-2 focus:ring-terracotta/30"
              />
              <span>
                Apply this threshold to all existing inventory items
                <span className="mt-0.5 block text-[11px] text-charcoal/45">
                  Updates each ingredient&apos;s low-stock threshold when you
                  save.
                </span>
              </span>
            </label>

            <div>
              <label htmlFor="alert-settings-cron" className="field-label">
                Cron Schedule
              </label>
              <input
                id="alert-settings-cron"
                name="cronSchedule"
                type="text"
                value={cronSchedule}
                onChange={(event) => {
                  setCronSchedule(event.target.value);
                  clearFieldError("cronSchedule");
                }}
                placeholder="*/15 * * * *"
                spellCheck="false"
                autoComplete="off"
                disabled={saving}
                aria-invalid={fieldErrors.cronSchedule ? "true" : undefined}
                aria-describedby={
                  fieldErrors.cronSchedule
                    ? "alert-settings-cronSchedule-error"
                    : undefined
                }
                className={`${inputClass("cronSchedule")} font-mono text-[13px]`}
              />

              <div className="mt-2 flex flex-wrap gap-1.5">
                {CRON_PRESETS.map((preset) => {
                  const active = cronSchedule.trim() === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      title={preset.value}
                      onClick={() => {
                        setCronSchedule(preset.value);
                        clearFieldError("cronSchedule");
                      }}
                      disabled={saving}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40 disabled:cursor-not-allowed disabled:opacity-50 ${
                        active
                          ? "border-terracotta bg-terracotta/10 text-terracottaDark"
                          : "border-warmBorder bg-cream/50 text-charcoal/65 hover:border-charcoal hover:text-charcoal"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              {fieldError("cronSchedule")}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="btn-primary h-11 w-full"
            >
              {saving ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  Saving Settings...
                </>
              ) : (
                <>
                  <Save
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  Save Settings
                </>
              )}
            </button>
          </form>
        </section>

        {/* Right column */}
        <div className="space-y-6 lg:col-span-7">
          {/* Active low-stock ingredients */}
          <section className="rounded-sm border border-warmBorder bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-warmBorder px-5 py-4">
              <h2 className="font-serif text-xl font-semibold text-charcoal">
                Active Low-Stock Ingredients
              </h2>
              <span className="rounded-full border border-warmBorder bg-cream px-2.5 py-0.5 font-sans text-[11px] font-semibold tabular-nums text-charcoal/60">
                {lowStockItems.length} item
                {lowStockItems.length === 1 ? "" : "s"}
              </span>
            </div>

            {lowStockItems.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-charcoal/55">
                No ingredients are below their low-stock threshold.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-warmBorder bg-cream/60 text-[10px] uppercase tracking-[0.14em] text-charcoal/50">
                      <th className="px-4 py-2.5 font-semibold">Ingredient</th>
                      <th className="px-4 py-2.5 font-semibold">Category</th>
                      <th className="px-4 py-2.5 font-semibold">
                        Stock / Threshold
                      </th>
                      <th className="px-4 py-2.5 text-right font-semibold">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-warmBorder/70">
                    {lowStockItems.map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-3 font-medium text-charcoal">
                          {item.name}
                        </td>
                        <td className="px-4 py-3 capitalize text-charcoal/55">
                          {item.category}
                        </td>
                        <td className="px-4 py-3 font-sans tabular-nums text-charcoal/75">
                          <span className="font-semibold text-charcoal">
                            {item.stock}
                          </span>{" "}
                          / {item.threshold}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <AdminStatusBadge
                            kind="stock"
                            value={
                              Number(item.stock) <= 0
                                ? "Out of Stock"
                                : "Low Stock"
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="border-t border-warmBorder px-5 py-3.5">
              <button
                type="button"
                onClick={() => onJumpToInventory?.("low")}
                className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-terracotta transition-colors hover:text-terracottaDark focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40"
              >
                Manage Inventory
                <ArrowRight
                  className="h-3.5 w-3.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>
            </div>
          </section>

          {/* Alert delivery history */}
          <section className="rounded-sm border border-warmBorder bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-warmBorder px-5 py-4">
              <h2 className="font-serif text-xl font-semibold text-charcoal">
                Alert Delivery History
              </h2>
              <span className="rounded-full border border-warmBorder bg-cream px-2.5 py-0.5 font-sans text-[11px] font-semibold tabular-nums text-charcoal/60">
                {logs.length} log{logs.length === 1 ? "" : "s"}
              </span>
            </div>

            {loading && logs.length === 0 ? (
              <div className="space-y-3 p-5">
                {[0, 1, 2].map((row) => (
                  <div
                    key={row}
                    className="h-10 animate-pulse rounded-sm bg-cream"
                  />
                ))}
              </div>
            ) : logs.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-charcoal/55">
                No alert logs yet. Run a manual check to test delivery.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-warmBorder bg-cream/60 text-[10px] uppercase tracking-[0.14em] text-charcoal/50">
                      <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                      <th className="px-4 py-2.5 font-semibold">
                        Triggered By
                      </th>
                      <th className="px-4 py-2.5 font-semibold">Recipient</th>
                      <th className="px-4 py-2.5 font-semibold">
                        Items Alerted
                      </th>
                      <th className="px-4 py-2.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-warmBorder/70">
                    {logs.map((log) => {
                      const items = Array.isArray(log.items) ? log.items : [];
                      const fullSummary = items
                        .map(
                          (item) =>
                            `${item.name} (${item.stock}/${item.threshold})`
                        )
                        .join(", ");
                      const shortSummary =
                        items.length === 0
                          ? "—"
                          : items.length <= 2
                            ? items
                                .map(
                                  (item) =>
                                    `${item.name} (${item.stock}/${item.threshold})`
                                )
                                .join(", ")
                            : `${items
                                .slice(0, 2)
                                .map((item) => item.name)
                                .join(", ")} +${items.length - 2} more`;
                      const timestamp = formatOrderDateTime(log.createdAt);

                      return (
                        <tr key={log._id} className="align-top">
                          <td className="whitespace-nowrap px-4 py-3 font-sans tabular-nums text-charcoal/65">
                            {timestamp}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <span className="inline-flex rounded-full border border-warmBorder bg-cream px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-charcoal/60">
                              {log.triggeredBy || "cron"}
                            </span>
                          </td>
                          <td className="max-w-[170px] px-4 py-3 text-charcoal/70">
                            <span className="break-all">
                              {log.sentTo || "—"}
                            </span>
                          </td>
                          <td className="max-w-[240px] px-4 py-3 text-charcoal/70">
                            <span
                              className="line-clamp-2"
                              title={fullSummary || undefined}
                            >
                              {shortSummary}
                            </span>
                          </td>
                          <td className="max-w-[200px] px-4 py-3">
                            <AdminStatusBadge kind="alert" value={log.status} />
                            {log.status === "failed" && log.errorMessage ? (
                              <p
                                className="mt-1.5 break-words text-[11px] leading-snug text-terracotta"
                                title={log.errorMessage}
                              >
                                {log.errorMessage}
                              </p>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
