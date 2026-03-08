const express = require('express');
const cors = require('cors');
const ollamaService = require('./services/ollamaService');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.AI_SERVICE_PORT || 3005;

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'ai-service' });
});

// Generate a customer profile
app.post('/generate/customer', async (req, res) => {
    try {
        const prompt = `Generate a realistic fictional customer profile for an online store. Return ONLY valid JSON with this exact structure, no other text:
{"name": "Full Name", "email": "email@example.com", "age": 25, "city": "City Name", "interests": ["interest1", "interest2", "interest3"], "personality": "Brief personality description"}`;

        const result = await ollamaService.generate(prompt);
        res.json({ success: true, data: result });
    } catch (err) {
        console.error('Error generating customer:', err.message);
        // Fallback to template
        const fallback = generateFallbackCustomer();
        res.json({ success: true, data: fallback, fallback: true });
    }
});

// Generate a product
app.post('/generate/product', async (req, res) => {
    try {
        const { category } = req.body;
        const categoryHint = category ? ` in the "${category}" category` : '';
        const prompt = `Generate a realistic fictional product for an online store${categoryHint}. Return ONLY valid JSON with this exact structure, no other text:
{"name": "Product Name", "description": "Product description in 1-2 sentences", "price": 29.99, "category": "Category", "rating": 4.5, "stock": 50}`;

        const result = await ollamaService.generate(prompt);
        res.json({ success: true, data: result });
    } catch (err) {
        console.error('Error generating product:', err.message);
        const fallback = generateFallbackProduct();
        res.json({ success: true, data: fallback, fallback: true });
    }
});

// Generate a review
app.post('/generate/review', async (req, res) => {
    try {
        const { customerName, productName } = req.body;
        const prompt = `Generate a realistic product review from a customer named "${customerName || 'Alex'}" about a product called "${productName || 'Widget'}". Return ONLY valid JSON with this exact structure, no other text:
{"rating": 4, "comment": "The review comment here, 1-3 sentences"}`;

        const result = await ollamaService.generate(prompt);
        res.json({ success: true, data: result });
    } catch (err) {
        console.error('Error generating review:', err.message);
        const fallback = { rating: Math.floor(Math.random() * 3) + 3, comment: 'Great product! Exactly what I was looking for.' };
        res.json({ success: true, data: fallback, fallback: true });
    }
});

// Fallback generators
function generateFallbackCustomer() {
    const names = ['Alice Johnson', 'Bob Smith', 'Carla Diaz', 'David Kim', 'Emma Wilson', 'Frank Chen', 'Grace Lee', 'Henry Brown'];
    const cities = ['New York', 'Los Angeles', 'Chicago', 'Houston', 'Seattle', 'Miami', 'Denver', 'Boston'];
    const allInterests = ['Technology', 'Fashion', 'Cooking', 'Sports', 'Gaming', 'Music', 'Reading', 'Travel', 'Photography', 'Fitness'];
    const name = names[Math.floor(Math.random() * names.length)];
    return {
        name,
        email: name.toLowerCase().replace(' ', '.') + '@example.com',
        age: Math.floor(Math.random() * 40) + 20,
        city: cities[Math.floor(Math.random() * cities.length)],
        interests: allInterests.sort(() => 0.5 - Math.random()).slice(0, 3),
        personality: 'Enthusiastic online shopper who loves discovering new products.',
    };
}

function generateFallbackProduct() {
    const products = [
        { name: 'Wireless Earbuds Pro', category: 'Electronics', price: 79.99 },
        { name: 'Organic Cotton Hoodie', category: 'Fashion', price: 49.99 },
        { name: 'Smart Water Bottle', category: 'Health', price: 34.99 },
        { name: 'Bamboo Desk Organizer', category: 'Home', price: 24.99 },
        { name: 'Artisan Coffee Blend', category: 'Food', price: 18.99 },
    ];
    const p = products[Math.floor(Math.random() * products.length)];
    return {
        ...p,
        description: `High-quality ${p.name.toLowerCase()} designed for everyday use.`,
        rating: parseFloat((Math.random() * 2 + 3).toFixed(1)),
        stock: Math.floor(Math.random() * 200) + 10,
    };
}

app.listen(PORT, () => {
    console.log(`🤖 AI Service running on port ${PORT}`);
});
