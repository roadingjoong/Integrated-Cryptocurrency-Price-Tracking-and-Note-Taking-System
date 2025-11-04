require('dotenv').config();

const express = require('express');
const axios = require('axios');
const fs = require('fs').promises;
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 3000;

// ⚠️ 여기를 본인의 옵시디안 볼트 경로로 수정하세요!
const OBSIDIAN_VAULT_PATH = 'C:\\Users\\wafer\\Documents\\obsvlt';

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// 코인게코 API - 코인 가격 조회

//app.get('/api/crypto/price/:coinId', async (req, res) => {
//  try {
//    const { coinId } = req.params;
//    const response = await axios.get(
//     `https://api.coingecko.com/api/v3/simple/price?ids=${coinId}&vs_currencies=usd,krw&include_24hr_change=true&include_market_cap=true`
//    );
//    res.json(response.data);
//  } catch (error) {
//    res.status(500).json({ error: error.message });
//  }
//});

// 코인게코 API - 코인 가격 조회1 - (단일 코인)
app.get('/api/crypto/price/:coinId', async (req, res) => {
  try {
    const { coinId } = req.params;
    const resp = await axios.get('https://api.coingecko.com/api/v3/simple/price', {
      params: {
        ids: coinId,
        vs_currencies: 'usd,krw',
        include_24hr_change: true,
        include_market_cap: true,
      },
      headers: {
        accept: 'application/json',
        'x-cg-demo-api-key': process.env.CG_API_KEY,
      },
      validateStatus: () => true,
    });

    const ct = (resp.headers['content-type'] || '').toLowerCase();
    const looksJson = ct.includes('application/json') || typeof resp.data === 'object';

    if (resp.status !== 200 || !looksJson) {
      return res.status(resp.status || 502).json({
        error: 'Upstream error from CoinGecko',
        status: resp.status,
        contentType: ct || 'unknown',
        hint: 'Check API key / rate limit / path',
        preview: typeof resp.data === 'string' ? resp.data.slice(0, 200) : null,
      });
    }

    res.json(resp.data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 코인게코 API - 코인 가격 조회2 - 상위 마켓 목록 (상위 20개)
app.get('/api/crypto/markets', async (req, res) => {
  try {
    const resp = await axios.get('https://api.coingecko.com/api/v3/coins/markets', {
      params: {
        vs_currency: 'usd',
        order: 'market_cap_desc',
        per_page: 20,
        page: 1,
        sparkline: false,
        price_change_percentage: '1h,24h,7d',
      },
      headers: {
        accept: 'application/json',
        'x-cg-demo-api-key': process.env.CG_API_KEY,
      },
      validateStatus: () => true,
    });

    const ct = (resp.headers['content-type'] || '').toLowerCase();
    const looksJson = ct.includes('application/json') || typeof resp.data === 'object';

    if (resp.status !== 200 || !looksJson) {
      return res.status(resp.status || 502).json({
        error: 'Upstream error from CoinGecko',
        status: resp.status,
        contentType: ct || 'unknown',
        hint: 'Check API key / rate limit',
        preview: typeof resp.data === 'string' ? resp.data.slice(0, 200) : null,
      });
    }

    res.json(resp.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});


// 옵시디안 - 노트 생성
app.post('/api/obsidian/note', async (req, res) => {
  try {
    const { filename, content, folder } = req.body;
    const notePath = folder 
      ? path.join(OBSIDIAN_VAULT_PATH, folder, filename)
      : path.join(OBSIDIAN_VAULT_PATH, filename);
    
    if (folder) {
      await fs.mkdir(path.join(OBSIDIAN_VAULT_PATH, folder), { recursive: true });
    }
    
    await fs.writeFile(notePath, content, 'utf8');
    res.json({ success: true, path: notePath });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 옵시디안 - 노트 읽기
app.get('/api/obsidian/note/:filename', async (req, res) => {
  try {
    const { filename } = req.params;
    const notePath = path.join(OBSIDIAN_VAULT_PATH, filename);
    const content = await fs.readFile(notePath, 'utf8');
    res.json({ content });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 옵시디안 - 노트 목록
app.get('/api/obsidian/notes', async (req, res) => {
  try {
    const files = await fs.readdir(OBSIDIAN_VAULT_PATH);
    const mdFiles = files.filter(f => f.endsWith('.md'));
    res.json({ notes: mdFiles });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 옵시디안 - 노트 검색
app.get('/api/obsidian/search', async (req, res) => {
  try {
    const { query } = req.query;
    const files = await fs.readdir(OBSIDIAN_VAULT_PATH);
    const mdFiles = files.filter(f => f.endsWith('.md'));
    
    const results = [];
    for (const file of mdFiles) {
      const content = await fs.readFile(path.join(OBSIDIAN_VAULT_PATH, file), 'utf8');
      if (content.toLowerCase().includes(query.toLowerCase()) || 
          file.toLowerCase().includes(query.toLowerCase())) {
        results.push({ filename: file, preview: content.substring(0, 200) });
      }
    }
    res.json({ results });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 서버가 http://localhost:${PORT} 에서 실행중입니다`);
});