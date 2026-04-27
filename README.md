# ✦ Marketing AI Studio

> RAG-powered AI content generator for reels, social posts & marketing strategies — built with Next.js 16 + Gemini API + local SQLite storage.

![Marketing AI Studio](https://img.shields.io/badge/Next.js-16-black?logo=next.js) ![Gemini](https://img.shields.io/badge/Gemini-2.5_Flash-blue?logo=google) ![SQLite](https://img.shields.io/badge/Storage-SQLite_Local-green)

---

## ✨ Features

- 🎬 **Intent Detection** — auto-classifies requests: Reel / Post / Strategy / General
- 📚 **RAG System** — loads expert knowledge files matching your intent
- 🤖 **Gemini AI** — uses `gemini-2.5-flash` with fallback chain across models
- 💾 **Local SQLite** — all conversations saved locally to `app/data/conversations.db`
- 🕐 **History Panel** — browse, search, re-load, and delete past generations
- ⚡ **Glassmorphism UI** — light frosted-glass design with animated blobs and waves

---

## 🚀 Quick Start

### 1. Clone the repo
```bash
git clone https://github.com/YOUR_USERNAME/marketing-ai-studio.git
cd marketing-ai-studio/app
```

### 2. Install dependencies
```bash
npm install
```

### 3. Set up your API key
```bash
cp .env.example .env.local
# Edit .env.local and add your Gemini API key
# Get a free key at: https://aistudio.google.com/apikey
```

### 4. Run the dev server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📁 Project Structure

```
app/
├── knowledge/
│   ├── reels_system.txt          # Expert reel scripting rules (RAG)
│   ├── social_media_rules.txt    # Platform-specific post guidelines (RAG)
│   └── strategy_frameworks.txt   # SOSTAC, 7Cs, segmentation models (RAG)
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── chat/route.ts         # POST /api/chat — main generation endpoint
│   │   │   └── conversations/        # GET / DELETE conversation history
│   │   ├── page.tsx                  # Main dashboard UI
│   │   └── globals.css               # Glassmorphism design system
│   └── lib/
│       ├── ai/
│       │   ├── providers/gemini.ts   # Gemini client with model fallback chain
│       │   └── rag.ts               # Intent detection + knowledge loader
│       └── db/
│           └── sqlite.ts             # Local SQLite CRUD operations
├── data/                             # Auto-created — SQLite DB stored here (gitignored)
└── .env.local                        # Your API key (gitignored)
```

---

## 🔌 API

### `POST /api/chat`
```json
{
  "message": "create reel for coffee shop targeting students"
}
```
Returns structured content with hook, script, hashtags, metadata, and saves to local DB.

### `GET /api/conversations`
Returns all saved conversations. Supports `?q=search` and `?stats=1`.

### `DELETE /api/conversations/:id`
Deletes a conversation by ID.

---

## 🧠 How the RAG Works

```
User Message → detectTask() → loadKnowledge()
                                     ↓
              MASTER_PROMPT + Knowledge File + User Message
                                     ↓
                           Gemini API → JSON output
                                     ↓
                      normalizeOutput() → SQLite save → Response
```

---

## ⚙️ Environment Variables

| Variable | Description |
|----------|-------------|
| `GEMINI_API_KEY` | Your Google Gemini API key (required) |

---

## 📄 License

MIT
