import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  BellRing,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Store,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useSocket } from "../context/SocketContext.jsx";
import { getApiErrorMessage } from "../utils/formatters.js";
import { getOrderId, ORDER_STAGES } from "../utils/orderHelpers.js";
import BrandLogo from "../components/BrandLogo.jsx";
import AdminOverviewTab from "../components/admin/AdminOverviewTab.jsx";
import AdminInventoryTab from "../components/admin/AdminInventoryTab.jsx";
import AdminOrdersTab from "../components/admin/AdminOrdersTab.jsx";
import AdminAlertsTab from "../components/admin/AdminAlertsTab.jsx";

const TABS = [
  {
    id: "overview",
    label: "Overview",
    icon: LayoutDashboard,
    heading: "Operations Overview",
    subtitle: "Live pulse of revenue, kitchen orders, and stock health.",
  },
  {
    id: "inventory",
    label: "Inventory",
    icon: Boxes,
    heading: "Inventory Management",
    subtitle: "Track ingredient stock, prices, and availability.",
  },
  {
    id: "orders",
    label: "Orders",
    icon: ClipboardList,
    heading: "Orders & Kitchen Pipeline",
    subtitle: "Advance paid orders and monitor every delivery.",
  },
  {
    id: "alerts",
    label: "Alerts & Settings",
    icon: BellRing,
    heading: "Alerts & Settings",
    subtitle: "Low-stock scheduler, alert history, and threshold rules.",
  },
];

const TAB_IDS = TABS.map((tab) => tab.id);

const EMPTY_ORDER_COUNTS = {
  orderReceived: 0,
  inKitchen: 0,
  sentToDelivery: 0,
  totalPaidOrders: 0,
};

export default function AdminDashboardPage() {
  const { user, logout } = useAuth();
  const { socket, connected } = useSocket();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [mobileOpen, setMobileOpen] = useState(false);

  // Shared overview, cron, settings, and alert state
  const [analytics, setAnalytics] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState("");
  const [cronActive, setCronActive] = useState(false);
  const [settings, setSettings] = useState(null);
  const [logs, setLogs] = useState([]);
  const [alertLowStockItems, setAlertLowStockItems] = useState([]);

  // Orders list state (kept live by socket handlers)
  const [orders, setOrders] = useState([]);
  const [orderCounts, setOrderCounts] = useState(EMPTY_ORDER_COUNTS);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState("");
  const [orderFilters, setOrderFilters] = useState({
    status: "All",
    paymentStatus: "",
    search: "",
  });

  const [refreshing, setRefreshing] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [jumpNonce, setJumpNonce] = useState(0);

  const rawTab = searchParams.get("tab");
  const activeTab = TAB_IDS.includes(rawTab) ? rawTab : "overview";
  const activeTabMeta = TABS.find((tab) => tab.id === activeTab) || TABS[0];
  const inventoryStatusParam = searchParams.get("status") || "all";

  const orderFiltersRef = useRef(orderFilters);
  useEffect(() => {
    orderFiltersRef.current = orderFilters;
  }, [orderFilters]);

  const goToTab = useCallback(
    (tabId, extra = {}) => {
      const next = new URLSearchParams();
      next.set("tab", tabId);
      Object.entries(extra).forEach(([key, value]) => {
        if (value !== null && value !== undefined && value !== "") {
          next.set(key, String(value));
        }
      });
      setSearchParams(next);
      setJumpNonce((prev) => prev + 1);
      setMobileOpen(false);
    },
    [setSearchParams]
  );

  // Jump from the overview pipeline into a filtered Orders tab.
  useEffect(() => {
    if (activeTab !== "orders") {
      return;
    }
    const jump = searchParams.get("orderStatus");
    if (jump && ORDER_STAGES.includes(jump)) {
      setOrderFilters((prev) =>
        prev.status === jump ? prev : { ...prev, status: jump }
      );
    }
  }, [activeTab, searchParams]);

  // Close the mobile drawer on Escape and lock body scroll while it is open.
  useEffect(() => {
    if (!mobileOpen) {
      return undefined;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  const refreshOverview = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setOverviewLoading(true);
    }

    try {
      const [analyticsRes, healthRes, settingsRes, alertsRes] =
        await Promise.all([
          api.get("/admin/ops/analytics"),
          api.get("/health").catch(() => ({ data: null })),
          api.get("/admin/ops/alert-settings").catch(() => ({ data: null })),
          api.get("/admin/ops/alerts").catch(() => ({ data: null })),
        ]);

      setAnalytics(analyticsRes.data?.analytics || null);

      if (healthRes?.data) {
        setCronActive(Boolean(healthRes.data.cronActive));
      }
      if (settingsRes?.data?.settings) {
        setSettings(settingsRes.data.settings);
      }
      if (alertsRes?.data) {
        setLogs(
          Array.isArray(alertsRes.data.logs) ? alertsRes.data.logs : []
        );
        setAlertLowStockItems(
          Array.isArray(alertsRes.data.lowStockItems)
            ? alertsRes.data.lowStockItems
            : []
        );
      }
      setOverviewError("");
    } catch (err) {
      if (!silent) {
        setOverviewError(
          getApiErrorMessage(err, "Could not load the operations overview.")
        );
      }
    } finally {
      if (!silent) {
        setOverviewLoading(false);
      }
    }
  }, []);

  const fetchOrders = useCallback(async (filters, { silent = false } = {}) => {
    if (!silent) {
      setOrdersLoading(true);
    }

    try {
      const params = {};
      if (filters?.status && filters.status !== "All") {
        params.status = filters.status;
      }
      if (filters?.paymentStatus) {
        params.paymentStatus = filters.paymentStatus;
      }
      if (filters?.search) {
        params.search = filters.search;
      }

      const { data } = await api.get("/admin/orders", { params });
      setOrders(Array.isArray(data?.orders) ? data.orders : []);
      setOrderCounts(
        data?.counts ? { ...EMPTY_ORDER_COUNTS, ...data.counts } : EMPTY_ORDER_COUNTS
      );
      setOrdersError("");
    } catch (err) {
      if (!silent) {
        setOrdersError(getApiErrorMessage(err, "Could not load orders."));
      }
    } finally {
      if (!silent) {
        setOrdersLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    refreshOverview();
  }, [refreshOverview]);

  useEffect(() => {
    fetchOrders(orderFilters);
  }, [orderFilters, fetchOrders]);

  const handleRefresh = useCallback(async () => {
    if (refreshing) {
      return;
    }
    setRefreshing(true);
    try {
      await Promise.all([
        refreshOverview({ silent: true }),
        fetchOrders(orderFiltersRef.current, { silent: true }),
      ]);
      setRefreshNonce((prev) => prev + 1);
    } finally {
      setRefreshing(false);
    }
  }, [refreshing, refreshOverview, fetchOrders]);

  const handleStatusUpdate = useCallback(
    async (order, nextStatus) => {
      const orderId = getOrderId(order);
      const { data } = await api.patch(`/admin/orders/${orderId}/status`, {
        status: nextStatus,
      });
      const updated = data?.order || null;

      setOrders((prev) =>
        prev.map((row) => {
          if (getOrderId(row) !== orderId) {
            return row;
          }
          if (!updated) {
            return { ...row, status: nextStatus };
          }
          // The PATCH response does not populate user, so keep the existing one.
          return { ...row, ...updated, user: row.user || updated.user };
        })
      );
      refreshOverview({ silent: true });
      fetchOrders(orderFiltersRef.current, { silent: true });
      return updated;
    },
    [refreshOverview, fetchOrders]
  );

  // Real-time admin operations listeners.
  useEffect(() => {
    if (!socket) {
      return undefined;
    }

    const joinAdminRoom = () => {
      // Admins auto-join on connect; emit defensively once per connection.
      socket.emit("join-admin-room");
    };

    if (socket.connected) {
      joinAdminRoom();
    }
    socket.on("connect", joinAdminRoom);

    const handleNewOrder = (order) => {
      if (!order) {
        return;
      }
      const orderId = getOrderId(order);
      toast.success(`New paid order: ${order.orderNumber || orderId}!`);

      if (orderId) {
        setOrders((prev) => {
          const exists = prev.some((row) => getOrderId(row) === orderId);
          if (exists) {
            return prev.map((row) =>
              getOrderId(row) === orderId ? { ...row, ...order } : row
            );
          }
          return [order, ...prev];
        });
      }

      refreshOverview({ silent: true });
      fetchOrders(orderFiltersRef.current, { silent: true });
    };

    const handleOrderStatusUpdated = (payload) => {
      const orderId = payload?.orderId ? String(payload.orderId) : "";
      if (!orderId) {
        return;
      }

      setOrders((prev) =>
        prev.map((row) => {
          if (getOrderId(row) !== orderId) {
            return row;
          }
          return {
            ...row,
            status: payload.status ?? row.status,
            statusHistory: Array.isArray(payload.statusHistory)
              ? payload.statusHistory
              : row.statusHistory,
          };
        })
      );

      refreshOverview({ silent: true });
      fetchOrders(orderFiltersRef.current, { silent: true });
    };

    const handlePaymentUpdated = (payload) => {
      const orderId = payload?.orderId ? String(payload.orderId) : "";
      if (!orderId) {
        return;
      }

      setOrders((prev) =>
        prev.map((row) => {
          if (getOrderId(row) !== orderId) {
            return row;
          }
          const currentPayment = row.payment || {};
          return {
            ...row,
            ...(payload.status ? { status: payload.status } : {}),
            payment: {
              ...currentPayment,
              status: payload.paymentStatus ?? currentPayment.status,
              paidAt: payload.paidAt ?? currentPayment.paidAt,
            },
          };
        })
      );

      refreshOverview({ silent: true });
      fetchOrders(orderFiltersRef.current, { silent: true });
    };

    const handleLowStockAlert = () => {
      refreshOverview({ silent: true });
    };

    socket.on("new-order-received", handleNewOrder);
    socket.on("order-status-updated", handleOrderStatusUpdated);
    socket.on("order-payment-updated", handlePaymentUpdated);
    socket.on("low-stock-alert", handleLowStockAlert);

    return () => {
      socket.off("connect", joinAdminRoom);
      socket.off("new-order-received", handleNewOrder);
      socket.off("order-status-updated", handleOrderStatusUpdated);
      socket.off("order-payment-updated", handlePaymentUpdated);
      socket.off("low-stock-alert", handleLowStockAlert);
    };
  }, [socket, refreshOverview, fetchOrders]);

  const handleSignOut = () => {
    logout();
    navigate("/admin/login", { replace: true });
  };

  const lowStockCount = analytics?.lowStockCount ?? 0;
  const outOfStockCount = analytics?.outOfStockCount ?? 0;
  const attentionCount = lowStockCount + outOfStockCount;
  const activeKitchenCount =
    (analytics?.ordersByStatus?.orderReceived ?? 0) +
    (analytics?.ordersByStatus?.inKitchen ?? 0);

  const renderTabCount = (tabId) => {
    if (tabId === "inventory" && lowStockCount > 0) {
      return (
        <span className="ml-auto rounded-full bg-terracotta px-2 py-0.5 font-sans text-[10px] font-semibold tabular-nums text-white">
          {lowStockCount}
        </span>
      );
    }
    if (tabId === "orders" && activeKitchenCount > 0) {
      return (
        <span className="ml-auto rounded-full bg-white/10 px-2 py-0.5 font-sans text-[10px] font-semibold tabular-nums text-white/80">
          {activeKitchenCount}
        </span>
      );
    }
    return null;
  };

  return (
    <div className="min-h-screen bg-cream font-sans text-charcoal">
      {/* Mobile overlay */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-charcoal/60 lg:hidden"
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-charcoal text-white transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="Admin sidebar"
      >
        <div className="flex items-start justify-between gap-3 px-5 pb-5 pt-6">
          <div>
            <BrandLogo className="!text-white text-2xl" />
            <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.28em] text-terracotta">
              Ops Console
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close admin navigation"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-white/60 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/50 lg:hidden"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="mx-5 h-px bg-white/10" aria-hidden="true" />

        <nav
          className="mt-4 flex-1 space-y-1 overflow-y-auto px-3"
          aria-label="Admin sections"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => goToTab(tab.id)}
                aria-current={active ? "page" : undefined}
                className={`flex w-full items-center gap-3 rounded-md border-l-2 px-3 py-2.5 text-left text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/50 ${
                  active
                    ? "border-terracotta bg-terracotta/15 text-white"
                    : "border-transparent text-white/60 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-terracotta" : "text-white/50"
                  }`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="truncate">{tab.label}</span>
                {renderTabCount(tab.id)}
              </button>
            );
          })}

          <div className="mx-2 my-3 h-px bg-white/10" aria-hidden="true" />

          <div className="px-3 py-1.5">
            <div className="flex items-center gap-2 text-xs">
              <span
                className={`h-2 w-2 rounded-full ${
                  connected ? "animate-pulse bg-basil" : "bg-white/30"
                }`}
                aria-hidden="true"
              />
              <span
                className={
                  connected
                    ? "font-medium text-white/80"
                    : "text-white/45"
                }
              >
                {connected ? "Live Ops" : "Reconnecting..."}
              </span>
            </div>
          </div>
        </nav>

        <div className="border-t border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-terracotta/20 font-serif text-sm font-semibold text-terracotta"
              aria-hidden="true"
            >
              {(user?.name || "A").trim().charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">
                {user?.name || "Administrator"}
              </p>
              <p className="truncate text-[11px] text-white/45">
                {user?.email || ""}
              </p>
            </div>
          </div>

          <div className="mt-3.5 flex flex-col gap-1">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium text-white/65 transition-colors hover:bg-white/5 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/50"
            >
              <Store
                className="h-3.5 w-3.5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              View Storefront
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium text-white/65 transition-colors hover:bg-white/5 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/50"
            >
              <LogOut
                className="h-3.5 w-3.5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Mobile charcoal top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-white/10 bg-charcoal px-4 text-white lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open admin navigation"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-white/80 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/50"
          >
            <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </button>

          <div className="flex flex-col items-center leading-none">
            <BrandLogo className="!text-white text-xl" />
            <span className="mt-1 text-[9px] font-semibold uppercase tracking-[0.24em] text-terracotta">
              Ops Console
            </span>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-medium ${
              connected ? "text-basil" : "text-white/50"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                connected ? "bg-basil" : "bg-white/30"
              }`}
              aria-hidden="true"
            />
            {connected ? "Live Ops" : "Reconnecting..."}
          </span>
        </header>

        {/* Workspace top bar */}
        <header className="border-b border-warmBorder bg-cream/95 backdrop-blur lg:sticky lg:top-0 lg:z-20">
          <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
            <div className="min-w-0">
              <h1 className="font-serif text-2xl font-semibold leading-tight text-charcoal">
                {activeTabMeta.heading}
              </h1>
              <p className="mt-1 text-xs text-charcoal/55">
                {activeTabMeta.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {attentionCount > 0 ? (
                <button
                  type="button"
                  onClick={() =>
                    goToTab("inventory", {
                      status: lowStockCount > 0 ? "low" : "out",
                    })
                  }
                  title={`${lowStockCount} low · ${outOfStockCount} out of stock`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-terracotta/30 bg-terracotta/10 px-3 text-[11px] font-semibold text-terracotta transition-colors hover:border-terracotta hover:bg-terracotta/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/40"
                >
                  <AlertTriangle
                    className="h-3.5 w-3.5"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  Low Stock
                  <span className="rounded-full bg-terracotta px-1.5 py-0.5 font-sans text-[10px] font-semibold tabular-nums text-white">
                    {attentionCount}
                  </span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                className="btn-outline h-9 px-3.5 py-0 text-[11px]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    refreshing ? "animate-spin" : ""
                  }`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Refresh
              </button>
            </div>
          </div>
        </header>

        {/* Workspace content */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {overviewError ? (
            <div
              role="alert"
              className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-terracotta/25 bg-terracotta/5 px-4 py-3 text-sm text-terracotta"
            >
              <span>{overviewError}</span>
              <button
                type="button"
                onClick={() => refreshOverview()}
                className="btn-outline h-8 px-3 py-0 text-[10px]"
              >
                Try Again
              </button>
            </div>
          ) : null}

          {activeTab === "overview" ? (
            <AdminOverviewTab
              analytics={analytics}
              loading={overviewLoading}
              cronActive={cronActive}
              settings={settings}
              logs={logs}
              onJumpToOrders={(status) => {
                if (status && ORDER_STAGES.includes(status)) {
                  goToTab("orders", { orderStatus: status });
                } else {
                  goToTab("orders");
                }
              }}
              onJumpToInventoryLow={() =>
                goToTab("inventory", { status: "low" })
              }
              onJumpToAlerts={() => goToTab("alerts")}
            />
          ) : null}

          {activeTab === "inventory" ? (
            <AdminInventoryTab
              initialStatus={inventoryStatusParam}
              jumpNonce={jumpNonce}
              refreshNonce={refreshNonce}
              onOverviewChanged={() => refreshOverview({ silent: true })}
            />
          ) : null}

          {activeTab === "orders" ? (
            <AdminOrdersTab
              orders={orders}
              counts={orderCounts}
              loading={ordersLoading}
              error={ordersError}
              filters={orderFilters}
              onFiltersChange={setOrderFilters}
              onStatusUpdate={handleStatusUpdate}
              onRefreshOrders={() =>
                fetchOrders(orderFiltersRef.current)
              }
            />
          ) : null}

          {activeTab === "alerts" ? (
            <AdminAlertsTab
              settings={settings}
              logs={logs}
              lowStockItems={alertLowStockItems}
              loading={overviewLoading}
              cronActive={cronActive}
              onRefreshData={() => refreshOverview({ silent: true })}
              onSettingsUpdated={(nextSettings) =>
                setSettings(nextSettings)
              }
              onJumpToInventory={() =>
                goToTab("inventory", { status: "low" })
              }
            />
          ) : null}
        </main>
      </div>
    </div>
  );
}
