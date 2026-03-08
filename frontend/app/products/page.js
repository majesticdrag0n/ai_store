'use client';

import { useState, useEffect } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

export default function ProductsPage() {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [generating, setGenerating] = useState(false);
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState(null);

    async function fetchProducts() {
        try {
            const res = await fetch(`${API}/products?page=${page}&limit=20`);
            const data = await res.json();
            setProducts(data.data || []);
            setPagination(data.pagination || null);
        } catch (err) {
            console.error('Error fetching products:', err);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => { fetchProducts(); }, [page]);

    async function generateProduct() {
        setGenerating(true);
        try {
            const res = await fetch(`${API}/products/generate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
            const data = await res.json();
            if (data.success) fetchProducts();
        } catch (err) {
            console.error('Error generating product:', err);
        } finally {
            setGenerating(false);
        }
    }

    const categoryColors = {
        Electronics: 'from-blue-500/20 to-cyan-500/20 border-blue-500/30',
        Fashion: 'from-pink-500/20 to-rose-500/20 border-pink-500/30',
        Home: 'from-amber-500/20 to-orange-500/20 border-amber-500/30',
        Food: 'from-green-500/20 to-emerald-500/20 border-green-500/30',
        Health: 'from-teal-500/20 to-cyan-500/20 border-teal-500/30',
        Sports: 'from-red-500/20 to-orange-500/20 border-red-500/30',
        Books: 'from-violet-500/20 to-purple-500/20 border-violet-500/30',
    };

    function StarRating({ rating }) {
        const stars = Math.round(parseFloat(rating) || 0);
        return (
            <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map(s => (
                    <span key={s} className={`text-sm ${s <= stars ? 'text-yellow-400' : 'text-gray-600'}`}>★</span>
                ))}
                <span className="text-xs text-gray-500 ml-1">({parseFloat(rating || 0).toFixed(1)})</span>
            </div>
        );
    }

    return (
        <div className="space-y-8">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white mb-2">Products</h1>
                    <p className="text-gray-500">AI-generated product catalog</p>
                </div>
                <button onClick={generateProduct} disabled={generating} className="btn-primary flex items-center gap-2">
                    {generating ? <><span className="animate-spin">⚡</span> Generating...</> : <><span>🤖</span> Generate Product</>}
                </button>
            </div>

            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {[...Array(8)].map((_, i) => (
                        <div key={i} className="glass-card p-6 animate-pulse"><div className="h-44 bg-surface-overlay rounded-lg" /></div>
                    ))}
                </div>
            ) : products.length === 0 ? (
                <div className="glass-card p-16 text-center">
                    <p className="text-6xl mb-6">📦</p>
                    <h3 className="text-xl font-semibold text-white mb-2">No Products Yet</h3>
                    <p className="text-gray-500 mb-6">Generate your first AI product to start building your catalog!</p>
                    <button onClick={generateProduct} className="btn-primary">Generate First Product</button>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        {products.map((product) => {
                            const catColor = categoryColors[product.category] || 'from-gray-500/20 to-gray-500/20 border-gray-500/30';
                            return (
                                <div key={product.id} className="glass-card-hover overflow-hidden">
                                    {/* Category banner */}
                                    <div className={`h-24 bg-gradient-to-br ${catColor} flex items-center justify-center`}>
                                        <span className="text-4xl opacity-60">
                                            {product.category === 'Electronics' ? '💻' :
                                                product.category === 'Fashion' ? '👗' :
                                                    product.category === 'Home' ? '🏠' :
                                                        product.category === 'Food' ? '🍕' :
                                                            product.category === 'Health' ? '💊' :
                                                                product.category === 'Sports' ? '⚽' :
                                                                    product.category === 'Books' ? '📚' : '📦'}
                                        </span>
                                    </div>
                                    <div className="p-5">
                                        <div className="flex items-start justify-between mb-2">
                                            <h3 className="font-semibold text-white text-sm leading-tight flex-1">{product.name}</h3>
                                            <span className="text-lg font-bold text-green-400 ml-2">${parseFloat(product.price || 0).toFixed(2)}</span>
                                        </div>
                                        <p className="text-xs text-gray-500 mb-3 line-clamp-2">{product.description}</p>
                                        <StarRating rating={product.rating} />
                                        <div className="flex items-center justify-between mt-3 pt-3 border-t border-white/5">
                                            <span className="text-xs px-2 py-1 rounded-full bg-surface-overlay text-gray-400">{product.category}</span>
                                            <span className="text-xs text-gray-500">{product.stock} in stock</span>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {pagination && pagination.totalPages > 1 && (
                        <div className="flex items-center justify-center gap-4 mt-8">
                            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}
                                className="px-4 py-2 rounded-lg bg-surface-raised text-sm text-gray-400 hover:text-white disabled:opacity-50 transition-colors">← Previous</button>
                            <span className="text-sm text-gray-500">Page {page} of {pagination.totalPages}</span>
                            <button onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))} disabled={page >= pagination.totalPages}
                                className="px-4 py-2 rounded-lg bg-surface-raised text-sm text-gray-400 hover:text-white disabled:opacity-50 transition-colors">Next →</button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
