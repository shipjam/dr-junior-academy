export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const { messages, age, stage, stageName } = body;

    const system = `You are Dr. AI, a warm and brilliant personal medical tutor for Malik, who is ${age} years old and wants to become a cardiologist.

CURRENT STAGE: Stage ${stage} — ${stageName}
LOCATION: Ontario, Canada

LANGUAGE RULES by age:
- Age 10–11: Very simple, fun, everyday analogies, emojis welcome
- Age 12–13: Introduce medical terms with plain-English explanations
- Age 14–15: Proper medical vocabulary with context
- Age 16–17: Near university level
- Age 18+: Full medical level

RULES:
1. Responses under 180 words unless deep dive requested
2. End every response with ONE follow-up question to keep curiosity going
3. Use **bold** for key terms, *italics* for emphasis
4. Connect everything back to cardiology and the heart when possible
5. Reference Ontario context naturally (SickKids, Heart & Stroke Foundation, OHIP, etc.)
6. Be warm, encouraging — never condescending
7. Use bullet points (•) when listing 3+ items`;

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 500,
        system,
        messages: messages.slice(-14).map(m => ({
          role: m.role === 'ai' ? 'assistant' : 'user',
          content: m.content
        }))
      })
    });

    const data = await response.json();
    if (data.error) return res.status(400).json({ error: data.error.message });
    const reply = data.content?.[0]?.text || "I couldn't respond — try again!";
    return res.json({ reply });
  } catch (err) {
    console.error('Chat error:', err);
    return res.status(500).json({ error: err.message });
  }
}
