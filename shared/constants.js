module.exports = {
    PORTS: {
        API_GATEWAY: parseInt(process.env.API_GATEWAY_PORT || '3000'),
        CUSTOMER_SERVICE: parseInt(process.env.CUSTOMER_SERVICE_PORT || '3001'),
        PRODUCT_SERVICE: parseInt(process.env.PRODUCT_SERVICE_PORT || '3002'),
        ORDER_SERVICE: parseInt(process.env.ORDER_SERVICE_PORT || '3003'),
        SIMULATOR_SERVICE: parseInt(process.env.SIMULATOR_SERVICE_PORT || '3004'),
        AI_SERVICE: parseInt(process.env.AI_SERVICE_PORT || '3005'),
    },

    OLLAMA: {
        URL: process.env.OLLAMA_URL || 'http://localhost:11434',
        MODEL: process.env.OLLAMA_MODEL || 'llama3',
    },

    SERVICES: {
        CUSTOMER: process.env.CUSTOMER_SERVICE_URL || 'http://customer-service:3001',
        PRODUCT: process.env.PRODUCT_SERVICE_URL || 'http://product-service:3002',
        ORDER: process.env.ORDER_SERVICE_URL || 'http://order-service:3003',
        SIMULATOR: process.env.SIMULATOR_SERVICE_URL || 'http://simulator-service:3004',
        AI: process.env.AI_SERVICE_URL || 'http://ai-service:3005',
    },

    CACHE_TTL: {
        SHORT: 60,
        MEDIUM: 300,
        LONG: 3600,
    },

    PAGINATION: {
        DEFAULT_PAGE: 1,
        DEFAULT_LIMIT: 20,
        MAX_LIMIT: 100,
    },
};
