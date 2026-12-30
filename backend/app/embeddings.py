import os
import time
from typing import List
from chromadb import EmbeddingFunction, Documents, Embeddings
from sentence_transformers import SentenceTransformer
import google.generativeai as genai
from .config import GEMINI_API_KEY, EMBEDDING_MODEL_NAME

# --- Configuration ---
USE_GOOGLE = False
if GEMINI_API_KEY:
    try:
        genai.configure(api_key=GEMINI_API_KEY)
        USE_GOOGLE = True
        print("[OK] Optimized: Using Google Embeddings (text-embedding-004)")
    except Exception as e:
        print(f"[WARN] Google Auth Failed ({e}). Falling back to local.")

# Load Local Model (Fallback)
_local_model = None
try:
    _local_model = SentenceTransformer("all-MiniLM-L6-v2")
except Exception as e:
    print(f"Error loading local model: {e}")

class UniversalEmbeddingFunction(EmbeddingFunction):
    def __call__(self, input: Documents) -> Embeddings:
        if not input: return []
        return embed_texts(input)

def get_embedding_function():
    return UniversalEmbeddingFunction()

def embed_texts(texts: List[str]) -> List[List[float]]:
    """
    Embeds texts using Google API (Priority) or Local Model (Fallback).
    Auto-batches for Google API to respect limits.
    """
    if not texts: return []
    
    # 1. Google API Strategy
    if USE_GOOGLE:
        try:
            results = []
            # Google Batch Limit is usually 100 docs per call, but let's be safe with 20
            batch_size = 20 
            for i in range(0, len(texts), batch_size):
                batch = texts[i:i+batch_size]
                # Embed content returns dictionary
                resp = genai.embed_content(
                    model=EMBEDDING_MODEL_NAME,
                    content=batch,
                    task_type="retrieval_document"
                )
                # 'embedding' key contains list of embeddings
                if 'embedding' in resp:
                    results.extend(resp['embedding'])
                else:
                    # Fallback single item loop if batch fails structure
                    for text in batch:
                        r = genai.embed_content(model=EMBEDDING_MODEL_NAME, content=text)
                        results.append(r['embedding'])
                time.sleep(0.2) # Rate limit safety
            return results
        except Exception as e:
            print(f"[WARN] Google Embedding Failed: {e}. Switching to Local.")
            # Fall through to local

    # 2. Local Fallback
    if _local_model:
        return _local_model.encode(texts, convert_to_tensor=False).tolist()
        
    return []

def embed_query(text: str) -> List[float]:
    """
    Embeds a single query string.
    """
    if USE_GOOGLE:
        try:
            resp = genai.embed_content(
                model=EMBEDDING_MODEL_NAME,
                content=text,
                task_type="retrieval_query"
            )
            return resp['embedding']
        except Exception as e:
            print(f"Query Embedding Error using Google: {e}")
            
    if _local_model:
        return _local_model.encode([text], convert_to_tensor=False).tolist()[0]
        
    raise RuntimeError("No embedding model available.")
