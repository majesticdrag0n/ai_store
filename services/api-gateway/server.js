const express = require('express');
const cors = require('cors');
const { createProxyMiddleware } = require('http-proxy-middleware');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.API_GATEWAY_PORT || 3000;

// Logging
app.use(morgan('[:date[iso]] :method :url :status :response-time ms'));

// CORS
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: 100,
    message: { error: 'Too many requests, please try again later.' },
});
app.use('/api/', limiter);

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'api-gateway', timestamp: new Date().toISOString() });
});

// Service URLs
const CUSTOMER_URL = process.env.CUSTOMER_SERVICE_URL || 'http://customer-service:3001';
const PRODUCT_URL = process.env.PRODUCT_SERVICE_URL || 'http://product-service:3002';
const ORDER_URL = process.env.ORDER_SERVICE_URL || 'http://order-service:3003';
const SIMULATOR_URL = process.env.SIMULATOR_SERVICE_URL || 'http://simulator-service:3004';
const AI_URL = process.env.AI_SERVICE_URL || 'http://ai-service:3005';

// Proxy routes
app.use('/api/customers', createProxyMiddleware({
    target: CUSTOMER_URL,
    changeOrigin: true,
    pathRewrite: { '^/api/customers': '/customers' },
}));

app.use('/api/products', createProxyMiddleware({
    target: PRODUCT_URL,
    changeOrigin: true,
    pathRewrite: { '^/api/products': '/products' },
}));

app.use('/api/orders', createProxyMiddleware({
    target: ORDER_URL,
    changeOrigin: true,
    pathRewrite: { '^/api/orders': '/orders' },
}));

app.use('/api/simulator', createProxyMiddleware({
    target: SIMULATOR_URL,
    changeOrigin: true,
    pathRewrite: { '^/api/simulator': '/simulator' },
    // SSE support
    onProxyRes: (proxyRes) => {
        if (proxyRes.headers['content-type']?.includes('text/event-stream')) {
            proxyRes.headers['cache-control'] = 'no-cache';
            proxyRes.headers['connection'] = 'keep-alive';
        }
    },
}));

app.use('/api/ai', createProxyMiddleware({
    target: AI_URL,
    changeOrigin: true,
    pathRewrite: { '^/api/ai': '' },
}));

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Route not found', path: req.originalUrl });
});

// Error handler
app.use((err, req, res, next) => {
    console.error('Gateway error:', err.message);
    res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
    console.log(`🌐 API Gateway running on port ${PORT}`);
    console.log(`   Routing: /api/customers → ${CUSTOMER_URL}`);
    console.log(`   Routing: /api/products  → ${PRODUCT_URL}`);
    console.log(`   Routing: /api/orders    → ${ORDER_URL}`);
    console.log(`   Routing: /api/simulator → ${SIMULATOR_URL}`);
    console.log(`   Routing: /api/ai        → ${AI_URL}`);
});
