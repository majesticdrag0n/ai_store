const express = require('express');
const cors = require('cors');
const { query } = require('../../shared/db');
const { SERVICES } = require('../../shared/constants');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.SIMULATOR_SERVICE_PORT || 3004;
const AUTO_SIM_ENABLED = (process.env.AUTO_SIM_ENABLED || 'true') === 'true';
const AUTO_SIM_DELAY_MS = parseInt(process.env.AUTO_SIM_DELAY_MS || '30000');
const AUTO_SIM_STARTUP_DELAY_MS = parseInt(process.env.AUTO_SIM_STARTUP_DELAY_MS || '15000');

// --- Manual simulation state (unchanged) ---
let simulation = {
    running: false,
    progress: { phase: 'idle', current: 0, total: 0, message: '' },
    results: { customers: 0, products: 0, orders: 0, reviews: 0 },
    clients: [],
};

// --- Auto-sim state ---
let autoSim = {
    running: false,
    stats: { totalActions: 0, buys: 0, reviews: 0, browses: 0, fulfillments: 0 },
    lastAction: null,
    logs: [],
    cachedCustomers: [],
    cachedProducts: [],
    refreshCounter: 0,
};
let autoSimTimer = null;

// =============================================
// SSE (shared between manual + auto-sim)
// =============================================
app.get('/health', (req, res) => res.json({ status: 'ok', service: 'simulator-service' }));

app.get('/simulator/events', (req, res) => {
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': '*',
    });

    res.write(`data: ${JSON.stringify({ 
        type: 'connected', 
        simulation: { running: simulation.running, progress: simulation.progress, results: simulation.results }, 
        autoSim: { running: autoSim.running, stats: autoSim.stats } 
    })}\n\n`);
    simulation.clients.push(res);

    req.on('close', () => {
        simulation.clients = simulation.clients.filter(c => c !== res);
    });
});

function broadcast(data) {
    simulation.clients.forEach(client => {
        client.write(`data: ${JSON.stringify(data)}\n\n`);
    });
}

function updateProgress(phase, current, total, message) {
    simulation.progress = { phase, current, total, message };
    broadcast({ type: 'progress', progress: simulation.progress, results: simulation.results });
}

// =============================================
// Manual Simulation (generate customers & products)
// =============================================
app.post('/simulator/start', async (req, res) => {
    if (simulation.running) {
        return res.status(400).json({ error: 'Simulation already running' });
    }

    const { customers = 10, products = 10 } = req.body;

    simulation.running = true;
    simulation.results = { customers: 0, products: 0, orders: 0, reviews: 0 };

    res.json({ success: true, message: 'Simulation started', params: { customers, products } });

    runManualSimulation(customers, products).catch(err => {
        console.error('Simulation error:', err);
        simulation.running = false;
        updateProgress('error', 0, 0, `Error: ${err.message}`);
    });
});

app.post('/simulator/stop', (req, res) => {
    simulation.running = false;
    updateProgress('stopped', 0, 0, 'Simulation stopped by user');
    res.json({ success: true, message: 'Simulation stopped' });
});

app.get('/simulator/status', (req, res) => {
    res.json({
        success: true,
        data: {
            running: simulation.running,
            progress: simulation.progress,
            results: simulation.results,
            autoSim: { running: autoSim.running, stats: autoSim.stats, lastAction: autoSim.lastAction },
        },
    });
});

// Manual simulation: generate customers & products only
async function runManualSimulation(numCustomers, numProducts) {
    try {
        // Phase 1: Generate customers
        if (numCustomers > 0) {
            updateProgress('customers', 0, numCustomers, 'Generating customers...');
            for (let i = 0; i < numCustomers && simulation.running; i++) {
                try {
                    const response = await fetch(`${SERVICES.CUSTOMER}/customers/generate`, { method: 'POST' });
                    const data = await response.json();
                    if (data.success && data.data?.id) {
                        simulation.results.customers++;
                    }
                } catch (err) {
                    console.error(`Customer generation ${i} failed:`, err.message);
                }
                updateProgress('customers', i + 1, numCustomers, `Generated customer ${i + 1}/${numCustomers}`);
                await delay(2000);
            }
        }

        if (!simulation.running) return;

        // Phase 2: Generate products
        if (numProducts > 0) {
            updateProgress('products', 0, numProducts, 'Generating products...');
            const categories = ['Electronics', 'Fashion', 'Home', 'Food', 'Health', 'Sports', 'Books'];
            for (let i = 0; i < numProducts && simulation.running; i++) {
                try {
                    const category = categories[Math.floor(Math.random() * categories.length)];
                    const response = await fetch(`${SERVICES.PRODUCT}/products/generate`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ category }),
                    });
                    const data = await response.json();
                    if (data.success && data.data?.id) {
                        simulation.results.products++;
                    }
                } catch (err) {
                    console.error(`Product generation ${i} failed:`, err.message);
                }
                updateProgress('products', i + 1, numProducts, `Generated product ${i + 1}/${numProducts}`);
                await delay(2000);
            }
        }

        simulation.running = false;
        updateProgress('completed', numProducts, numProducts, 'Generation completed! AI customers will now interact automatically.');
        broadcast({ type: 'completed', results: simulation.results });

        // Refresh auto-sim cache so new customers/products are picked up immediately
        await refreshAutoSimCache();

    } catch (err) {
        simulation.running = false;
        updateProgress('error', 0, 0, err.message);
    }
}

// =============================================
// Auto-Sim: AI-Agent Decision Loop
// =============================================
app.get('/simulator/auto-status', (req, res) => {
    res.json({
        success: true,
        data: {
            running: autoSim.running,
            stats: autoSim.stats,
            lastAction: autoSim.lastAction,
            logs: autoSim.logs.slice(-20),
            delayMs: AUTO_SIM_DELAY_MS,
        },
    });
});

app.post('/simulator/auto-start', (req, res) => {
    if (autoSim.running) {
        return res.status(400).json({ error: 'Auto-simulation already running' });
    }
    startAutoSim();
    res.json({ success: true, message: 'Auto-simulation started' });
});

app.post('/simulator/auto-stop', (req, res) => {
    stopAutoSim();
    res.json({ success: true, message: 'Auto-simulation stopped' });
});

function startAutoSim() {
    if (autoSim.running) return;
    autoSim.running = true;
    autoSim.refreshCounter = 0;
    console.log('🤖 Auto-simulation STARTED');
    addAutoLog('🤖 Auto-simulation started — AI customers are now making decisions');
    broadcast({ type: 'auto-sim', event: 'started', stats: autoSim.stats });
    runAutoSimLoop();
}

function stopAutoSim() {
    autoSim.running = false;
    if (autoSimTimer) {
        clearTimeout(autoSimTimer);
        autoSimTimer = null;
    }
    console.log('⏹️ Auto-simulation STOPPED');
    addAutoLog('⏹️ Auto-simulation stopped');
    broadcast({ type: 'auto-sim', event: 'stopped', stats: autoSim.stats });
}

function addAutoLog(message) {
    const entry = { time: new Date().toLocaleTimeString(), message };
    autoSim.logs.push(entry);
    if (autoSim.logs.length > 50) autoSim.logs = autoSim.logs.slice(-50);
    return entry;
}

async function refreshAutoSimCache() {
    try {
        const [customersRes, productsRes] = await Promise.all([
            query('SELECT * FROM customers ORDER BY created_at DESC'),
            query('SELECT * FROM products WHERE stock > 0 ORDER BY created_at DESC'),
        ]);
        autoSim.cachedCustomers = customersRes.rows;
        autoSim.cachedProducts = productsRes.rows;
        console.log(`📦 Auto-sim cache refreshed: ${autoSim.cachedCustomers.length} customers, ${autoSim.cachedProducts.length} products`);
    } catch (err) {
        console.error('Failed to refresh auto-sim cache:', err.message);
    }
}

async function runAutoSimLoop() {
    if (!autoSim.running) return;

    try {
        // Refresh cache every 10 ticks or if empty
        if (autoSim.refreshCounter % 10 === 0 || autoSim.cachedCustomers.length === 0 || autoSim.cachedProducts.length === 0) {
            await refreshAutoSimCache();
        }
        autoSim.refreshCounter++;

        if (autoSim.cachedCustomers.length === 0 || autoSim.cachedProducts.length === 0) {
            addAutoLog('⏳ Waiting for customers and products to be created...');
            broadcast({ type: 'auto-sim', event: 'waiting', stats: autoSim.stats });
        } else {
            // Pick whether to do a customer action or an order fulfillment step
            if (Math.random() < 0.7) {
                await runSingleAgentTick();
            } else {
                await runFulfillmentTick();
            }
        }

    } catch (err) {
        console.error('Auto-sim tick error:', err.message);
        addAutoLog(`⚠️ Error: ${err.message}`);
    }

    // Schedule next tick
    if (autoSim.running) {
        if (autoSimTimer) clearTimeout(autoSimTimer);
        autoSimTimer = setTimeout(runAutoSimLoop, AUTO_SIM_DELAY_MS);
    }
}

async function runSingleAgentTick() {
    // 1. Pick a random customer
    const customer = autoSim.cachedCustomers[Math.floor(Math.random() * autoSim.cachedCustomers.length)];

    // 2. Get their purchase history
    let purchaseHistory = [];
    try {
        const historyRes = await query(
            `SELECT o.product_id, p.name, p.category FROM orders o
             JOIN products p ON o.product_id = p.id
             WHERE o.customer_id = $1
             ORDER BY o.created_at DESC LIMIT 10`,
            [customer.id]
        );
        purchaseHistory = historyRes.rows;
    } catch (err) {
        console.error('Failed to get purchase history:', err.message);
    }

    // 3. Ask AI for a decision
    let decision;
    try {
        const aiRes = await fetch(`${SERVICES.AI}/generate/decision`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                customer,
                products: autoSim.cachedProducts,
                purchaseHistory,
            }),
        });
        const aiData = await aiRes.json();
        decision = aiData.success ? aiData.data : null;
    } catch (err) {
        console.error('AI decision fetch error:', err.message);
    }

    if (!decision || !decision.action) {
        addAutoLog(`⚠️ ${customer.name} — AI couldn't decide, skipping`);
        return;
    }

    // 4. Execute the decision
    autoSim.lastAction = { customer: customer.name, decision, timestamp: new Date().toISOString() };

    if (decision.action === 'buy') {
        await executeBuy(customer, decision);
    } else if (decision.action === 'review') {
        await executeReview(customer, decision);
    } else {
        // browse
        autoSim.stats.browses++;
        autoSim.stats.totalActions++;
        const logMsg = `👀 ${customer.name} browsed the store — "${decision.reason || 'just looking'}"`;
        addAutoLog(logMsg);
    }

    broadcast({
        type: 'auto-sim',
        event: 'action',
        action: autoSim.lastAction,
        stats: autoSim.stats,
    });
}

async function executeBuy(customer, decision) {
    try {
        const response = await fetch(`${SERVICES.ORDER}/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                customer_id: customer.id,
                product_id: decision.product_id,
                quantity: decision.quantity || 1,
            }),
        });
        const data = await response.json();

        if (data.success) {
            autoSim.stats.buys++;
            autoSim.stats.totalActions++;
            const product = autoSim.cachedProducts.find(p => p.id === decision.product_id);
            const productName = product?.name || `Product #${decision.product_id}`;
            addAutoLog(`🛒 ${customer.name} bought ${decision.quantity || 1}x "${productName}" — "${decision.reason || ''}"`);
        } else {
            addAutoLog(`⚠️ ${customer.name} tried to buy but failed: ${data.error || 'unknown error'}`);
        }
    } catch (err) {
        addAutoLog(`⚠️ ${customer.name} buy failed: ${err.message}`);
    }
}

async function executeReview(customer, decision) {
    try {
        // Write a review directly to DB
        await query(
            'INSERT INTO reviews (customer_id, product_id, rating, comment) VALUES ($1, $2, $3, $4)',
            [customer.id, decision.product_id, decision.rating || 4, decision.comment || 'Great product!']
        );
        autoSim.stats.reviews++;
        autoSim.stats.totalActions++;
        const product = autoSim.cachedProducts.find(p => p.id === decision.product_id);
        const productName = product?.name || `Product #${decision.product_id}`;
        addAutoLog(`⭐ ${customer.name} reviewed "${productName}" (${decision.rating || 4}/5) — "${decision.comment || ''}"`);
    } catch (err) {
        addAutoLog(`⚠️ ${customer.name} review failed: ${err.message}`);
    }
}

async function runFulfillmentTick() {
    try {
        // Find orders that are not delivered yet
        const pendingOrdersRes = await query(
            "SELECT o.id, o.status, c.name as customer_name, p.name as product_name FROM orders o JOIN customers c ON o.customer_id = c.id JOIN products p ON o.product_id = p.id WHERE o.status != 'delivered' ORDER BY random() LIMIT 1"
        );

        if (pendingOrdersRes.rows.length === 0) return; // Nothing to fulfill
        
        const order = pendingOrdersRes.rows[0];
        const statusFlow = ['pending', 'processing', 'packaging', 'shipped', 'warehouse', 'delivered'];
        
        const currentIndex = statusFlow.indexOf(order.status);
        if (currentIndex === -1 || currentIndex === statusFlow.length - 1) return;

        const nextStatus = statusFlow[currentIndex + 1];

        // Update the order via the new endpoint we just created
        const res = await fetch(`${SERVICES.ORDER}/orders/${order.id}/status`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: nextStatus }),
        });

        if (res.ok) {
            autoSim.stats.fulfillments = (autoSim.stats.fulfillments || 0) + 1;
            autoSim.stats.totalActions++;
            
            let emoji = '📦';
            if (nextStatus === 'processing') emoji = '⚙️';
            if (nextStatus === 'packaging') emoji = '🎁';
            if (nextStatus === 'shipped') emoji = '🚚';
            if (nextStatus === 'warehouse') emoji = '🏢';
            if (nextStatus === 'delivered') emoji = '✅';

            const logMsg = `${emoji} Order for ${order.customer_name} ("${order.product_name}") is now ${nextStatus.toUpperCase()}`;
            addAutoLog(logMsg);
            
            autoSim.lastAction = { customer: 'System Log', decision: { action: 'fulfillment', reason: logMsg }, timestamp: new Date().toISOString() };
            broadcast({
                type: 'auto-sim',
                event: 'action',
                action: autoSim.lastAction,
                stats: autoSim.stats,
            });
        }
    } catch (err) {
        console.error('Fulfillment error:', err.message);
    }
}

function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// =============================================
// Start Server + Auto-Sim
// =============================================
app.listen(PORT, () => {
    console.log(`🎮 Simulator Service running on port ${PORT}`);

    if (AUTO_SIM_ENABLED) {
        console.log(`🤖 Auto-simulation will start in ${AUTO_SIM_STARTUP_DELAY_MS / 1000}s (every ${AUTO_SIM_DELAY_MS / 1000}s per tick)`);
        setTimeout(() => {
            startAutoSim();
        }, AUTO_SIM_STARTUP_DELAY_MS);
    }
});
