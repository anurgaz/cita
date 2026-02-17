import { useState, useEffect } from "react";
import {
    Shield,
    Building2,
    Users,
    Calendar,
    Hand,
    LogOut,
    RefreshCw,
    Search,
    Trash2,
    Edit2,
    X,
    ChevronLeft,
    ChevronRight,
    Loader2,
    KeyRound,
} from "lucide-react";
import {
    superadminAPI,
    SuperAdminBusiness,
    SuperAdminBooking,
    SuperAdminStats,
} from "@/services/api";

interface SuperAdminDashboardProps {
    onLogout: () => void;
}

type Tab = "providers" | "clients";
type BookingStatus = "pending" | "confirmed" | "cancelled" | "completed";

export function SuperAdminDashboard({ onLogout }: SuperAdminDashboardProps) {
    const [activeTab, setActiveTab] = useState<Tab>("providers");
    const [stats, setStats] = useState<SuperAdminStats | null>(null);
    const [loading, setLoading] = useState(true);

    // Providers state
    const [businesses, setBusinesses] = useState<SuperAdminBusiness[]>([]);
    const [businessSearch, setBusinessSearch] = useState("");
    const [businessPage, setBusinessPage] = useState(1);
    const [businessTotalPages, setBusinessTotalPages] = useState(1);
    const [businessLoading, setBusinessLoading] = useState(false);

    // Clients state
    const [bookings, setBookings] = useState<SuperAdminBooking[]>([]);
    const [bookingSearch, setBookingSearch] = useState("");
    const [bookingPage, setBookingPage] = useState(1);
    const [bookingTotalPages, setBookingTotalPages] = useState(1);
    const [bookingStatusFilter, setBookingStatusFilter] = useState<string>("");
    const [bookingLoading, setBookingLoading] = useState(false);

    // Edit modal
    const [editingBusiness, setEditingBusiness] = useState<SuperAdminBusiness | null>(null);
    const [editForm, setEditForm] = useState({ name: "", phone: "", email: "", address: "" });
    const [saving, setSaving] = useState(false);

    // Password reset modal
    const [resetPasswordBusiness, setResetPasswordBusiness] = useState<SuperAdminBusiness | null>(null);
    const [newPassword, setNewPassword] = useState("");
    const [resettingPassword, setResettingPassword] = useState(false);

    // Load stats
    useEffect(() => {
        loadStats();
    }, []);

    // Load data when tab changes or filters change
    useEffect(() => {
        if (activeTab === "providers") {
            loadBusinesses();
        } else {
            loadBookings();
        }
    }, [activeTab, businessPage, businessSearch, bookingPage, bookingSearch, bookingStatusFilter]);

    const loadStats = async () => {
        try {
            const data = await superadminAPI.getStats();
            setStats(data);
        } catch (error) {
            console.error("Failed to load stats:", error);
        } finally {
            setLoading(false);
        }
    };

    const loadBusinesses = async () => {
        setBusinessLoading(true);
        try {
            const data = await superadminAPI.getBusinesses({
                page: businessPage,
                limit: 10,
                search: businessSearch,
            });
            setBusinesses(data.businesses);
            setBusinessTotalPages(data.pagination.totalPages);
        } catch (error) {
            console.error("Failed to load businesses:", error);
        } finally {
            setBusinessLoading(false);
        }
    };

    const loadBookings = async () => {
        setBookingLoading(true);
        try {
            const data = await superadminAPI.getBookings({
                page: bookingPage,
                limit: 10,
                search: bookingSearch,
                status: bookingStatusFilter || undefined,
            });
            setBookings(data.bookings);
            setBookingTotalPages(data.pagination.totalPages);
        } catch (error) {
            console.error("Failed to load bookings:", error);
        } finally {
            setBookingLoading(false);
        }
    };

    const handleDeleteBusiness = async (id: string) => {
        if (!confirm("Are you sure you want to delete this business? This will delete all associated data.")) {
            return;
        }
        try {
            await superadminAPI.deleteBusiness(id);
            loadBusinesses();
            loadStats();
        } catch (error) {
            alert("Failed to delete business");
        }
    };

    const handleDeleteBooking = async (id: string) => {
        if (!confirm("Are you sure you want to delete this booking?")) {
            return;
        }
        try {
            await superadminAPI.deleteBooking(id);
            loadBookings();
            loadStats();
        } catch (error) {
            alert("Failed to delete booking");
        }
    };

    const handleUpdateBookingStatus = async (id: string, status: BookingStatus) => {
        try {
            await superadminAPI.updateBookingStatus(id, status);
            loadBookings();
            loadStats();
        } catch (error) {
            alert("Failed to update booking status");
        }
    };

    const handleEditBusiness = (business: SuperAdminBusiness) => {
        setEditingBusiness(business);
        setEditForm({
            name: business.name || "",
            phone: business.phone || "",
            email: business.email || "",
            address: business.address || "",
        });
    };

    const handleSaveBusiness = async () => {
        if (!editingBusiness) return;
        setSaving(true);
        try {
            await superadminAPI.updateBusiness(editingBusiness.id, editForm);
            setEditingBusiness(null);
            loadBusinesses();
        } catch (error) {
            alert("Failed to update business");
        } finally {
            setSaving(false);
        }
    };

    const handleResetPassword = async () => {
        if (!resetPasswordBusiness || !newPassword) return;
        setResettingPassword(true);
        try {
            await superadminAPI.resetPassword(resetPasswordBusiness.id, newPassword);
            alert(`Пароль для ${resetPasswordBusiness.name} успешно изменен`);
            setResetPasswordBusiness(null);
            setNewPassword("");
        } catch (error) {
            alert("Не удалось сбросить пароль");
        } finally {
            setResettingPassword(false);
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case "pending":
                return "bg-yellow-100 text-yellow-800";
            case "confirmed":
                return "bg-blue-100 text-blue-800";
            case "completed":
                return "bg-green-100 text-green-800";
            case "cancelled":
                return "bg-red-100 text-red-800";
            default:
                return "bg-gray-100 text-gray-800";
        }
    };

    const formatDate = (dateStr: string | Date) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString("ru-RU", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
        });
    };

    return (
        <div className="min-h-screen bg-gray-100">
            {/* Header */}
            <div className="bg-gray-900 text-white px-6 py-4">
                <div className="max-w-7xl mx-auto flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <Shield className="w-8 h-8 text-purple-400" />
                        <div>
                            <h1 className="text-xl font-semibold">Super Admin</h1>
                            <p className="text-xs text-gray-400">Cita.kz Platform Management</p>
                        </div>
                    </div>
                    <button
                        onClick={onLogout}
                        className="flex items-center gap-2 px-4 py-2 bg-gray-800 rounded-lg hover:bg-gray-700 transition-colors"
                    >
                        <LogOut className="w-4 h-4" />
                        Logout
                    </button>
                </div>
            </div>

            <div className="max-w-7xl mx-auto p-6">
                {/* Stats */}
                {stats && (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                        <div className="bg-white rounded-xl shadow p-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                                    <Building2 className="w-5 h-5 text-purple-600" />
                                </div>
                                <div>
                                    <p className="text-2xl font-bold">{stats.totalBusinesses}</p>
                                    <p className="text-xs text-gray-500">Businesses</p>
                                </div>
                            </div>
                        </div>
                        <div className="bg-white rounded-xl shadow p-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                                    <Calendar className="w-5 h-5 text-blue-600" />
                                </div>
                                <div>
                                    <p className="text-2xl font-bold">{stats.totalBookings}</p>
                                    <p className="text-xs text-gray-500">Total Bookings</p>
                                </div>
                            </div>
                        </div>
                        <div className="bg-white rounded-xl shadow p-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                                    <Hand className="w-5 h-5 text-green-600" />
                                </div>
                                <div>
                                    <p className="text-2xl font-bold">{stats.totalServices}</p>
                                    <p className="text-xs text-gray-500">Services</p>
                                </div>
                            </div>
                        </div>
                        <div className="bg-white rounded-xl shadow p-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                                    <Users className="w-5 h-5 text-orange-600" />
                                </div>
                                <div>
                                    <p className="text-2xl font-bold">{stats.totalMasters}</p>
                                    <p className="text-xs text-gray-500">Masters</p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Tabs */}
                <div className="bg-white rounded-xl shadow mb-6">
                    <div className="border-b border-gray-200">
                        <div className="flex">
                            <button
                                onClick={() => setActiveTab("providers")}
                                className={`px-6 py-4 font-medium transition-colors ${activeTab === "providers"
                                    ? "text-purple-600 border-b-2 border-purple-600"
                                    : "text-gray-500 hover:text-gray-700"
                                    }`}
                            >
                                <div className="flex items-center gap-2">
                                    <Building2 className="w-4 h-4" />
                                    Providers ({stats?.totalBusinesses || 0})
                                </div>
                            </button>
                            <button
                                onClick={() => setActiveTab("clients")}
                                className={`px-6 py-4 font-medium transition-colors ${activeTab === "clients"
                                    ? "text-purple-600 border-b-2 border-purple-600"
                                    : "text-gray-500 hover:text-gray-700"
                                    }`}
                            >
                                <div className="flex items-center gap-2">
                                    <Users className="w-4 h-4" />
                                    Clients / Bookings ({stats?.totalBookings || 0})
                                </div>
                            </button>
                        </div>
                    </div>

                    {/* Providers Tab */}
                    {activeTab === "providers" && (
                        <div className="p-6">
                            {/* Search */}
                            <div className="flex items-center gap-4 mb-4">
                                <div className="flex-1 relative">
                                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input
                                        type="text"
                                        placeholder="Search by name, phone, email..."
                                        value={businessSearch}
                                        onChange={(e) => {
                                            setBusinessSearch(e.target.value);
                                            setBusinessPage(1);
                                        }}
                                        className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                                    />
                                </div>
                                <button
                                    onClick={loadBusinesses}
                                    className="p-2 text-gray-500 hover:text-purple-600 transition-colors"
                                >
                                    <RefreshCw className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Table */}
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="border-b border-gray-200">
                                            <th className="text-left py-3 px-2 text-sm font-medium text-gray-500">Business</th>
                                            <th className="text-left py-3 px-2 text-sm font-medium text-gray-500">Contact</th>
                                            <th className="text-left py-3 px-2 text-sm font-medium text-gray-500">Slug</th>
                                            <th className="text-left py-3 px-2 text-sm font-medium text-gray-500">Stats</th>
                                            <th className="text-left py-3 px-2 text-sm font-medium text-gray-500">Created</th>
                                            <th className="text-right py-3 px-2 text-sm font-medium text-gray-500">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {businessLoading ? (
                                            <tr>
                                                <td colSpan={6} className="text-center py-8">
                                                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-gray-400" />
                                                </td>
                                            </tr>
                                        ) : businesses.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="text-center py-8 text-gray-500">
                                                    No businesses found
                                                </td>
                                            </tr>
                                        ) : (
                                            businesses.map((business) => (
                                                <tr key={business.id} className="border-b border-gray-100 hover:bg-gray-50">
                                                    <td className="py-3 px-2">
                                                        <div className="font-medium">{business.name}</div>
                                                        <div className="text-xs text-gray-500">
                                                            {business.admins?.[0]?.email || "No admin"}
                                                        </div>
                                                    </td>
                                                    <td className="py-3 px-2">
                                                        <div className="text-sm">{business.phone}</div>
                                                        <div className="text-xs text-gray-500">{business.email}</div>
                                                    </td>
                                                    <td className="py-3 px-2">
                                                        <code className="bg-gray-100 px-2 py-1 rounded text-xs">
                                                            /{business.slug}
                                                        </code>
                                                    </td>
                                                    <td className="py-3 px-2">
                                                        <div className="flex gap-3 text-xs text-gray-500">
                                                            <span>{business._count?.services || 0} services</span>
                                                            <span>{business._count?.masters || 0} masters</span>
                                                            <span>{business._count?.bookings || 0} bookings</span>
                                                        </div>
                                                    </td>
                                                    <td className="py-3 px-2 text-sm text-gray-500">
                                                        {business.createdAt ? formatDate(business.createdAt) : "-"}
                                                    </td>
                                                    <td className="py-3 px-2">
                                                        <div className="flex items-center justify-end gap-2">
                                                            <button
                                                                onClick={() => handleEditBusiness(business)}
                                                                className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                                                                title="Edit"
                                                            >
                                                                <Edit2 className="w-4 h-4" />
                                                            </button>
                                                            <button
                                                                onClick={() => { setResetPasswordBusiness(business); setNewPassword(""); }}
                                                                className="p-1 text-gray-400 hover:text-orange-600 transition-colors"
                                                                title="Reset password"
                                                            >
                                                                <KeyRound className="w-4 h-4" />
                                                            </button>
                                                            <button
                                                                onClick={() => handleDeleteBusiness(business.id)}
                                                                className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                                                                title="Delete"
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Pagination */}
                            {businessTotalPages > 1 && (
                                <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
                                    <button
                                        onClick={() => setBusinessPage((p) => Math.max(1, p - 1))}
                                        disabled={businessPage === 1}
                                        className="flex items-center gap-1 px-3 py-1 text-sm text-gray-600 hover:text-purple-600 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        <ChevronLeft className="w-4 h-4" />
                                        Previous
                                    </button>
                                    <span className="text-sm text-gray-500">
                                        Page {businessPage} of {businessTotalPages}
                                    </span>
                                    <button
                                        onClick={() => setBusinessPage((p) => Math.min(businessTotalPages, p + 1))}
                                        disabled={businessPage === businessTotalPages}
                                        className="flex items-center gap-1 px-3 py-1 text-sm text-gray-600 hover:text-purple-600 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        Next
                                        <ChevronRight className="w-4 h-4" />
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Clients Tab */}
                    {activeTab === "clients" && (
                        <div className="p-6">
                            {/* Filters */}
                            <div className="flex items-center gap-4 mb-4">
                                <div className="flex-1 relative">
                                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input
                                        type="text"
                                        placeholder="Search by client name, phone..."
                                        value={bookingSearch}
                                        onChange={(e) => {
                                            setBookingSearch(e.target.value);
                                            setBookingPage(1);
                                        }}
                                        className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                                    />
                                </div>
                                <select
                                    value={bookingStatusFilter}
                                    onChange={(e) => {
                                        setBookingStatusFilter(e.target.value);
                                        setBookingPage(1);
                                    }}
                                    className="px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                                >
                                    <option value="">All statuses</option>
                                    <option value="pending">Pending</option>
                                    <option value="confirmed">Confirmed</option>
                                    <option value="completed">Completed</option>
                                    <option value="cancelled">Cancelled</option>
                                </select>
                                <button
                                    onClick={loadBookings}
                                    className="p-2 text-gray-500 hover:text-purple-600 transition-colors"
                                >
                                    <RefreshCw className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Table */}
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="border-b border-gray-200">
                                            <th className="text-left py-3 px-2 text-sm font-medium text-gray-500">Client</th>
                                            <th className="text-left py-3 px-2 text-sm font-medium text-gray-500">Business</th>
                                            <th className="text-left py-3 px-2 text-sm font-medium text-gray-500">Service</th>
                                            <th className="text-left py-3 px-2 text-sm font-medium text-gray-500">Date & Time</th>
                                            <th className="text-left py-3 px-2 text-sm font-medium text-gray-500">Status</th>
                                            <th className="text-right py-3 px-2 text-sm font-medium text-gray-500">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {bookingLoading ? (
                                            <tr>
                                                <td colSpan={6} className="text-center py-8">
                                                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-gray-400" />
                                                </td>
                                            </tr>
                                        ) : bookings.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="text-center py-8 text-gray-500">
                                                    No bookings found
                                                </td>
                                            </tr>
                                        ) : (
                                            bookings.map((booking) => (
                                                <tr key={booking.id} className="border-b border-gray-100 hover:bg-gray-50">
                                                    <td className="py-3 px-2">
                                                        <div className="font-medium">{booking.firstName}</div>
                                                        <div className="text-xs text-gray-500">{booking.phone}</div>
                                                    </td>
                                                    <td className="py-3 px-2">
                                                        <div className="text-sm">{booking.business?.name || "-"}</div>
                                                        <code className="text-xs text-gray-500">
                                                            /{booking.business?.slug}
                                                        </code>
                                                    </td>
                                                    <td className="py-3 px-2">
                                                        <div className="text-sm">{booking.service?.name || "-"}</div>
                                                        <div className="text-xs text-gray-500">
                                                            {booking.master?.name || "Any master"}
                                                        </div>
                                                    </td>
                                                    <td className="py-3 px-2">
                                                        <div className="text-sm">{formatDate(booking.date)}</div>
                                                        <div className="text-xs text-gray-500">{booking.time}</div>
                                                    </td>
                                                    <td className="py-3 px-2">
                                                        <select
                                                            value={booking.status}
                                                            onChange={(e) =>
                                                                handleUpdateBookingStatus(booking.id, e.target.value as BookingStatus)
                                                            }
                                                            className={`text-xs px-2 py-1 rounded-full border-0 ${getStatusColor(booking.status)}`}
                                                        >
                                                            <option value="pending">Pending</option>
                                                            <option value="confirmed">Confirmed</option>
                                                            <option value="completed">Completed</option>
                                                            <option value="cancelled">Cancelled</option>
                                                        </select>
                                                    </td>
                                                    <td className="py-3 px-2">
                                                        <div className="flex items-center justify-end">
                                                            <button
                                                                onClick={() => handleDeleteBooking(booking.id)}
                                                                className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Pagination */}
                            {bookingTotalPages > 1 && (
                                <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
                                    <button
                                        onClick={() => setBookingPage((p) => Math.max(1, p - 1))}
                                        disabled={bookingPage === 1}
                                        className="flex items-center gap-1 px-3 py-1 text-sm text-gray-600 hover:text-purple-600 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        <ChevronLeft className="w-4 h-4" />
                                        Previous
                                    </button>
                                    <span className="text-sm text-gray-500">
                                        Page {bookingPage} of {bookingTotalPages}
                                    </span>
                                    <button
                                        onClick={() => setBookingPage((p) => Math.min(bookingTotalPages, p + 1))}
                                        disabled={bookingPage === bookingTotalPages}
                                        className="flex items-center gap-1 px-3 py-1 text-sm text-gray-600 hover:text-purple-600 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        Next
                                        <ChevronRight className="w-4 h-4" />
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Edit Business Modal */}
            {editingBusiness && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
                        <div className="flex items-center justify-between p-4 border-b border-gray-200">
                            <h3 className="text-lg font-semibold">Edit Business</h3>
                            <button
                                onClick={() => setEditingBusiness(null)}
                                className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-4 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Business Name
                                </label>
                                <input
                                    type="text"
                                    value={editForm.name}
                                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Phone
                                </label>
                                <input
                                    type="text"
                                    value={editForm.phone}
                                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Email
                                </label>
                                <input
                                    type="email"
                                    value={editForm.email}
                                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Address
                                </label>
                                <input
                                    type="text"
                                    value={editForm.address}
                                    onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                                />
                            </div>
                        </div>
                        <div className="flex items-center justify-end gap-3 p-4 border-t border-gray-200">
                            <button
                                onClick={() => setEditingBusiness(null)}
                                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSaveBusiness}
                                disabled={saving}
                                className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50"
                            >
                                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                                Save
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* Reset Password Modal */}
            {resetPasswordBusiness && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
                        <div className="flex items-center justify-between p-4 border-b border-gray-200">
                            <h3 className="text-lg font-semibold">Сброс пароля</h3>
                            <button
                                onClick={() => setResetPasswordBusiness(null)}
                                className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-4 space-y-4">
                            <div className="bg-gray-50 p-3 rounded-lg">
                                <p className="text-sm text-gray-600">Бизнес: <span className="font-medium">{resetPasswordBusiness.name}</span></p>
                                <p className="text-sm text-gray-600">Email: <span className="font-medium">{resetPasswordBusiness.email}</span></p>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Новый пароль
                                </label>
                                <input
                                    type="text"
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    placeholder="Введите новый пароль"
                                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                                />
                            </div>
                        </div>
                        <div className="flex items-center justify-end gap-3 p-4 border-t border-gray-200">
                            <button
                                onClick={() => setResetPasswordBusiness(null)}
                                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                            >
                                Отмена
                            </button>
                            <button
                                onClick={handleResetPassword}
                                disabled={resettingPassword || !newPassword}
                                className="flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50"
                            >
                                {resettingPassword && <Loader2 className="w-4 h-4 animate-spin" />}
                                Сбросить пароль
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
