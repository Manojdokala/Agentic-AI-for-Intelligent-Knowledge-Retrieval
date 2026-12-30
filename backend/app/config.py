import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Constants
CHUNK_SIZE = 2000  # Optimized for Gemini Context (Larger chunks = Better RAG)
CHUNK_OVERLAP = 200
DEFAULT_TOP_K = 12
MAX_AGENT_ITERATIONS = 3
TOKEN_BUDGET = 32000  # Increased for Gemini 2.0 Flash context

EMBEDDING_MODEL_NAME = "models/text-embedding-004"
CHROMA_PERSIST_DIR = os.getenv("CHROMA_PERSIST_DIR", "./data/chroma")
UPLOAD_DIR = os.getenv("UPLOAD_DIR", "./data/uploads")

DEFAULT_MODE = "strict"

# --- Model Configuration (The "Dream Team") ---

# 1. The "Big Brain" (General Chat & Logic)
# Llama 3.3 70B: Best all-rounder. Fast & Smart.
MODEL_LOGIC = "groq/llama-3.3-70b-versatile" 
MODEL_CHAT = MODEL_LOGIC
MODEL_MAIN = MODEL_LOGIC

# 2. The "Coder" (Data Analysis & Python)
# Qwen 2.5 is decommissioned. Falling back to Llama 3.3 70B.
MODEL_ANALYST = "groq/llama-3.3-70b-versatile" 

# 3. The "Critic" (Reasoning & Review)
# DeepSeek R1: "Thinking" model for complex validation.
MODEL_CRITIC = "groq/deepseek-r1-distill-llama-70b"

# 4. The "Speedster" (Summaries & Ingestion)
# Llama 3.1 8B: Instant speed for small tasks.
MODEL_SPEEDY = "groq/llama-3.1-8b-instant"
MODEL_CONTEXT = MODEL_SPEEDY
MODEL_INGESTION = MODEL_SPEEDY

# 5. Backup
MODEL_STABLE = "groq/llama-3.3-70b-versatile" 
MODEL_BACKUP = "groq/llama-3.3-70b-versatile"
MODEL_RESEARCHER = "groq/llama-3.3-70b-versatile" 

# API Keys
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY") 
GROQ_API_KEY = os.getenv("GROQ_API_KEY")
# OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY") # Removed as requested

MAX_CRITIQUE_LOOPS = 5

# Ensure directories exist
os.makedirs(CHROMA_PERSIST_DIR, exist_ok=True)
os.makedirs(UPLOAD_DIR, exist_ok=True)
