const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3';

async function generate(prompt) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 120000);

    try {
        const response = await fetch(`${OLLAMA_URL}/api/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: OLLAMA_MODEL,
                prompt,
                stream: false,
                options: {
                    temperature: 0.8,
                    num_predict: 500,
                },
            }),
            signal: controller.signal,
        });

        if (!response.ok) {
            throw new Error(`Ollama returned ${response.status}: ${await response.text()}`);
        }

        const data = await response.json();
        const text = data.response || '';

        // Try to extract JSON from the response
        const parsed = extractJSON(text);
        if (parsed) return parsed;

        // If we can't parse JSON, return raw text
        return { raw: text };
    } finally {
        clearTimeout(timeout);
    }
}

function extractJSON(text) {
    // Try direct parse
    try {
        return JSON.parse(text.trim());
    } catch { }

    // Try to find JSON object in the text
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
        try {
            return JSON.parse(jsonMatch[0]);
        } catch { }
    }

    // Try to find JSON array
    const arrayMatch = text.match(/\[[\s\S]*\]/);
    if (arrayMatch) {
        try {
            return JSON.parse(arrayMatch[0]);
        } catch { }
    }

    return null;
}

async function isAvailable() {
    try {
        const response = await fetch(`${OLLAMA_URL}/api/tags`, { signal: AbortSignal.timeout(5000) });
        return response.ok;
    } catch {
        return false;
    }
}

module.exports = { generate, isAvailable };
