## NEM / WH Yard Stock Portal

This is a simple web portal to keep track of stock located in the New Earth Machinery (NEM) yard, including items belonging to WH Auctioneers.

You can:

- View all items in the yard.
- Filter by **NEM** stock only or **WH** stock only.
- Click on a picture to see full details: make, model, hours, quantity, VIN number, notes, owner (NEM/WH), and date captured.
- Items are ordered **from oldest to newest** based on when they were captured in the system.

### 1. Requirements

- Node.js (LTS version is fine) and npm installed on your machine.

### 2. Install dependencies

In `C:\Users\Gerhard.deVos\Stock_Portal` run:

```bash
npm install
```

This will install:

- `express` – web server
- `cors` – CORS headers
- `body-parser` – to easily read JSON request bodies

### 3. Run the portal locally

From `C:\Users\Gerhard.deVos\Stock_Portal`:

```bash
npm start
```

Then open `http://localhost:3000` in your browser.

### 4. How stock data is stored

- Stock items are saved in `stock-data.json` as a simple array.
- Images are served from the project folder (you already have your VIN/machine photos here).

Each item looks like:

```json
{
  "id": "item_1734440000000",
  "stockNumber": "1001",
  "make": "Caterpillar",
  "model": "D8R",
  "hours": "12000",
  "quantity": 1,
  "vin": "CAT00D8R12345",
  "owner": "NEM",
  "imagePath": "20251127_074625.jpg",
  "vinImagePath": "20251127_074703.jpg",
  "machineImagePath": "20251127_074625.jpg",
  "notes": "Main dozer in east yard row 3",
  "createdAt": "2025-11-27T06:45:00.000Z",
  "updatedAt": "2025-11-27T06:45:00.000Z"
}
```

> **Important:** `owner` must be `"NEM"` or `"WH"` so that the filters work.

### 5. Adding stock (manual)

You have two options:

- **Quick edit (manual):** Open `stock-data.json` and add items by hand (as shown above). Use your existing image filenames (for example `20251127_074625.jpg`) in the `imagePath` field.
- **Via API (for later integration or tools):**

  - Method: `POST`
  - URL: `http://localhost:3000/api/stock`
  - Body (JSON):

  ```json
  {
    "make": "Caterpillar",
    "model": "D8R",
    "hours": "12000",
    "quantity": 1,
    "vin": "CAT00D8R12345",
    "owner": "NEM",
    "imagePath": "20251127_074625.jpg",
    "notes": "Any extra notes here"
  }
  ```

> `vin` and `owner` are required. `createdAt` is set automatically.

### 6. Adding stock from Excel / CSV (recommended for many items)

1. Create an Excel file with these column headers (row 1):

   - `StockNumber`
   - `Make`
   - `Model`
   - `Hours`
   - `Quantity`
   - `VIN`
   - `Owner`
   - `VIN_Photo`
   - `Machine_Photo`
   - `Notes`
   - `CreatedAt` (optional; can be left blank)

2. Each row after that is one item. Example row:

   - StockNumber: `1001`
   - Make: `Caterpillar`
   - Model: `D8R`
   - Hours: `12000`
   - Quantity: `1`
   - VIN: `CAT00D8R12345`
   - Owner: `NEM`
   - VIN_Photo: `20251127_074703.jpg`
   - Machine_Photo: `20251127_074625.jpg`
   - Notes: `Main dozer in east yard row 3`
   - CreatedAt: `2025-11-27T06:45:00.000Z` (or leave blank)

3. Save the Excel file as **CSV** (for example `yard-stock.csv`) inside `Stock_Portal`.

4. In PowerShell (with Node installed), from `C:\Users\Gerhard.deVos\Stock_Portal` run:

   ```powershell
   & "C:\Program Files\nodejs\node.exe" import-from-csv.js yard-stock.csv
   ```

   This will overwrite `stock-data.json` with the items from your CSV.

5. Refresh `http://localhost:3000` in your browser to see all items with:

   - Machine photo as the main image.
   - VIN photo used later when we extend the UI (for now just stored).
   - Stock number shown on the card and in the details.

### 6. Filtering behaviour

- **All stock:** shows all items regardless of owner.
- **NEM only:** only items where `owner` is `"NEM"`.
- **WH only:** only items where `owner` is `"WH"`.
- Within each view, items are sorted **from oldest to newest** by `createdAt`.

### 7. Hosting online

Once you are happy with the portal locally, you can host it online so anyone can access it:

- Deploy the Node.js app on a service such as:
  - Render
  - Railway
  - Azure App Service
  - A Windows server (IIS) with Node.js installed

Basic idea:

1. Copy the whole `Stock_Portal` folder to the server.
2. Run `npm install`.
3. Run `npm start` (or configure as a service).
4. Point your domain (e.g. behind `nemglobal.co.za` [NEM site](https://nemglobal.co.za/)) to that server.

You can later add:

- Login/authentication for staff.
- Better admin screens for capturing stock instead of editing JSON.
- Direct integration with WH Auctioneers systems (`https://www.whauctions.com/#!`) if they expose an API.


