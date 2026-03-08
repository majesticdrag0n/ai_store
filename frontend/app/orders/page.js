'use client';

import { useState, useEffect } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

function StatusBadge({ status }) {
    const colors = {
        pending: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
        processing: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
        shipped: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
        delivered: 'bg-green-500/10 text-green-400 border-green-500/20',
    };
    return (
        <span className={`text-xs font-medium px-2.5 py-1 rounded-full border ${colors[status] || colors.pending}`}>
            {status}
        </span>
    );
}

export default function OrdersPage() {
    const [orders, setOrders] = useState([]);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState(null);

    async function fetchData() {
        try {
            const [ordersRes, statsRes] = await Promise.all([
                fetch(`${API}/orders?page=${page}&limit=20`).then(r => r.ok ? r.json() : { data: [] }),
                fetch(`${API}/orders/stats/overview`).then(r => r.ok ? r.json() : { data: {} }),
            ]);
            setOrders(ordersRes.data || []);
            setPagination(ordersRes.pagination || null);
            setStats(statsRes.data || null);
        } catch (err) {
            console.error('Error fetching orders:', err);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => { fetchData(); }, [page]);

    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-2xl font-bold text-white mb-2">Orders</h1>
                <p className="text-gray-500">Complete order history with analytics</p>
            </div>

            {/* Stats Row */}
            {stats && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="stat-card">
                        <p className="text-sm text-gray-500 mb-1">Total Orders</p>
                        <p className="text-2xl font-bold text-white">{parseInt(stats.total_orders || 0).toLocaleString()}</p>
                    </div>
                    <div className="stat-card">
                        <p className="text-sm text-gray-500 mb-1">Total Revenue</p>
                        <p className="text-2xl font-bold text-green-400">${parseFloat(stats.total_revenue || 0).toLocaleString()}</p>
                    </div>
                    <div className="stat-card">
                        <p className="text-sm text-gray-500 mb-1">Avg Order Value</p>
                        <p className="text-2xl font-bold text-purple-400">${parseFloat(stats.avg_order_value || 0).toFixed(2)}</p>
                    </div>
                    <div className="stat-card">
                        <p className="text-sm text-gray-500 mb-1">Unique Customers</p>
                        <p className="text-2xl font-bold text-indigo-400">{parseInt(stats.unique_customers || 0).toLocaleString()}</p>
                    </div>
                </div>
            )}

            {/* Status breakdown */}
            {stats?.by_status && stats.by_status.length > 0 && (
                <div className="glass-card p-6">
                    <h3 className="text-sm font-semibold text-gray-400 mb-4">Order Status Breakdown</h3>
                    <div className="flex gap-6 flex-wrap">
                        {stats.by_status.map((s) => (
                            <div key={s.status} className="flex items-center gap-3">
                                <StatusBadge status={s.status} />
                                <span className="text-lg font-semibold text-white">{s.count}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Orders Table */}
            <div className="glass-card p-6">
                <h3 className="text-lg font-semibold text-white mb-4">Order History</h3>
                {loading ? (
                    <div className="space-y-3">{[...Array(5)].map((_, i) => <div key={i} className="h-12 bg-surface-overlay rounded animate-pulse" />)}</div>
                ) : orders.length === 0 ? (
                    <div className="text-center py-12 text-gray-500">
                        <p className="text-4xl mb-4">🛒</p>
                        <p>No orders yet. Run the simulator to generate some!</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-white/10">
                                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">ID</th>
                                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Customer</th>
                                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Product</th>
                                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Qty</th>
                                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Total</th>
                                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Date</th>
                                </tr>
                            </thead>
                            <tbody>
                                {orders.map((order) => (
                                    <tr key={order.id} className="table-row">
                                        <td className="py-3 px-4 text-sm font-mono text-indigo-400">#{order.id}</td>
                                        <td className="py-3 px-4 text-sm text-white">{order.customer_name || `#${order.customer_id}`}</td>
                                        <td className="py-3 px-4 text-sm text-gray-300">{order.product_name || `#${order.product_id}`}</td>
                                        <td className="py-3 px-4 text-sm text-gray-400">{order.quantity}</td>
                                        <td className="py-3 px-4 text-sm font-semibold text-green-400">${parseFloat(order.total_price || 0).toFixed(2)}</td>
                                        <td className="py-3 px-4"><StatusBadge status={order.status} /></td>
                                        <td className="py-3 px-4 text-sm text-gray-500">{new Date(order.created_at).toLocaleDateString()}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {pagination && pagination.totalPages > 1 && (
                    <div className="flex items-center justify-center gap-4 mt-6 pt-4 border-t border-white/5">
                        <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}
                            className="px-4 py-2 rounded-lg bg-surface-raised text-sm text-gray-400 hover:text-white disabled:opacity-50 transition-colors">← Previous</button>
                        <span className="text-sm text-gray-500">Page {page} of {pagination.totalPages}</span>
                        <button onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))} disabled={page >= pagination.totalPages}
                            className="px-4 py-2 rounded-lg bg-surface-raised text-sm text-gray-400 hover:text-white disabled:opacity-50 transition-colors">Next →</button>
                    </div>
                )}
            </div>
        </div>
    );
}
