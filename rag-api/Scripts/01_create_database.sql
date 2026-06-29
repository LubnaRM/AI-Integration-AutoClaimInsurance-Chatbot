-- Run as PostgreSQL superuser (psql -U postgres)
-- Creates database and enables pgvector for RAG embeddings

CREATE DATABASE auto_claim_rag;

\c auto_claim_rag

CREATE EXTENSION IF NOT EXISTS vector;
