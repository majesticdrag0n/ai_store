const express = require('express');
const cors = require('cors');
const { query, getFromCache, setInCache, invalidateCache } = require('../../shared/db');
const { SERVICES, CACHE_TTL, PAGINATION } = require('../../shared/constants');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PRODUCT_SERVICE_PORT || 3002;

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'product-service' }));

// Generate product via AI service
app.post('/products/generate', async (req, res) => {
    try {
        const { category } = req.body;
        const aiRes = await fetch(`${SERVICES.AI}/generate/product`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ category }),
        });
        const aiData = await aiRes.json();

        if (!aiData.success || !aiData.data) {
            return res.status(500).json({ error: 'AI generation failed' });
        }

        const p = aiData.data;
        const result = await query(
            `INSERT INTO products (name, description, price, category, rating, stock) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
            [p.name, p.description || '', parseFloat(p.price) || 19.99, p.category || 'General', parseFloat(p.rating) || 4.0, parseInt(p.stock) || 100]
        );

        await invalidateCache('products:*');
        res.status(201).json({ success: true, data: result.rows[0], fallback: aiData.fallback || false });
    } catch (err) {
        console.error('Error generating product:', err.message);
        res.status(500).json({ error: 'Failed to generate product', details: err.message });
    }
});

// List products
app.get('/products', async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page) || PAGINATION.DEFAULT_PAGE);
        const limit = Math.min(PAGINATION.MAX_LIMIT, Math.max(1, parseInt(req.query.limit) || PAGINATION.DEFAULT_LIMIT));
        const offset = (page - 1) * limit;
        const category = req.query.category;
        const cacheKey = `products:list:${page}:${limit}:${category || 'all'}`;

        const cached = await getFromCache(cacheKey);
        if (cached) return res.json(cached);

        let dataQuery = 'SELECT * FROM products';
        let countQuery = 'SELECT COUNT(*) as total FROM products';
        const params = [];

        if (category) {
            dataQuery += ' WHERE category = $1';
            countQuery += ' WHERE category = $1';
            params.push(category);
        }

        dataQuery += ` ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
        params.push(limit, offset);

        const [dataResult, countResult] = await Promise.all([
            query(dataQuery, params),
            query(countQuery, category ? [category] : []),
        ]);

        const response = {
            success: true,
            data: dataResult.rows,
            pagination: { page, limit, total: parseInt(countResult.rows[0].total), totalPages: Math.ceil(countResult.rows[0].total / limit) },
        };

        await setInCache(cacheKey, response, CACHE_TTL.SHORT);
        res.json(response);
    } catch (err) {
        console.error('Error listing products:', err.message);
        res.status(500).json({ error: 'Failed to list products' });
    }
});

// Get product by ID
app.get('/products/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const cached = await getFromCache(`products:${id}`);
        if (cached) return res.json(cached);

        const result = await query('SELECT * FROM products WHERE id = $1', [id]);
        if (result.rows.length === 0) return res.status(404).json({ error: 'Product not found' });

        const response = { success: true, data: result.rows[0] };
        await setInCache(`products:${id}`, response, CACHE_TTL.MEDIUM);
        res.json(response);
    } catch (err) {
        res.status(500).json({ error: 'Failed to get product' });
    }
});

// Stats
app.get('/products/stats/overview', async (req, res) => {
    try {
        const result = await query(`
      SELECT COUNT(*) as total,
             AVG(price)::decimal(10,2) as avg_price,
             COUNT(DISTINCT category) as categories,
             AVG(rating)::decimal(3,2) as avg_rating
      FROM products
    `);
        res.json({ success: true, data: result.rows[0] });
    } catch (err) {
        res.status(500).json({ error: 'Failed to get product stats' });
    }
});

// Categories
app.get('/products/categories/list', async (req, res) => {
    try {
        const result = await query('SELECT DISTINCT category, COUNT(*) as count FROM products GROUP BY category ORDER BY count DESC');
        res.json({ success: true, data: result.rows });
    } catch (err) {
        res.status(500).json({ error: 'Failed to get categories' });
    }
});

app.listen(PORT, () => console.log(`📦 Product Service running on port ${PORT}`));
