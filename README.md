# AeroRAG 🚀

AeroRAG is a premium, high-speed, local-first **Retrieval-Augmented Generation (RAG)** application. It features a modern **React + TypeScript** frontend, a fast **Node.js + Express** backend, and a dynamic local vector store. 

AeroRAG implements a **Dual-Provider Hybrid Pipeline**, combining Google's embedding engine with both Google Gemini and **Groq** LLMs. This architecture allows you to run ultra-fast semantic searches and text generation on free tiers without hitting standard rate limits.

---

## 🌟 Key Features

- **Dual-Provider LLM Integration:** Choose between **Google Gemini API** or the ultra-fast, free-tier **Groq API** for grounded answer generation.
- **Hybrid RAG Pipeline:** Combines the generous free limits of Google's `gemini-embedding-001` model (for document chunking and query vectorization) with Groq's high-speed inference (Llama 3.3, Llama 3.1, Mixtral, Gemma 2) to bypass generation quotas.
- **Multi-Format Ingestion:** Extracts text from **PDF**, **DOCX (Word)**, **TXT**, and **Markdown (MD)** out-of-the-box.
- **Persistent Local Vector Store:** A lightweight, dependency-free vector index in Node.js calculating cosine similarity. Bypasses typical Windows binary compiler issues associated with ChromaDB/FAISS.
- **Grounded Answers with Interactive Citations:** Clickable inline citations (e.g., `[Source 1]`) highlight document sources, character offsets, matching percentage, and snippets in the dedicated **Grounding Sources Panel**.
- **Modern Glassmorphic UI:** Sleek charcoal styling with neon accents, responsive layout, loading skeletons, and interactive state indicators.

---

## 🏗️ Technical Architecture & Pipeline

### 1. Document Ingestion Flow (Gemini Embeddings)
```
[User Document] ──> [File Type Routing] ──> [Text Extraction]
                                                   │
                                                   ▼
[db.json] <── [Batch Embeddings] <── [Recursive Splitter]
             (gemini-embedding-001)
```
1. **Extraction:** Plain text is extracted from files using `pdf-parse`, `mammoth`, or raw text decoders.
2. **Chunking:** Documents are split using a `RecursiveCharacterTextSplitter` with customizable chunk sizes and overlap.
3. **Embeddings:** Chunks are batch-embedded via Gemini's `gemini-embedding-001` model into high-dimensional vectors and saved locally in `backend/data/db.json`.

### 2. Retrieval & Generation Flow (Hybrid System)
```
[User Query] ──> [Embed Query (Gemini)] ──> [Similarity Search] ──> [Retrieve Top-K Chunks]
                                                                           │
                                                                           ▼
[Interactive Answer] <── [Gemini or Groq API] <── [Grounded Prompt Context Assembly]
```
1. **Query Vectorization:** The search query is embedded using `gemini-embedding-001`.
2. **Semantic Search:** Calculates the Cosine Similarity metric against all chunk vectors:
   $$\text{Cosine Similarity} = \frac{\mathbf{A} \cdot \mathbf{B}}{\|\mathbf{A}\| \|\mathbf{B}\|}$$
3. **Prompt Construction:** The top $K$ matching snippets are retrieved, structured, and injected into a strict grounding prompt.
4. **LLM Generation:** 
   - **Google Gemini:** Calls `generateContent` using `gemini-1.5-flash`, `gemini-2.0-flash`, or `gemini-1.5-pro`.
   - **Groq API:** Calls the standard OpenAI-compatible endpoint (`https://api.groq.com/openai/v1/chat/completions`) using high-speed models like `llama-3.3-70b-versatile` or `mixtral-8x7b-32768`.

---

## 🛠️ Project Structure

```
├── package.json         # Coordinates dev and install scripts
├── .gitignore           # Ignores local data, node modules, and secrets
├── README.md            # Project guide and architecture documentation
├── backend/
│   ├── src/
│   │   ├── index.ts     # Express server with Express routes & API fetchers
│   │   ├── parser.ts    # Document parsers (PDF, Word, Text)
│   │   ├── splitter.ts  # Text splitter with overlaps
│   │   ├── vectorDb.ts  # Local vector database schema & similarity matching
│   │   └── test-rag.ts  # Test suite verifying text splitting & math ranking
│   ├── package.json
│   └── tsconfig.json
└── frontend/
    ├── src/
    │   ├── App.tsx      # Core state controller & layouts
    │   ├── index.css    # Responsive CSS styling stylesheet
    │   └── components/  # Layout, Chat, Configuration, and Source Viewer
    ├── package.json
    └── tsconfig.json
```

---

## ⚡ Quickstart Guide

### Prerequisites
- **Node.js** (v18 or newer)
- **NPM** (v9 or newer)
- **Google Gemini API Key** (Obtain from [Google AI Studio](https://aistudio.google.com/))
- **Groq API Key** *(Optional, recommended)* (Obtain from [Groq Console](https://console.groq.com/))

### Installation
From the root directory, run the installation script:
```bash
npm run install:all
```

### Running the Application
To run both backend (port 5000) and frontend (port 5173) simultaneously:
```bash
npm run dev
```
Open your browser and navigate to `http://localhost:5173`.

---

## ⚙️ Configuration Setup

1. **Required Gemini Key:** Since semantic search indexing requires an embedding model, paste your **Gemini API Key** into the settings panel.
2. **Select LLM Provider:**
   - **Gemini:** Paste your Gemini key and select models (e.g. `gemini-1.5-flash`).
   - **Groq:** Select **Groq** as the provider, paste your **Groq API Key**, and choose from the Groq models (e.g., `llama-3.3-70b-versatile` or `llama-3.1-8b-instant`).

---

## 🧪 Testing and Verification

To verify the mathematical correctness of text chunking and similarity search vectors offline without using API credits:
```bash
cd backend
npx ts-node src/test-rag.ts
```
