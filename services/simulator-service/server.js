const express = require('express');
const cors = require('cors');
const { query } = require('../../shared/db');
const { SERVICES } = require('../../shared/constants');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.SIMULATOR_SERVICE_PORT || 3004;

let simulation = {
    running: false,
    progress: { phase: 'idle', current: 0, total: 0, message: '' },
    results: { customers: 0, products: 0, orders: 0, reviews: 0 },
    clients: [],
};

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'simulator-service' }));

// SSE endpoint for live progress
app.get('/simulator/events', (req, res) => {
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': '*',
    });

    res.write(`data: ${JSON.stringify({ type: 'connected', simulation })}\n\n`);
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

// Start simulation
app.post('/simulator/start', async (req, res) => {
    if (simulation.running) {
        return res.status(400).json({ error: 'Simulation already running' });
    }

    const { customers = 10, products = 10, interactions = 50 } = req.body;

    simulation.running = true;
    simulation.results = { customers: 0, products: 0, orders: 0, reviews: 0 };

    res.json({ success: true, message: 'Simulation started', params: { customers, products, interactions } });

    // Run async
    runSimulation(customers, products, interactions).catch(err => {
        console.error('Simulation error:', err);
        simulation.running = false;
        updateProgress('error', 0, 0, `Error: ${err.message}`);
    });
});

// Stop simulation
app.post('/simulator/stop', (req, res) => {
    simulation.running = false;
    updateProgress('stopped', 0, 0, 'Simulation stopped by user');
    res.json({ success: true, message: 'Simulation stopped' });
});

// Get status
app.get('/simulator/status', (req, res) => {
    res.json({
        success: true,
        data: {
            running: simulation.running,
            progress: simulation.progress,
            results: simulation.results,
        },
    });
});

async function runSimulation(numCustomers, numProducts, numInteractions) {
    try {
        // Phase 1: Generate customers
        updateProgress('customers', 0, numCustomers, 'Generating customers...');
        const customerIds = [];
        for (let i = 0; i < numCustomers && simulation.running; i++) {
            try {
                const response = await fetch(`${SERVICES.CUSTOMER}/customers/generate`, { method: 'POST' });
                const data = await response.json();
                if (data.success && data.data?.id) {
                    customerIds.push(data.data.id);
                    simulation.results.customers++;
                }
            } catch (err) {
                console.error(`Customer generation ${i} failed:`, err.message);
            }
            updateProgress('customers', i + 1, numCustomers, `Generated customer ${i + 1}/${numCustomers}`);
            await delay(200);
        }

        if (!simulation.running) return;

        // Phase 2: Generate products
        updateProgress('products', 0, numProducts, 'Generating products...');
        const productIds = [];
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
                    productIds.push(data.data.id);
                    simulation.results.products++;
                }
            } catch (err) {
                console.error(`Product generation ${i} failed:`, err.message);
            }
            updateProgress('products', i + 1, numProducts, `Generated product ${i + 1}/${numProducts}`);
            await delay(200);
        }

        if (!simulation.running || customerIds.length === 0 || productIds.length === 0) {
            simulation.running = false;
            updateProgress('completed', 0, 0, 'Simulation completed (insufficient data for interactions)');
            return;
        }

        // Phase 3: Simulate interactions (orders + reviews)
        updateProgress('interactions', 0, numInteractions, 'Simulating store interactions...');
        for (let i = 0; i < numInteractions && simulation.running; i++) {
            const customerId = customerIds[Math.floor(Math.random() * customerIds.length)];
            const productId = productIds[Math.floor(Math.random() * productIds.length)];
            const action = Math.random();

            try {
                if (action < 0.6) {
                    // Place an order (60% chance)
                    const response = await fetch(`${SERVICES.ORDER}/orders`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            customer_id: customerId,
                            product_id: productId,
                            quantity: Math.floor(Math.random() * 3) + 1,
                        }),
                    });
                    const data = await response.json();
                    if (data.success) simulation.results.orders++;
                } else {
                    // Write a review (40% chance)
                    const aiRes = await fetch(`${SERVICES.AI}/generate/review`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ customerName: 'Customer', productName: 'Product' }),
                    });
                    const aiData = await aiRes.json();
                    if (aiData.success && aiData.data) {
                        await query(
                            'INSERT INTO reviews (customer_id, product_id, rating, comment) VALUES ($1, $2, $3, $4)',
                            [customerId, productId, aiData.data.rating || 4, aiData.data.comment || 'Great product!']
                        );
                        simulation.results.reviews++;
                    }
                }
            } catch (err) {
                console.error(`Interaction ${i} error:`, err.message);
            }
            updateProgress('interactions', i + 1, numInteractions, `Interaction ${i + 1}/${numInteractions}`);
            await delay(100);
        }

        simulation.running = false;
        updateProgress('completed', numInteractions, numInteractions, 'Simulation completed!');
        broadcast({ type: 'completed', results: simulation.results });
    } catch (err) {
        simulation.running = false;
        updateProgress('error', 0, 0, err.message);
    }
}

function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

app.listen(PORT, () => console.log(`🎮 Simulator Service running on port ${PORT}`));
