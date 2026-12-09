# EcoGuide AI – Smart Waste Segregation Guide (GLA University, Mathura)

**EcoGuide AI** is a full-stack campus sustainability web application built for **GLA University, Mathura** residents and housekeeping volunteers. It combines a 13-category waste disposal knowledge base, uncertainty-aware Mock AI vision and voice guidance, and an interactive **GLA Campus-Only Waste Bin Map** powered by Express, SQLite, React, TypeScript, Tailwind CSS, and Leaflet.

---

## Key Features

- **Home Dashboard & Campus Hero**
  - Features an official **GLA University, Mathura** campus banner (`public/assets/gla-campus.jpg`) with high-contrast dark theme styling (`#080B10` / `#171D26` / `#39FF88` / `#00D9FF`).
  - Live KPI counters powered by SQLite (`waste_items`, `bins`, `suggestions`), rotating **Daily Eco Tips**, a 13-category browser, and a one-click **Banana Peel Demo** workflow.

- **AI Camera & Photo Upload Scanner (Mock AI Mode)**
  - Supports live webcam capture (`navigator.mediaDevices.getUserMedia`), gallery photo uploads, and instant sample scans.
  - Displays detected item, waste category, confidence score meter, **Safety Clarification Checks** (e.g., clean vs. food/oil-stained guard), **Manual Correction**, **5 Smart AI Recommendations**, and matching campus bins.
  - Clearly labels simulated predictions as **Mock AI Vision – Unverified until confirmed**.

- **Smart Waste Search (13 Categories + Voice)**
  - Live search across **37 seeded campus waste items** spanning **13 categories** (`Organic`, `Plastic`, `Paper`, `Cardboard`, `Glass`, `Metal`, `Electronic`, `Hazardous`, `Sanitary`, `Textile`, `Garden`, `Construction`, `Medical`).
  - Web Speech API microphone input (`SpeechRecognition`) and `localStorage` recent search history.
  - Unknown items display an explicit **Unverified – Mock AI Mode** notice with a pre-filled link to **Suggest an Item**.

- **Conversational AI Voice Assistant & Summarizer**
  - Chat and speech interface (`SpeechSynthesis` + `SpeechRecognition`) grounded in verified campus records with follow-up prompt chips.
  - **AI Summarization Cards** break instructions into **Short Summary**, **Detailed Explanation**, and **Safety Warnings**.

- **GLA University Campus-Only Bin Map (Zero Live GPS Required)**
  - Centered and strictly locked to **GLA University, Mathura** (`27.605837, 77.594537`; bounds `27.6015–27.6105, 77.5895–77.6005`) using keyless **OpenStreetMap** tiles with a dark CSS tile filter.
  - Renders **6 color-coded bin streams**:
    - **Green:** Wet Waste
    - **Blue:** Dry Waste
    - **Yellow:** Plastic Waste
    - **Orange:** Paper Waste
    - **Red:** Hazardous Waste
    - **Purple:** E-Waste
  - Clicking any pin displays Location Name, verification badge (**Test Data – Unverified** or **Verified by Admin**), Waste Category, Bin Type, Accepted Waste Materials, and Location Details.
  - Includes category filters (`All` + 6 bin types), building search, and **Admin Mode** to add, edit, click-to-pin, and verify campus bins with server-side campus boundary validation.

- **Item Guide, Community Suggestions & Live SQLite Database Viewer**
  - Browse all catalogued items with detail modals (`ItemDetailModal`), submit missing campus items with optional photo attachments (`Pending` / `Reviewed` / `Approved`), and inspect live `waste_items`, `bins`, and `suggestions` tables.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Leaflet, Lucide Icons
- **Backend:** Node.js, Express, `node:sqlite` (`ecoguide.db`)
- **APIs & Browser Capabilities:** OpenStreetMap Tile Layer, Web Speech API (`SpeechRecognition` / `SpeechSynthesis`), MediaDevices Camera API

---

## Project Structure

```text
├── public/
│   └── assets/
│       └── gla-campus.jpg          # GLA University campus hero photograph
├── server/
│   └── db.ts                       # SQLite schema, auto-seeding, queries & campus bounds checks
├── src/
│   ├── components/
│   │   ├── AiAssistantView.tsx     # Conversational AI Voice & Text Assistant
│   │   ├── AiSummaryCard.tsx       # 3-tab Short Summary / Detailed / Warnings card
│   │   ├── CameraScannerView.tsx   # Live webcam & photo scanner (Mock AI Mode)
│   │   ├── DatabaseViewerView.tsx  # Live SQLite table inspector
│   │   ├── DustbinMapView.tsx      # Leaflet GLA campus-only map & Admin pin manager
│   │   ├── HomeDashboard.tsx       # Campus hero, KPIs, Daily Eco Tips & 13 categories
│   │   ├── ItemDetailModal.tsx     # Waste item instructions & matching campus bins modal
│   │   ├── ItemGuideView.tsx       # Filterable campus waste catalog
│   │   ├── SmartSearchView.tsx     # Search, voice input, filters & recent searches
│   │   ├── SpotlightCard.tsx       # Hover spotlight UI card
│   │   ├── SuggestItemView.tsx     # Resident & housekeeping item suggestion form
│   │   ├── ToastContainer.tsx      # Status notifications
│   │   └── WasteIllustration.tsx   # Inline SVG waste item illustrations
│   ├── types.ts                    # Shared TypeScript interfaces
│   ├── utils/waste.ts              # Campus bounds, category colors & filter helpers
│   ├── App.tsx                     # 8-view application shell & navigation
│   ├── index.css                   # Dark theme tokens & Leaflet tile/pane styling
│   └── main.tsx
├── server.ts                       # Express API + Vite dev middleware (Port 3000)
├── package.json
└── tsconfig.json
```

---

## Getting Started

### Prerequisites

- **Node.js 22.5+** (required for built-in `node:sqlite`)
- **npm**

### Installation & Local Development

1. **Clone the repository and install dependencies:**
   ```bash
   git clone <your-repo-url>
   cd <your-repo-folder>
   npm install
   ```

2. **Start the development server (Express API + Vite frontend on port `3000`):**
   ```bash
   npm run dev
   ```

3. **Open the app in your browser:**
   ```text
   http://localhost:3000
   ```
   On first startup, `server/db.ts` automatically creates `ecoguide.db` and seeds 37 waste items, 9 campus zones (labelled `Test Data – Unverified`), and initial community suggestions.

### Production Build & Type Check

```bash
npm run lint    # TypeScript check (tsc --noEmit)
npm run build   # Builds frontend bundle into dist/
```

---

## REST API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/database/summary` | Live counts, daily eco tips, and GLA campus center coordinates |
| `GET` | `/api/waste-items` | List/search waste items (`?q=` and `?category=`) |
| `GET` | `/api/waste-items/:id` | Single waste item details + matching campus bins |
| `POST` | `/api/ai-scan` | Mock AI vision prediction, safety check & matching campus bins |
| `POST` | `/api/ai-assistant` | Grounded Q&A with Mock AI fallback for unknown items |
| `POST` | `/api/ai-summarize` | Generates Short Summary, Detailed Explanation, and Warnings |
| `GET` | `/api/bins` | List/filter campus bins (`?category=` and `?q=`) |
| `POST` | `/api/bins` | Create a campus bin (enforces GLA University bounds) |
| `PUT` | `/api/bins/:id` | Update bin details or coordinates (enforces GLA University bounds) |
| `PATCH` | `/api/bins/:id/verify` | Toggle `Verified by Admin` / `Test Data – Unverified` status |
| `GET` | `/api/suggestions` | List submitted campus waste suggestions |
| `POST` | `/api/suggestions` | Submit a new suggestion (optional base64 photo) |
| `PATCH` | `/api/suggestions/:id` | Update suggestion status (`Pending`, `Reviewed`, `Approved`) |

---

## Transparency & Safety Notes

- **Mock AI Labelling:** When no verified SQLite record matches a voice query or camera scan, results are explicitly tagged **Unverified – Mock AI Mode** with a confidence score and contamination warnings.
- **Test Map Pins:** Seeded campus bins carry an explicit **Test Data – Unverified** badge until verified by an administrator via **Admin Mode**.
- **Privacy:** The Campus Bin Map does **not** request live GPS (`navigator.geolocation`) and stays bounded to GLA University, Mathura (`27.6015–27.6105, 77.5895–77.6005`).
