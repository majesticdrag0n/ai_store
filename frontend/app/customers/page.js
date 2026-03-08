'use client';

import { useState, useEffect } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

export default function CustomersPage() {
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [generating, setGenerating] = useState(false);
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState(null);

    async function fetchCustomers() {
        try {
            const res = await fetch(`${API}/customers?page=${page}&limit=20`);
            const data = await res.json();
            setCustomers(data.data || []);
            setPagination(data.pagination || null);
        } catch (err) {
            console.error('Error fetching customers:', err);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => { fetchCustomers(); }, [page]);

    async function generateCustomer() {
        setGenerating(true);
        try {
            const res = await fetch(`${API}/customers/generate`, { method: 'POST' });
            const data = await res.json();
            if (data.success) {
                fetchCustomers();
            }
        } catch (err) {
            console.error('Error generating customer:', err);
        } finally {
            setGenerating(false);
        }
    }

    return (
        <div className="space-y-8">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white mb-2">Customers</h1>
                    <p className="text-gray-500">AI-generated customer profiles</p>
                </div>
                <button
                    onClick={generateCustomer}
                    disabled={generating}
                    className="btn-primary flex items-center gap-2"
                >
                    {generating ? (
                        <><span className="animate-spin">⚡</span> Generating...</>
                    ) : (
                        <><span>🤖</span> Generate Customer</>
                    )}
                </button>
            </div>

            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[...Array(6)].map((_, i) => (
                        <div key={i} className="glass-card p-6 animate-pulse"><div className="h-32 bg-surface-overlay rounded-lg" /></div>
                    ))}
                </div>
            ) : customers.length === 0 ? (
                <div className="glass-card p-16 text-center">
                    <p className="text-6xl mb-6">👤</p>
                    <h3 className="text-xl font-semibold text-white mb-2">No Customers Yet</h3>
                    <p className="text-gray-500 mb-6">Generate your first AI customer to get started!</p>
                    <button onClick={generateCustomer} className="btn-primary">Generate First Customer</button>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {customers.map((customer) => (
                            <div key={customer.id} className="glass-card-hover p-6">
                                <div className="flex items-center gap-4 mb-4">
                                    <div className="w-12 h-12 rounded-full bg-gradient-brand flex items-center justify-center text-xl font-bold text-white">
                                        {customer.name?.[0] || '?'}
                                    </div>
                                    <div>
                                        <h3 className="font-semibold text-white">{customer.name}</h3>
                                        <p className="text-sm text-gray-500">{customer.email}</p>
                                    </div>
                                </div>
                                <div className="space-y-2 text-sm">
                                    {customer.age && (
                                        <div className="flex justify-between">
                                            <span className="text-gray-500">Age</span>
                                            <span className="text-white">{customer.age}</span>
                                        </div>
                                    )}
                                    {customer.city && (
                                        <div className="flex justify-between">
                                            <span className="text-gray-500">City</span>
                                            <span className="text-white">{customer.city}</span>
                                        </div>
                                    )}
                                    {customer.interests && customer.interests.length > 0 && (
                                        <div className="mt-3 flex flex-wrap gap-1.5">
                                            {customer.interests.map((interest, i) => (
                                                <span key={i} className="text-xs px-2 py-1 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                                                    {interest}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                    {customer.personality && (
                                        <p className="text-xs text-gray-500 mt-3 italic">"{customer.personality}"</p>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Pagination */}
                    {pagination && pagination.totalPages > 1 && (
                        <div className="flex items-center justify-center gap-4 mt-8">
                            <button
                                onClick={() => setPage(p => Math.max(1, p - 1))}
                                disabled={page <= 1}
                                className="px-4 py-2 rounded-lg bg-surface-raised text-sm text-gray-400 hover:text-white disabled:opacity-50 transition-colors"
                            >
                                ← Previous
                            </button>
                            <span className="text-sm text-gray-500">
                                Page {page} of {pagination.totalPages}
                            </span>
                            <button
                                onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))}
                                disabled={page >= pagination.totalPages}
                                className="px-4 py-2 rounded-lg bg-surface-raised text-sm text-gray-400 hover:text-white disabled:opacity-50 transition-colors"
                            >
                                Next →
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
