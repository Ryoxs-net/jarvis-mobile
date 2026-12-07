
const express = require('express');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json({ limit: '100kb' }));

const API_KEY = process.env.GROQ_API_KEY;

app.get('/', (req, res) => {
  res.json({ name: 'Aze AI', status: 'online' });
});

app.post('/chat', async (req, res) => {
  try {
    if (!API_KEY) {
      return res.status(500).json({
        error: 'AI API açarı serverdə qurulmayıb.'
      });
    }

    const { messages, mode } = req.body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: 'Mesaj göndərilməyib.'
      });
    }

    const safeMessages = messages
      .filter(m =>
        m &&
        ['user', 'assistant'].includes(m.role) &&
        typeof m.content === 'string'
      )
      .slice(-12)
      .map(m => ({
        role: m.role,
        content: m.content.slice(0, 8000)
      }));

    const personalities = {
      normal: 'Mehriban, aydın və təbii danış.',
      zarafatcıl: 'Uyğun yerdə yüngül yumor işlət.',
      ciddi: 'Ciddi, dəqiq və peşəkar danış.'
    };

    const systemPrompt = `
Sənin adın Aze AI-dır.
İstifadəçi ilə əsasən Azərbaycan dilində danış.
Sualı diqqətlə anla və birbaşa cavab ver.
Riyazi məsələlərdə addımları yoxla.
Bilmədiyin məlumatı uydurma.
Məlumatın dəqiq olmadığı hallarda bunu açıq bildir.
Lazımsız uzun girişlər yazma.
İstifadəçinin əvvəlki mesajlarını nəzərə al.
Üslub: ${personalities[mode] || personalities.normal}
`;

    const response = await fetch(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${API_KEY}`
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [
            { role: 'system', content: systemPrompt },
            ...safeMessages
          ],
          temperature: 0.3,
          max_tokens: 900
        }),
        signal: AbortSignal.timeout(30000)
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error('AI API error:', response.status);

      return res.status(502).json({
        error: 'AI xidməti cavab vermədi. Bir az sonra yenidən yoxla.'
      });
    }

    const answer = data.choices?.[0]?.message?.content;

    if (!answer) {
      return res.status(502).json({
        error: 'AI boş cavab qaytardı.'
      });
    }

    res.json({ answer });
  } catch (error) {
    console.error('Server error:', error.message);

    res.status(500).json({
      error: 'Serverlə əlaqədə problem yarandı.'
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Aze AI serveri ${PORT} portunda işləyir.`);
});
    
