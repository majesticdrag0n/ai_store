'use client';

import { useState, useEffect, useRef } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

export default function SimulatorPage() {
    const [status, setStatus] = useState({ running: false, progress: { phase: 'idle', current: 0, total: 0, message: '' }, results: { customers: 0, products: 0, orders: 0, reviews: 0 } });
    const [params, setParams] = useState({ customers: '5', products: '5' });
    const [logs, setLogs] = useState([]);
    const [starting, setStarting] = useState(false);
    const eventSourceRef = useRef(null);
    const logEndRef = useRef(null);

    // Auto-sim state
    const [autoSimStatus, setAutoSimStatus] = useState({ running: false, stats: { totalActions: 0, buys: 0, reviews: 0, browses: 0 }, logs: [], lastAction: null });
    const [autoSimLogs, setAutoSimLogs] = useState([]);
    const autoLogEndRef = useRef(null);

    function handleParamChange(field, value) {
        setParams(p => ({ ...p, [field]: value }));
    }

    function handleParamBlur(field, min, max) {
        setParams(p => {
            const num = parseInt(p[field]);
            if (isNaN(num) || num < min) return { ...p, [field]: String(min) };
            if (num > max) return { ...p, [field]: String(max) };
            return { ...p, [field]: String(num) };
        });
    }

    function getNumericParams() {
        return {
            customers: parseInt(params.customers) || 1,
            products: parseInt(params.products) || 1,
        };
    }

    useEffect(() => {
        // Fetch initial status
        fetch(`${API}/simulator/status`).then(r => r.ok ? r.json() : null).then(data => {
            if (data?.data) {
                setStatus(data.data);
                if (data.data.autoSim) {
                    setAutoSimStatus(prev => ({ ...prev, ...data.data.autoSim }));
                }
            }
        }).catch(() => { });

        // Fetch auto-sim status
        fetch(`${API}/simulator/auto-status`).then(r => r.ok ? r.json() : null).then(data => {
            if (data?.data) {
                setAutoSimStatus(data.data);
                if (data.data.logs) setAutoSimLogs(data.data.logs);
            }
        }).catch(() => { });

        return () => {
            if (eventSourceRef.current) eventSourceRef.current.close();
        };
    }, []);

    useEffect(() => {
        if (logEndRef.current) logEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }, [logs]);

    useEffect(() => {
        if (autoLogEndRef.current) autoLogEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }, [autoSimLogs]);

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
                    setLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), message: '✅ Generation completed! AI customers will now interact automatically.' }]);
                } else if (data.type === 'connected') {
                    setLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), message: '📡 Connected to simulator' }]);
                    if (data.autoSim) {
                        setAutoSimStatus(prev => ({ ...prev, ...data.autoSim }));
                    }
                } else if (data.type === 'auto-sim') {
                    // Auto-sim events
                    if (data.event === 'action' && data.action) {
                        const a = data.action;
                        const emoji = a.decision?.action === 'buy' ? '🛒' : a.decision?.action === 'review' ? '⭐' : '👀';
                        setAutoSimLogs(prev => [...prev.slice(-50), {
                            time: new Date().toLocaleTimeString(),
                            message: `${emoji} ${a.customer}: ${a.decision.reason || a.decision.action}`
                        }]);
                    }
                    if (data.stats) {
                        setAutoSimStatus(prev => ({ ...prev, stats: data.stats, running: data.event !== 'stopped' }));
                    }
                    if (data.event === 'started') {
                        setAutoSimStatus(prev => ({ ...prev, running: true }));
                        setAutoSimLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), message: '🤖 Auto-simulation started' }]);
                    } else if (data.event === 'stopped') {
                        setAutoSimStatus(prev => ({ ...prev, running: false }));
                        setAutoSimLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), message: '⏹️ Auto-simulation stopped' }]);
                    } else if (data.event === 'waiting') {
                        setAutoSimLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), message: '⏳ Waiting for customers and products...' }]);
                    }
                }
            } catch { }
        };

        es.onerror = () => {
            setLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), message: '⚠️ SSE connection lost, retrying...' }]);
        };
    }

    // Connect SSE on mount
    useEffect(() => {
        connectSSE();
        return () => { if (eventSourceRef.current) eventSourceRef.current.close(); };
    }, []);

    async function startSimulation() {
        setStarting(true);
        setLogs([{ time: new Date().toLocaleTimeString(), message: '🚀 Starting generation...' }]);
    
        try {
            const res = await fetch(`${API}/simulator/start`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(getNumericParams()),
            });
            const data = await res.json();

            if (data.success) {
                setStatus(prev => ({ ...prev, running: true }));
                const np = getNumericParams();
                setLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), message: `📋 Generating ${np.customers} customers and ${np.products} products` }]);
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
            setLogs(prev => [...prev, { time: new Date().toLocaleTimeString(), message: '⏹️ Generation stopped' }]);
        } catch (err) {
            console.error('Error stopping:', err);
        }
    }

    async function toggleAutoSim() {
        try {
            if (autoSimStatus.running) {
                await fetch(`${API}/simulator/auto-stop`, { method: 'POST' });
            } else {
                await fetch(`${API}/simulator/auto-start`, { method: 'POST' });
            }
        } catch (err) {
            console.error('Error toggling auto-sim:', err);
        }
    }

    const progress = status.progress;
    const progressPct = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

    const phaseColors = {
        customers: 'from-indigo-500 to-blue-500',
        products: 'from-purple-500 to-pink-500',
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

            {/* Auto-Sim Status Card */}
            <div className="glass-card p-6 border border-brand-400/20">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                        <span className="text-2xl">🤖</span>
                        <div>
                            <h3 className="text-lg font-semibold text-white">AI Customer Agents</h3>
                            <p className="text-sm text-gray-500">Each customer uses AI to make autonomous decisions</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <span className={`text-xs font-semibold px-3 py-1 rounded-full ${autoSimStatus.running ? 'bg-green-500/10 text-green-400 animate-pulse' : 'bg-gray-500/10 text-gray-400'}`}>
                            {autoSimStatus.running ? '● Agents Active' : '○ Agents Paused'}
                        </span>
                        <button onClick={toggleAutoSim} className={`px-4 py-2 rounded-xl font-semibold text-sm transition-colors ${autoSimStatus.running ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30' : 'bg-green-500/20 text-green-400 hover:bg-green-500/30'}`}>
                            {autoSimStatus.running ? '⏹️ Pause Agents' : '▶️ Start Agents'}
                        </button>
                    </div>
                </div>

                {/* Stats Row */}
                <div className="grid grid-cols-4 gap-4 mb-4">
                    <div className="bg-surface-overlay rounded-xl p-3 text-center">
                        <p className="text-xl font-bold text-white">{autoSimStatus.stats.totalActions}</p>
                        <p className="text-xs text-gray-500">Total Actions</p>
                    </div>
                    <div className="bg-surface-overlay rounded-xl p-3 text-center">
                        <p className="text-xl font-bold text-green-400">{autoSimStatus.stats.buys}</p>
                        <p className="text-xs text-gray-500">🛒 Purchases</p>
                    </div>
                    <div className="bg-surface-overlay rounded-xl p-3 text-center">
                        <p className="text-xl font-bold text-yellow-400">{autoSimStatus.stats.reviews}</p>
                        <p className="text-xs text-gray-500">⭐ Reviews</p>
                    </div>
                    <div className="bg-surface-overlay rounded-xl p-3 text-center">
                        <p className="text-xl font-bold text-blue-400">{autoSimStatus.stats.browses}</p>
                        <p className="text-xs text-gray-500">👀 Browses</p>
                    </div>
                </div>

                {/* Auto-Sim Live Log */}
                <div className="h-48 overflow-y-auto bg-surface/50 rounded-xl p-4 font-mono text-xs space-y-1">
                    {autoSimLogs.length === 0 ? (
                        <p className="text-gray-600">Waiting for AI agent activity...</p>
                    ) : (
                        autoSimLogs.map((log, i) => (
                            <div key={i} className="flex gap-3">
                                <span className="text-gray-600 flex-shrink-0">{log.time}</span>
                                <span className="text-gray-300">{log.message}</span>
                            </div>
                        ))
                    )}
                    <div ref={autoLogEndRef} />
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Controls — Generate Customers & Products */}
                <div className="glass-card p-6 space-y-6">
                    <h3 className="text-lg font-semibold text-white">Generate Data</h3>
                    <p className="text-xs text-gray-500">Create customers & products for the AI agents to interact with</p>

                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm text-gray-400 mb-2">Customers to Generate</label>
                            <input
                                type="number"
                                min="0"
                                max="100"
                                value={params.customers}
                                onChange={e => handleParamChange('customers', e.target.value)}
                                onBlur={() => handleParamBlur('customers', 0, 100)}
                                disabled={status.running}
                                className="w-full px-4 py-3 rounded-xl bg-surface-overlay border border-white/5 text-white text-sm focus:outline-none focus:border-brand-400/50 transition-colors disabled:opacity-50"
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-400 mb-2">Products to Generate</label>
                            <input
                                type="number"
                                min="0"
                                max="100"
                                value={params.products}
                                onChange={e => handleParamChange('products', e.target.value)}
                                onBlur={() => handleParamBlur('products', 0, 100)}
                                disabled={status.running}
                                className="w-full px-4 py-3 rounded-xl bg-surface-overlay border border-white/5 text-white text-sm focus:outline-none focus:border-brand-400/50 transition-colors disabled:opacity-50"
                            />
                        </div>
                    </div>

                    <div className="flex gap-3">
                        {!status.running ? (
                            <button onClick={startSimulation} disabled={starting} className="btn-primary flex-1 flex items-center justify-center gap-2">
                                {starting ? <><span className="animate-spin">⚡</span> Generating...</> : <><span>🚀</span> Generate</>}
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
                            <h3 className="text-lg font-semibold text-white">Generation Progress</h3>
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

                    {/* Generation Log */}
                    <div className="glass-card p-6">
                        <h3 className="text-sm font-semibold text-gray-400 mb-4">Generation Log</h3>
                        <div className="h-48 overflow-y-auto bg-surface/50 rounded-xl p-4 font-mono text-xs space-y-1">
                            {logs.length === 0 ? (
                                <p className="text-gray-600">Waiting for generation to start...</p>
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
