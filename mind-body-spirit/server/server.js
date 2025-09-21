// Простенький сервер для статики + прокси ИИ
// 1) npm install
// 2) npm start
// Переменные окружения:
//   PORT=3000
//   OPENAI_API_KEY=... (если используете OpenAI)
//   OLLAMA_BASE=http://127.0.0.1:11434 (если используете Ollama)
//   MODEL=openai:gpt-4o-mini  ИЛИ  ollama:llama3
import express from 'express';
import path from 'path';
import fetch from 'node-fetch';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());

// Раздача статики (корень проекта на уровень выше /server)
app.use(express.static(path.join(__dirname, '..')));

// Прокси /api/ai
app.post('/api/ai', async (req, res) => {
  try {
    const { prompt } = req.body || {};
    if(!prompt) return res.status(400).json({error:'No prompt'});

    const model = process.env.MODEL || 'ollama:llama3';

    if(model.startsWith('openai:')){
      const openaiKey = process.env.OPENAI_API_KEY;
      if(!openaiKey) return res.status(400).json({error:'OPENAI_API_KEY not set'});
      const r = await fetch('https://api.openai.com/v1/chat/completions', {
        method:'POST',
        headers:{
          'Authorization': `Bearer ${openaiKey}`,
          'Content-Type':'application/json'
        },
        body: JSON.stringify({
          model: model.replace('openai:',''),
          messages:[{role:'system', content:'Кратко и по делу.'},{role:'user', content: prompt}],
          temperature: 0.7
        })
      });
      const j = await r.json();
      return res.json({ text: j.choices?.[0]?.message?.content || '—' });
    }

    if(model.startsWith('ollama:')){
      const base = process.env.OLLAMA_BASE || 'http://127.0.0.1:11434';
      const r = await fetch(`${base}/api/generate`, {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ model: model.replace('ollama:',''), prompt, stream:false })
      });
      const j = await r.json();
      return res.json({ text: j.response || '—' });
    }

    res.status(400).json({error:'Unknown MODEL '+model});
  } catch (e) {
    res.status(500).json({error:String(e)});
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, ()=> console.log('Server running on http://localhost:'+PORT));
