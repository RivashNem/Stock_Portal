const fs = require('fs');
const path = require('path');

/**
 * Simple CSV → stock-data.json importer.
 *
 * Expected header columns (order does not matter, names must match):
 * StockNumber,Make,Model,Hours,Quantity,VIN,Owner,VIN_Photo,Machine_Photo,Notes,CreatedAt
 *
 * Example row:
 * 1001,Caterpillar,D8R,12000,1,CAT00D8R12345,NEM,20251127_074703.jpg,20251127_074625.jpg,Main dozer,2025-11-27T06:45:00.000Z
 */

function parseCsv(content) {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (!lines.length) return [];

  const headers = lines[0].split(',').map((h) => h.trim());

  const rows = [];
  for (let i = 1; i < lines.length; i += 1) {
    const parts = lines[i].split(','); // simple split – avoid commas inside fields
    const row = {};
    headers.forEach((h, idx) => {
      row[h] = (parts[idx] || '').trim();
    });
    rows.push(row);
  }
  return rows;
}

function main() {
  const inputPath = process.argv[2];
  if (!inputPath) {
    console.error('Usage: node import-from-csv.js <file.csv>');
    process.exit(1);
  }

  const csvPath = path.resolve(process.cwd(), inputPath);
  const outPath = path.join(__dirname, 'stock-data.json');

  if (!fs.existsSync(csvPath)) {
    console.error('CSV file not found:', csvPath);
    process.exit(1);
  }

  const raw = fs.readFileSync(csvPath, 'utf8');
  const rows = parseCsv(raw);

  const nowIso = new Date().toISOString();

  const items = rows.map((row, index) => {
    const stockNumber = row.StockNumber || '';
    const quantity = Number(row.Quantity || '1') || 1;
    const createdAt = row.CreatedAt || nowIso;
    const owner = (row.Owner || '').toUpperCase();

    const vinPhoto = row.VIN_Photo || '';
    const machinePhoto = row.Machine_Photo || '';

    return {
      id: stockNumber || `item_${index + 1}`,
      stockNumber,
      make: row.Make || '',
      model: row.Model || '',
      hours: row.Hours || '',
      quantity,
      vin: row.VIN || '',
      owner,
      imagePath: machinePhoto || '',
      vinImagePath: vinPhoto || '',
      machineImagePath: machinePhoto || '',
      notes: row.Notes || '',
      createdAt,
      updatedAt: nowIso,
    };
  });

  fs.writeFileSync(outPath, JSON.stringify(items, null, 2), 'utf8');
  console.log(`Wrote ${items.length} items to ${outPath}`);
}

main();







