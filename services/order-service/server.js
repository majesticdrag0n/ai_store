const express = require('express');
const cors = require('cors');
const { query, getFromCache, setInCache, invalidateCache } = require('../../shared/db');
const { CACHE_TTL, PAGINATION } = require('../../shared/constants');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.ORDER_SERVICE_PORT || 3003;

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'order-service' }));

// Create order
app.post('/orders', async (req, res) => {
    try {
        const { customer_id, product_id, quantity = 1 } = req.body;

        if (!customer_id || !product_id) {
            return res.status(400).json({ error: 'customer_id and product_id are required' });
        }

        // Validate customer and product exist, get product price
        const [customerCheck, productCheck] = await Promise.all([
            query('SELECT id FROM customers WHERE id = $1', [customer_id]),
            query('SELECT id, price, stock FROM products WHERE id = $1', [product_id]),
        ]);

        if (customerCheck.rows.length === 0) return res.status(404).json({ error: 'Customer not found' });
        if (productCheck.rows.length === 0) return res.status(404).json({ error: 'Product not found' });

        const product = productCheck.rows[0];
        if (product.stock < quantity) return res.status(400).json({ error: 'Insufficient stock' });

        const total_price = (parseFloat(product.price) * quantity).toFixed(2);
        const status = 'pending'; // Always start as pending

        const result = await query(
            `INSERT INTO orders (customer_id, product_id, quantity, total_price, status) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
            [customer_id, product_id, quantity, total_price, status]
        );

        // Update stock
        await query('UPDATE products SET stock = stock - $1 WHERE id = $2', [quantity, product_id]);

        await invalidateCache('orders:*');
        res.status(201).json({ success: true, data: result.rows[0] });
    } catch (err) {
        console.error('Error creating order:', err.message);
        res.status(500).json({ error: 'Failed to create order', details: err.message });
    }
});

// List orders
app.get('/orders', async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page) || PAGINATION.DEFAULT_PAGE);
        const limit = Math.min(PAGINATION.MAX_LIMIT, Math.max(1, parseInt(req.query.limit) || PAGINATION.DEFAULT_LIMIT));
        const offset = (page - 1) * limit;
        const cacheKey = `orders:list:${page}:${limit}`;

        const cached = await getFromCache(cacheKey);
        if (cached) return res.json(cached);

        const [dataResult, countResult] = await Promise.all([
            query(`
        SELECT o.*, c.name as customer_name, p.name as product_name
        FROM orders o
        LEFT JOIN customers c ON o.customer_id = c.id
        LEFT JOIN products p ON o.product_id = p.id
        ORDER BY o.created_at DESC LIMIT $1 OFFSET $2
      `, [limit, offset]),
            query('SELECT COUNT(*) as total FROM orders'),
        ]);

        const response = {
            success: true,
            data: dataResult.rows,
            pagination: { page, limit, total: parseInt(countResult.rows[0].total), totalPages: Math.ceil(countResult.rows[0].total / limit) },
        };

        await setInCache(cacheKey, response, CACHE_TTL.SHORT);
        res.json(response);
    } catch (err) {
        console.error('Error listing orders:', err.message);
        res.status(500).json({ error: 'Failed to list orders' });
    }
});

// Get order by ID
app.get('/orders/:id', async (req, res) => {
    try {
        const result = await query(`
      SELECT o.*, c.name as customer_name, p.name as product_name
      FROM orders o
      LEFT JOIN customers c ON o.customer_id = c.id
      LEFT JOIN products p ON o.product_id = p.id
      WHERE o.id = $1
    `, [req.params.id]);

        if (result.rows.length === 0) return res.status(404).json({ error: 'Order not found' });
        res.json({ success: true, data: result.rows[0] });
    } catch (err) {
        res.status(500).json({ error: 'Failed to get order' });
    }
});

// Update order status
app.put('/orders/:id/status', async (req, res) => {
    try {
        const { status } = req.body;
        const validStatuses = ['pending', 'processing', 'packaging', 'shipped', 'warehouse', 'delivered'];
        
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
        }

        const result = await query(
            'UPDATE orders SET status = $1 WHERE id = $2 RETURNING *',
            [status, req.params.id]
        );

        if (result.rows.length === 0) return res.status(404).json({ error: 'Order not found' });
        
        await invalidateCache('orders:*');
        res.json({ success: true, data: result.rows[0] });
    } catch (err) {
        console.error('Error updating order status:', err.message);
        res.status(500).json({ error: 'Failed to update order status' });
    }
});

// Order stats
app.get('/orders/stats/overview', async (req, res) => {
    try {
        const result = await query(`
      SELECT
        COUNT(*) as total_orders,
        COALESCE(SUM(total_price), 0)::decimal(10,2) as total_revenue,
        COALESCE(AVG(total_price), 0)::decimal(10,2) as avg_order_value,
        COUNT(DISTINCT customer_id) as unique_customers
      FROM orders
    `);

        const statusResult = await query(`
      SELECT status, COUNT(*) as count
      FROM orders
      GROUP BY status
      ORDER BY count DESC
    `);

        const recentResult = await query(`
      SELECT DATE(created_at) as date, COUNT(*) as orders, SUM(total_price)::decimal(10,2) as revenue
      FROM orders
      WHERE created_at > NOW() - INTERVAL '30 days'
      GROUP BY DATE(created_at)
      ORDER BY date
    `);

        res.json({
            success: true,
            data: {
                ...result.rows[0],
                by_status: statusResult.rows,
                daily: recentResult.rows,
            },
        });
    } catch (err) {
        res.status(500).json({ error: 'Failed to get order stats' });
    }
});

app.listen(PORT, () => console.log(`🛒 Order Service running on port ${PORT}`));
