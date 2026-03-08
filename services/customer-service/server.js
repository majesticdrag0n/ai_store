const express = require('express');
const cors = require('cors');
const { query, getFromCache, setInCache, invalidateCache } = require('../../shared/db');
const { SERVICES, CACHE_TTL, PAGINATION } = require('../../shared/constants');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.CUSTOMER_SERVICE_PORT || 3001;

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'customer-service' }));

// Generate customer via AI service
app.post('/customers/generate', async (req, res) => {
    try {
        const aiRes = await fetch(`${SERVICES.AI}/generate/customer`, { method: 'POST', headers: { 'Content-Type': 'application/json' } });
        const aiData = await aiRes.json();

        if (!aiData.success || !aiData.data) {
            return res.status(500).json({ error: 'AI generation failed' });
        }

        const c = aiData.data;
        const result = await query(
            `INSERT INTO customers (name, email, age, city, interests, personality) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
            [c.name, c.email, c.age || null, c.city || null, c.interests || [], c.personality || null]
        );

        await invalidateCache('customers:*');
        res.status(201).json({ success: true, data: result.rows[0], fallback: aiData.fallback || false });
    } catch (err) {
        console.error('Error generating customer:', err.message);
        res.status(500).json({ error: 'Failed to generate customer', details: err.message });
    }
});

// List customers
app.get('/customers', async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page) || PAGINATION.DEFAULT_PAGE);
        const limit = Math.min(PAGINATION.MAX_LIMIT, Math.max(1, parseInt(req.query.limit) || PAGINATION.DEFAULT_LIMIT));
        const offset = (page - 1) * limit;
        const cacheKey = `customers:list:${page}:${limit}`;

        const cached = await getFromCache(cacheKey);
        if (cached) return res.json(cached);

        const [dataResult, countResult] = await Promise.all([
            query('SELECT * FROM customers ORDER BY created_at DESC LIMIT $1 OFFSET $2', [limit, offset]),
            query('SELECT COUNT(*) as total FROM customers'),
        ]);

        const response = {
            success: true,
            data: dataResult.rows,
            pagination: { page, limit, total: parseInt(countResult.rows[0].total), totalPages: Math.ceil(countResult.rows[0].total / limit) },
        };

        await setInCache(cacheKey, response, CACHE_TTL.SHORT);
        res.json(response);
    } catch (err) {
        console.error('Error listing customers:', err.message);
        res.status(500).json({ error: 'Failed to list customers' });
    }
});

// Get customer by ID
app.get('/customers/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const cacheKey = `customers:${id}`;

        const cached = await getFromCache(cacheKey);
        if (cached) return res.json(cached);

        const result = await query('SELECT * FROM customers WHERE id = $1', [id]);
        if (result.rows.length === 0) return res.status(404).json({ error: 'Customer not found' });

        const response = { success: true, data: result.rows[0] };
        await setInCache(cacheKey, response, CACHE_TTL.MEDIUM);
        res.json(response);
    } catch (err) {
        console.error('Error getting customer:', err.message);
        res.status(500).json({ error: 'Failed to get customer' });
    }
});

// Stats
app.get('/customers/stats/overview', async (req, res) => {
    try {
        const result = await query(`
      SELECT COUNT(*) as total,
             AVG(age)::integer as avg_age,
             COUNT(DISTINCT city) as unique_cities
      FROM customers
    `);
        res.json({ success: true, data: result.rows[0] });
    } catch (err) {
        res.status(500).json({ error: 'Failed to get customer stats' });
    }
});

app.listen(PORT, () => console.log(`👤 Customer Service running on port ${PORT}`));
