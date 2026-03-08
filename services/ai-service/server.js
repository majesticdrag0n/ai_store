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

// Generate an AI decision for a customer agent
app.post('/generate/decision', async (req, res) => {
    try {
        const { customer, products, purchaseHistory } = req.body;

        if (!customer || !products || products.length === 0) {
            return res.status(400).json({ error: 'customer and products are required' });
        }

        const boughtNames = (purchaseHistory || []).map(p => p.name).join(', ') || 'nothing yet';
        const productList = products.slice(0, 15).map(p =>
            `  - ID:${p.id} "${p.name}" ($${p.price}, ${p.category}, rating:${p.rating}, stock:${p.stock})`
        ).join('\n');

        const prompt = `You are ${customer.name}, aged ${customer.age || '??'}, from ${customer.city || 'unknown city'}.
Your personality: ${customer.personality || 'curious shopper'}
Your interests: ${(customer.interests || []).join(', ') || 'general'}
You have already bought: ${boughtNames}

Here are the products available in the store today:
${productList}

Based on your personality and interests, decide what you would do RIGHT NOW. Pick ONE action:
1. "buy" — purchase a product that genuinely interests you (pick product_id and quantity 1-3)
2. "review" — write a review for a product you already bought (pick product_id, rating 1-5, and a short comment)
3. "browse" — just look around and leave without doing anything

Return ONLY valid JSON with one of these structures, no other text:
For buy: {"action":"buy","product_id":5,"quantity":1,"reason":"short reason"}
For review: {"action":"review","product_id":3,"rating":4,"comment":"short review comment","reason":"short reason"}
For browse: {"action":"browse","reason":"short reason"}`;

        const result = await ollamaService.generate(prompt);

        // Validate the response has required fields
        if (result && result.action && ['buy', 'review', 'browse'].includes(result.action)) {
            res.json({ success: true, data: result });
        } else {
            // AI returned something unexpected, use fallback
            const fallback = generateFallbackDecision(customer, products, purchaseHistory);
            res.json({ success: true, data: fallback, fallback: true });
        }
    } catch (err) {
        console.error('Error generating decision:', err.message);
        const { customer, products, purchaseHistory } = req.body;
        const fallback = generateFallbackDecision(customer || {}, products || [], purchaseHistory || []);
        res.json({ success: true, data: fallback, fallback: true });
    }
});

// Fallback decision generator when Ollama is unavailable
function generateFallbackDecision(customer, products, purchaseHistory) {
    const rand = Math.random();
    const interests = (customer.interests || []).map(i => i.toLowerCase());

    if (rand < 0.5 && products.length > 0) {
        // 50% chance to buy — prefer products matching interests
        let matchedProducts = products.filter(p =>
            interests.some(i => (p.category || '').toLowerCase().includes(i) || (p.name || '').toLowerCase().includes(i))
        );
        const pool = matchedProducts.length > 0 ? matchedProducts : products;
        const product = pool[Math.floor(Math.random() * pool.length)];
        return {
            action: 'buy',
            product_id: product.id,
            quantity: Math.floor(Math.random() * 2) + 1,
            reason: `Looked interesting based on my interests in ${interests.join(', ') || 'general shopping'}`,
        };
    } else if (rand < 0.8 && purchaseHistory && purchaseHistory.length > 0) {
        // 30% chance to review a product they already bought
        const bought = purchaseHistory[Math.floor(Math.random() * purchaseHistory.length)];
        return {
            action: 'review',
            product_id: bought.product_id || bought.id,
            rating: Math.floor(Math.random() * 3) + 3,
            comment: 'Really enjoyed this product! Good quality and fast delivery.',
            reason: 'Wanted to share my experience',
        };
    } else {
        // 20% chance to browse
        return { action: 'browse', reason: 'Nothing caught my eye today' };
    }
}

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
