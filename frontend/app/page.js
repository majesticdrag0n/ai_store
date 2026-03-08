'use client';

import { useState, useEffect } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

function StatsCard({ label, value, icon, color, delay = 0 }) {
    return (
        <div className="stat-card group" style={{ animationDelay: `${delay}ms` }}>
            <div className="flex items-center justify-between mb-4">
                <span className="text-3xl">{icon}</span>
                <span className={`text-xs font-semibold px-3 py-1 rounded-full ${color}`}>Live</span>
            </div>
            <p className="text-3xl font-bold text-white mb-1">{value}</p>
            <p className="text-sm text-gray-500">{label}</p>
        </div>
    );
}

function RecentOrders({ orders }) {
    if (!orders || orders.length === 0) {
        return (
            <div className="text-center py-12 text-gray-500">
                <p className="text-4xl mb-4">📋</p>
                <p>No orders yet. Run the simulator to generate data!</p>
            </div>
        );
    }

    return (
        <div className="overflow-x-auto">
            <table className="w-full">
                <thead>
                    <tr className="border-b border-white/10">
                        <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Order ID</th>
                        <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Customer</th>
                        <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Product</th>
                        <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Total</th>
                        <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                    </tr>
                </thead>
                <tbody>
                    {orders.map((order) => (
                        <tr key={order.id} className="table-row">
                            <td className="py-3 px-4 text-sm font-mono text-indigo-400">#{order.id}</td>
                            <td className="py-3 px-4 text-sm text-white">{order.customer_name || `Customer #${order.customer_id}`}</td>
                            <td className="py-3 px-4 text-sm text-gray-300">{order.product_name || `Product #${order.product_id}`}</td>
                            <td className="py-3 px-4 text-sm font-semibold text-green-400">${parseFloat(order.total_price || 0).toFixed(2)}</td>
                            <td className="py-3 px-4">
                                <StatusBadge status={order.status} />
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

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

export default function DashboardPage() {
    const [stats, setStats] = useState({ customers: 0, products: 0, orders: 0, revenue: 0 });
    const [recentOrders, setRecentOrders] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function fetchData() {
            try {
                const [customerStats, productStats, orderStats, ordersData] = await Promise.all([
                    fetch(`${API}/customers/stats/overview`).then(r => r.ok ? r.json() : { data: {} }),
                    fetch(`${API}/products/stats/overview`).then(r => r.ok ? r.json() : { data: {} }),
                    fetch(`${API}/orders/stats/overview`).then(r => r.ok ? r.json() : { data: {} }),
                    fetch(`${API}/orders?limit=10`).then(r => r.ok ? r.json() : { data: [] }),
                ]);

                setStats({
                    customers: parseInt(customerStats?.data?.total || 0),
                    products: parseInt(productStats?.data?.total || 0),
                    orders: parseInt(orderStats?.data?.total_orders || 0),
                    revenue: parseFloat(orderStats?.data?.total_revenue || 0),
                });
                setRecentOrders(ordersData?.data || []);
            } catch (err) {
                console.error('Dashboard fetch error:', err);
            } finally {
                setLoading(false);
            }
        }
        fetchData();
        const interval = setInterval(fetchData, 10000);
        return () => clearInterval(interval);
    }, []);

    if (loading) {
        return (
            <div className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {[...Array(4)].map((_, i) => (
                        <div key={i} className="stat-card animate-pulse"><div className="h-20 bg-surface-overlay rounded-lg" /></div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-2xl font-bold text-white mb-2">Dashboard Overview</h1>
                <p className="text-gray-500">Real-time metrics from your AI-powered store</p>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatsCard icon="👤" label="Total Customers" value={stats.customers.toLocaleString()} color="bg-indigo-500/10 text-indigo-400" delay={0} />
                <StatsCard icon="📦" label="Total Products" value={stats.products.toLocaleString()} color="bg-purple-500/10 text-purple-400" delay={100} />
                <StatsCard icon="🛒" label="Total Orders" value={stats.orders.toLocaleString()} color="bg-pink-500/10 text-pink-400" delay={200} />
                <StatsCard icon="💰" label="Total Revenue" value={`$${stats.revenue.toLocaleString()}`} color="bg-green-500/10 text-green-400" delay={300} />
            </div>

            {/* Recent Orders */}
            <div className="glass-card p-6">
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-lg font-semibold text-white">Recent Orders</h2>
                    <a href="/orders" className="text-sm text-indigo-400 hover:text-indigo-300 transition-colors">View All →</a>
                </div>
                <RecentOrders orders={recentOrders} />
            </div>
        </div>
    );
}
