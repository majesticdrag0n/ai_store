'use client';

import { useState, useEffect, useRef } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

export default function SimulatorPage() {
    const [status, setStatus] = useState({ running: false, progress: { phase: 'idle', current: 0, total: 0, message: '' }, results: { customers: 0, products: 0, orders: 0, reviews: 0 } });
    const [params, setParams] = useState({ customers: 10, products: 10, interactions: 50 });
    const [logs, setLogs] = useState([]);
    const [starting, setStarting] = useState(false);
    const eventSourceRef = useRef(null);
    const logEndRef = useRef(null);

    useEffect(() => {
        // Fetch initial status
        fetch(`${API}/simulator/status`).then(r => r.ok ? r.json() : null).then(data => {
            if (data?.data) setStatus(data.data);
        }).catch(() => { });

        return () => {
            if (eventSourceRef.current) eventSourceRef.current.close();
        };
    }, []);

    useEffect(() => {
        if (logEndRef.current) logEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }, [logs]);

    function connectSSE() {
        if (eventSourceRef.current) eventSourceRef.current.close();

        const es = new EventSource(`${API}/simulator/events`);
        eventSourceRef.current = es;

        es.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (data.type === 'progress') {
                    setStatus(prev => ({ ...prev, running: true, progress: data.progress, results: data.results }));
                    setLogs(prev => [...prev.slice(-100), { time: new Date().toLocaleTimeString(), message: data.progress.message }]);
                } else if (data.type === 'completed') {
                    setStatus(prev => ({ ...prev, running: false, results: data.results }));
                    setLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), message: '✅ Simulation completed!' }]);
                } else if (data.type === 'connected') {
                    setLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), message: '📡 Connected to simulator' }]);
                }
            } catch { }
        };

        es.onerror = () => {
            setLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), message: '⚠️ SSE connection lost, retrying...' }]);
        };
    }

    async function startSimulation() {
        setStarting(true);
        setLogs([{ time: new Date().toLocaleTimeString(), message: '🚀 Starting simulation...' }]);

        try {
            connectSSE();
            const res = await fetch(`${API}/simulator/start`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(params),
            });
            const data = await res.json();

            if (data.success) {
                setStatus(prev => ({ ...prev, running: true }));
                setLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), message: `📋 Params: ${params.customers} customers, ${params.products} products, ${params.interactions} interactions` }]);
            } else {
                setLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), message: `❌ ${data.error || 'Failed to start'}` }]);
            }
        } catch (err) {
            setLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), message: `❌ Error: ${err.message}` }]);
        } finally {
            setStarting(false);
        }
    }

    async function stopSimulation() {
        try {
            await fetch(`${API}/simulator/stop`, { method: 'POST' });
            setStatus(prev => ({ ...prev, running: false }));
            setLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), message: '⏹️ Simulation stopped' }]);
        } catch (err) {
            console.error('Error stopping:', err);
        }
    }

    const progress = status.progress;
    const progressPct = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

    const phaseColors = {
        customers: 'from-indigo-500 to-blue-500',
        products: 'from-purple-500 to-pink-500',
        interactions: 'from-pink-500 to-rose-500',
        completed: 'from-green-500 to-emerald-500',
        error: 'from-red-500 to-red-600',
        idle: 'from-gray-500 to-gray-600',
        stopped: 'from-yellow-500 to-amber-500',
    };

    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-2xl font-bold text-white mb-2">Store Simulator</h1>
                <p className="text-gray-500">AI-driven ecommerce simulation engine</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Controls */}
                <div className="glass-card p-6 space-y-6">
                    <h3 className="text-lg font-semibold text-white">Simulation Parameters</h3>

                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm text-gray-400 mb-2">Customers to Generate</label>
                            <input
                                type="number"
                                min="1"
                                max="100"
                                value={params.customers}
                                onChange={e => setParams(p => ({ ...p, customers: parseInt(e.target.value) || 1 }))}
                                disabled={status.running}
                                className="w-full px-4 py-3 rounded-xl bg-surface-overlay border border-white/5 text-white text-sm focus:outline-none focus:border-brand-400/50 transition-colors disabled:opacity-50"
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-400 mb-2">Products to Generate</label>
                            <input
                                type="number"
                                min="1"
                                max="100"
                                value={params.products}
                                onChange={e => setParams(p => ({ ...p, products: parseInt(e.target.value) || 1 }))}
                                disabled={status.running}
                                className="w-full px-4 py-3 rounded-xl bg-surface-overlay border border-white/5 text-white text-sm focus:outline-none focus:border-brand-400/50 transition-colors disabled:opacity-50"
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-400 mb-2">Interactions to Simulate</label>
                            <input
                                type="number"
                                min="1"
                                max="1000"
                                value={params.interactions}
                                onChange={e => setParams(p => ({ ...p, interactions: parseInt(e.target.value) || 1 }))}
                                disabled={status.running}
                                className="w-full px-4 py-3 rounded-xl bg-surface-overlay border border-white/5 text-white text-sm focus:outline-none focus:border-brand-400/50 transition-colors disabled:opacity-50"
                            />
                        </div>
                    </div>

                    <div className="flex gap-3">
                        {!status.running ? (
                            <button onClick={startSimulation} disabled={starting} className="btn-primary flex-1 flex items-center justify-center gap-2">
                                {starting ? <><span className="animate-spin">⚡</span> Starting...</> : <><span>🚀</span> Start Simulation</>}
                            </button>
                        ) : (
                            <button onClick={stopSimulation} className="flex-1 px-6 py-3 rounded-xl font-semibold text-white bg-red-500/80 hover:bg-red-500 transition-colors flex items-center justify-center gap-2">
                                <span>⏹️</span> Stop
                            </button>
                        )}
                    </div>
                </div>

                {/* Progress + Results */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Progress */}
                    <div className="glass-card p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-semibold text-white">Progress</h3>
                            <span className={`text-xs font-semibold px-3 py-1 rounded-full ${status.running ? 'bg-green-500/10 text-green-400' : 'bg-gray-500/10 text-gray-400'}`}>
                                {status.running ? '● Running' : progress.phase === 'completed' ? '✓ Completed' : '○ Idle'}
                            </span>
                        </div>

                        <div className="mb-3">
                            <div className="flex justify-between text-sm mb-2">
                                <span className="text-gray-400 capitalize">{progress.phase}</span>
                                <span className="text-white font-mono">{progressPct}%</span>
                            </div>
                            <div className="w-full h-3 bg-surface-overlay rounded-full overflow-hidden">
                                <div
                                    className={`h-full bg-gradient-to-r ${phaseColors[progress.phase] || phaseColors.idle} rounded-full transition-all duration-500 ease-out`}
                                    style={{ width: `${progressPct}%` }}
                                />
                            </div>
                        </div>
                        <p className="text-sm text-gray-500">{progress.message || 'Waiting to start...'}</p>
                    </div>

                    {/* Results */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="stat-card text-center">
                            <p className="text-2xl mb-1">👤</p>
                            <p className="text-2xl font-bold text-white">{status.results.customers}</p>
                            <p className="text-xs text-gray-500">Customers</p>
                        </div>
                        <div className="stat-card text-center">
                            <p className="text-2xl mb-1">📦</p>
                            <p className="text-2xl font-bold text-white">{status.results.products}</p>
                            <p className="text-xs text-gray-500">Products</p>
                        </div>
                        <div className="stat-card text-center">
                            <p className="text-2xl mb-1">🛒</p>
                            <p className="text-2xl font-bold text-white">{status.results.orders}</p>
                            <p className="text-xs text-gray-500">Orders</p>
                        </div>
                        <div className="stat-card text-center">
                            <p className="text-2xl mb-1">⭐</p>
                            <p className="text-2xl font-bold text-white">{status.results.reviews}</p>
                            <p className="text-xs text-gray-500">Reviews</p>
                        </div>
                    </div>

                    {/* Live Logs */}
                    <div className="glass-card p-6">
                        <h3 className="text-sm font-semibold text-gray-400 mb-4">Live Activity Log</h3>
                        <div className="h-64 overflow-y-auto bg-surface/50 rounded-xl p-4 font-mono text-xs space-y-1">
                            {logs.length === 0 ? (
                                <p className="text-gray-600">Waiting for simulation to start...</p>
                            ) : (
                                logs.map((log, i) => (
                                    <div key={i} className="flex gap-3">
                                        <span className="text-gray-600 flex-shrink-0">{log.time}</span>
                                        <span className="text-gray-300">{log.message}</span>
                                    </div>
                                ))
                            )}
                            <div ref={logEndRef} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
