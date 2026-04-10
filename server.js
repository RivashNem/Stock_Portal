const express = require('express');
const path = require('path');
const fs = require('fs');
const bodyParser = require('body-parser');
const cors = require('cors');
const { importFromExcel } = require('./import-from-excel');

const app = express();
const PORT = process.env.PORT || 3000;

// Where we store stock data (set STOCK_DATA_FILE to a persistent path on Render)
const DATA_FILE = process.env.STOCK_DATA_FILE || path.join(__dirname, 'stock-data.json');

app.use(cors());
app.use(bodyParser.json());

// Serve static files (images and frontend) from project root and public/
app.use('/images', express.static(__dirname, {
  etag: true,
  maxAge: '7d',
}));
app.use(express.static(path.join(__dirname, 'public'), {
  etag: true,
  maxAge: '1h',
}));

// Helper: load stock data
function loadStock() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const data = JSON.parse(raw);
    if (Array.isArray(data)) {
      return data;
    }
    return [];
  } catch (e) {
    return [];
  }
}

// Helper: save stock data
function saveStock(items) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(items, null, 2), 'utf8');
}

function normalizeOwner(raw) {
  if (raw === null || raw === undefined) return '';
  const s = String(raw).trim().toUpperCase();
  const compact = s.replace(/[^A-Z0-9]/g, '');

  // Normalize a few possible representations
  if (compact === 'NEMCONS' || compact === 'NEMCONSIGNMENT' || compact === 'NEMCONSIGNMENTSTOCK') return 'NEMCONS';
  if (compact === 'NEM') return 'NEM';
  if (compact === 'WH') return 'WH';

  // Heuristic fallbacks
  if (compact.includes('WH')) return 'WH';
  if (compact.includes('NEM') && compact.includes('CONS')) return 'NEMCONS';
  if (compact.includes('NEM')) return 'NEM';

  return compact;
}

function normalizeImagePath(p) {
  if (p === null || p === undefined) return '';
  return String(p)
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+/, '');
}

function normalizeDaysInStock(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number' && Number.isFinite(v)) return Math.round(v);
  const n = Number(String(v).replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? Math.round(n) : null;
}

// API: get stock list, with optional owner filter (NEM, WH, NEMCONS)
app.get('/api/stock', (req, res) => {
  const owner = normalizeOwner(req.query.owner || '');
  let items = loadStock();

  // Default sort: highest daysInStock first; missing values always last
  items.sort((a, b) => {
    const da = normalizeDaysInStock(a.daysInStock);
    const db = normalizeDaysInStock(b.daysInStock);
    const aMissing = da === null;
    const bMissing = db === null;
    if (aMissing && bMissing) return 0;
    if (aMissing) return 1;
    if (bMissing) return -1;
    return db - da;
  });

  if (owner === 'NEM' || owner === 'WH' || owner === 'NEMCONS') {
    items = items.filter((item) => normalizeOwner(item.owner) === owner);
  }

  res.json(items);
});

// API: create a stock item (simple admin endpoint, no auth yet)
app.post('/api/stock', (req, res) => {
  const {
    stockNumber,
    make,
    model,
    hours,
    quantity,
    vin,
    owner,
    imagePath, // legacy single image
    vinImagePath,
    machineImagePath,
    notes,
  } = req.body || {};

  if (!vin || !owner) {
    return res.status(400).json({ error: 'vin and owner are required' });
  }

  const items = loadStock();
  const now = new Date().toISOString();
  const normalizedOwner = normalizeOwner(owner);
  if (!normalizedOwner) {
    return res.status(400).json({ error: 'invalid owner' });
  }

  const newItem = {
    id: stockNumber || `item_${Date.now()}`,
    stockNumber: stockNumber || '',
    make: make || '',
    model: model || '',
    hours: hours || '',
    quantity: quantity || 1,
    vin,
    owner: normalizedOwner, // "NEM", "WH", or "NEMCONS"
    // Keep both new and legacy image fields
    imagePath: normalizeImagePath(imagePath || machineImagePath || ''),
    vinImagePath: normalizeImagePath(vinImagePath || ''),
    machineImagePath: normalizeImagePath(machineImagePath || imagePath || ''),
    notes: notes || '',
    createdAt: now,
    updatedAt: now,
  };

  items.push(newItem);
  saveStock(items);
  res.status(201).json(newItem);
});

// API: import stock data from Excel file into JSON
app.post('/api/import-excel', (req, res) => {
  try {
    const result = importFromExcel();
    res.json({
      message: 'Import completed',
      importedCount: result.count,
    });
  } catch (err) {
    console.error('Excel import failed:', err);
    res.status(500).json({ error: 'Import failed', details: err.message });
  }
});

// Fallback: send frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Stock portal running on http://localhost:${PORT}`);
});


