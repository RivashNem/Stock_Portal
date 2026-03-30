const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');

const EXCEL_FILE = process.env.EXCEL_FILE || path.join(__dirname, 'yard-stock.csv.xlsx');
const JSON_FILE = process.env.STOCK_DATA_FILE || path.join(__dirname, 'stock-data.json');

function normalizeOwner(raw) {
  if (raw === null || raw === undefined) return '';
  const s = String(raw).trim().toUpperCase();
  const compact = s.replace(/[^A-Z0-9]/g, '');

  if (compact === 'NEMCONS' || compact === 'NEMCONSIGNMENT' || compact === 'NEMCONSIGNMENTSTOCK') return 'NEMCONS';
  if (compact === 'NEM') return 'NEM';
  if (compact === 'WH') return 'WH';

  // Heuristic fallbacks
  if (compact.includes('WH')) return 'WH';
  if (compact.includes('NEM') && compact.includes('CONS')) return 'NEMCONS';
  if (compact.includes('NEM')) return 'NEM';

  return compact;
}

function safeString(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number' && Number.isNaN(v)) return '';
  return String(v).trim();
}

function safeInt(v, fallback = 0) {
  if (v === null || v === undefined) return fallback;
  const n = parseInt(v, 10);
  return Number.isNaN(n) ? fallback : n;
}

function normalizeImagePath(p) {
  if (!p) return '';
  // Excel sometimes provides Windows-style backslashes; URLs expect forward slashes.
  return String(p)
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+/, '');
}

function parseExcelDate(v) {
  if (!v) return '';
  // xlsx can yield Date, number (Excel serial), or string.
  if (v instanceof Date && !Number.isNaN(v.getTime())) return v.toISOString();
  if (typeof v === 'number') {
    const d = xlsx.SSF ? xlsx.SSF.parse_date_code(v) : null;
    if (d && d.y && d.m && d.d) {
      const dt = new Date(Date.UTC(d.y, d.m - 1, d.d, d.H || 0, d.M || 0, d.S || 0));
      if (!Number.isNaN(dt.getTime())) return dt.toISOString();
    }
  }
  const s = safeString(v);
  if (!s) return '';
  const dt = new Date(s);
  if (!Number.isNaN(dt.getTime())) return dt.toISOString();
  return '';
}

function parseDaysInStock(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number' && !Number.isNaN(v)) return Math.round(v);
  const s = safeString(v);
  if (!s) return null;
  const n = Number(String(s).replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? Math.round(n) : null;
}

function importFromExcel() {
  if (!fs.existsSync(EXCEL_FILE)) {
    throw new Error(`Excel file not found at ${EXCEL_FILE}`);
  }

  const workbook = xlsx.readFile(EXCEL_FILE);
  const firstSheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[firstSheetName];
  const rows = xlsx.utils.sheet_to_json(sheet, { defval: null });

  // Find the owner column (it has non-breaking spaces in the header)
  const headerRow = xlsx.utils.sheet_to_json(sheet, {
    header: 1,
    range: 0,
    defval: null,
  })[0] || [];

  let ownerColumnName = null;
  for (const h of headerRow) {
    if (!h) continue;
    const norm = String(h).replace(/\s+/g, ' ').trim().toUpperCase();
    if (norm.startsWith('OWNER') && norm.includes('MUST BE') && norm.includes('NEM') && norm.includes('WH')) {
      ownerColumnName = h;
      break;
    }
  }

  if (!ownerColumnName) {
    // Fallback: try a simple "Owner" column
    ownerColumnName = 'Owner';
  }

  const records = [];

  for (const row of rows) {
    const stockNumber = row['StockNumber'];
    if (stockNumber === null || stockNumber === undefined || stockNumber === '') {
      // Skip empty rows
      continue;
    }

    const createdAt = safeString(row['CreatedAt']) || new Date().toISOString();
    const vinPhoto = normalizeImagePath(safeString(row['VIN_Photo']));
    const machinePhoto = normalizeImagePath(safeString(row['Machine_Photo']));
    const ownerRaw = safeString(row[ownerColumnName] || row['Owner']);

    const invoiceDate = parseExcelDate(row['Invoice Date'] ?? row['InvoiceDate'] ?? row['Invoice_Date']);
    const stockTakeDate = parseExcelDate(
      row['Stock Take Date'] ?? row['StockTakeDate'] ?? row['Stock_Take_Date'] ?? row['Stock TakeDate'],
    );
    let daysInStock = parseDaysInStock(
      row['Days in stock'] ?? row['Days In Stock'] ?? row['DaysInStock'] ?? row['Days_in_stock'],
    );
    if (daysInStock === null && invoiceDate && stockTakeDate) {
      const inv = new Date(invoiceDate).getTime();
      const stk = new Date(stockTakeDate).getTime();
      if (!Number.isNaN(inv) && !Number.isNaN(stk)) {
        const diffDays = Math.floor((stk - inv) / (1000 * 60 * 60 * 24));
        daysInStock = Number.isFinite(diffDays) ? diffDays : null;
      }
    }

    const item = {
      id: safeString(stockNumber),
      stockNumber: safeString(stockNumber),
      make: safeString(row['Make']),
      model: safeString(row['Model']),
      hours: safeString(row['Hours']),
      quantity: safeInt(row['Quantity'], 1),
      vin: safeString(row['VIN']),
      owner: normalizeOwner(ownerRaw),
      // Keep legacy single imagePath, plus two explicit image fields
      imagePath: machinePhoto || vinPhoto || '',
      vinImagePath: vinPhoto,
      machineImagePath: machinePhoto || vinPhoto || '',
      invoiceDate,
      stockTakeDate,
      daysInStock,
      notes: safeString(row['Notes']),
      createdAt,
      updatedAt: createdAt,
    };

    records.push(item);
  }

  fs.writeFileSync(JSON_FILE, JSON.stringify(records, null, 2), 'utf8');
  return { count: records.length, jsonFile: JSON_FILE };
}

// If run directly as a script: `node import-from-excel.js`
if (require.main === module) {
  try {
    const result = importFromExcel();
    console.log(`Imported ${result.count} items into ${result.jsonFile}`);
  } catch (err) {
    console.error('Import failed:', err.message);
    process.exitCode = 1;
  }
}

module.exports = {
  importFromExcel,
};

