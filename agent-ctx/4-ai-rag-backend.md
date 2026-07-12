# Task 4: Backend AI/RAG System — Agent Work Record

## Summary
Built the complete backend AI/RAG system for the RICOWAS NO Tracker. This includes:
- Document text extraction (PDF, DOCX)
- Text chunking with overlap
- Local embedding model via HuggingFace Transformers in a worker thread
- LLM integration via OpenRouter (OpenAI-compatible)
- RAG orchestrator (index, query, delete embeddings)
- REST API endpoints for asking questions and checking status
- Automatic background indexing on NO create/update/delete

## Files Created
- `backend/src/utils/document-extractor.ts`
- `backend/src/utils/chunker.ts`
- `backend/src/workers/embedding.worker.ts`
- `backend/src/services/embedding.service.ts`
- `backend/src/services/llm.service.ts`
- `backend/src/services/rag.service.ts`
- `backend/src/controllers/ai.controller.ts`
- `backend/src/routes/ai.routes.ts`

## Files Modified
- `backend/src/config/env.ts` — added OPENROUTER_API_KEY, LLM_MODEL, EMBEDDING_MODEL
- `backend/src/config/database.ts` — added vector extension + document_embeddings table
- `backend/src/index.ts` — mounted /api/ai routes
- `backend/src/controllers/no-request.controller.ts` — added fire-and-forget RAG hooks

## Dependencies Installed
- @huggingface/transformers, pdf-parse, mammoth, openai, @types/pdf-parse

## TypeScript Check
- `tsc --noEmit` passes with zero errors

## Notes
- pdf-parse v4+ uses a class-based API (`new PDFParse({ data: buf })`), not the old function call pattern
- Worker thread singleton pattern for embedding model (avoids reloading)
- All RAG operations are fire-and-forget to not block HTTP responses
- pgvector cosine similarity search with IVFFlat index