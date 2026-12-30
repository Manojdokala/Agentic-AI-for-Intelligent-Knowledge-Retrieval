from fastapi import FastAPI, UploadFile, File, HTTPException, Form
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import shutil
import os
import logging
import json
from .orchestrator import handle_query_stream, register_data_file, Orchestrator

from .ingest import ingest_text, ingest_file
from .vectorstore import get_vectorstore
from .embeddings import embed_texts
from .memory import MemoryManager

# Setup Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("API")

app = FastAPI(title="Agentic RAG API", description="Backend for the Luxury RAG Interface")

# Initialize Memory Manager
memory_manager = MemoryManager(max_history_len=10)

# CORS Setup
origins = ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Models
class ChatRequest(BaseModel):
    message: str
    mode: str = "strict"
    top_k: int = 6
    max_iterations: int = 3
    history: List[dict] = [] # Client-side history (still supported, but session_id preferred)
    critique_loops: int = 0
    session_id: Optional[str] = None # Added for session management
    active_files: Optional[List[str]] = None # Strict file filtering

@app.get("/")
def read_root():
    return {"status": "online", "message": "Agentic RAG Backend is Running"}

@app.post("/upload")
async def upload_files(files: List[UploadFile] = File(...)):
    """
    Handle multiple file uploads. Saves them to UPLOAD_DIR and ingests them.
    """
    upload_dir = os.environ.get("UPLOAD_DIR", "./data/uploads")
    os.makedirs(upload_dir, exist_ok=True)
    
    saved_paths = []
    
    try:
        vs = get_vectorstore()
        total_chunks = 0
        
        for file in files:
            safe_filename = os.path.basename(file.filename or "upload.txt")
            file_path = os.path.join(upload_dir, safe_filename)
            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(file.file, buffer)
            saved_paths.append(file_path)
            
            # Register for Data Analyst (if applicable)
            register_data_file(file_path)
            
            # Ingest & Embed
            chunks = ingest_file(file_path, safe_filename)
            if chunks:
                texts = [c.text for c in chunks]
                embeddings = embed_texts(texts)
                vs.add_chunks(chunks, embeddings)
                total_chunks += len(chunks)

        # Refresh BM25 index so newly uploaded documents are immediately searchable
        from .retriever import get_retriever
        get_retriever().refresh()
        
        return {"status": "success", "message": f"Successfully processed {len(saved_paths)} files ({total_chunks} chunks).", "files": [os.path.basename(f.filename or "upload.txt") for f in files]}
        
    except Exception as e:
        logger.error(f"Upload failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/chat")
async def chat(request: ChatRequest):
    """
    Process a chat message using the orchestrator with STREAMING response.
    Returns: Server-Sent Events (SSE) stream.
    """
    try:
        logger.info(f"Received Query: {request.message} [Mode: {request.mode}] [Session: {request.session_id}]")
        
        # History Handling
        if request.session_id:
            # Server-side history
            current_history_objects = memory_manager.get_messages(request.session_id)
            # Convert to list of dicts for orchestrator compatibility if keeping current orchestrator logic
            # OR pass the raw messages if updated. 
            # Current `orchestrator.py` expects `history: list`. We can pass list of dicts.
            # Convert BaseMessage to dict format expected by LLM clients often [{'role': 'user', 'content': ...}]
            
            history_list = []
            for msg in current_history_objects:
                role = "user" if msg.type == "human" else "model"
                history_list.append({"role": role, "parts": [msg.content]})
            
            request_history = history_list
            
            # We want to capture the response to save it back to memory
            # So we wrap the generator
            
            return StreamingResponse(
                chat_stream_wrapper(request.message, request.mode, request_history, request.critique_loops, request.session_id, request.active_files),
                media_type="text/event-stream"
            )

        else:
            # Fallback to client-side history or empty
            return StreamingResponse(
                handle_query_stream(request.message, request.mode, request.history, request.critique_loops, request.active_files),
                media_type="text/event-stream"
            )
        
    except Exception as e:
        logger.error(f"Chat failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

async def chat_stream_wrapper(message: str, mode: str, history: List[dict], critique_loops: int, session_id: str, active_files: List[str] = None):
    """
    Wraps the orchestrator stream to capture the full response for memory.
    """
    full_response = ""
    
    # 1. Save User Message
    memory_manager.add_user_message(session_id, message)
    
    async for event in handle_query_stream(message, mode, history, critique_loops, active_files):
        # Extract token content if possible to build full response
        # Event format: "event: token\ndata: "chunk"\n\n"
        # We need to parse this string to get the token.
        
        try:
            lines = event.split('\n')
            event_type = None
            data = None
            for line in lines:
                if line.startswith("event: "):
                    event_type = line.replace("event: ", "").strip()
                if line.startswith("data: "):
                    data_str = line.replace("data: ", "").strip()
                    # data is json string
                    if data_str:
                        try:
                            # It might be double encoded if not careful, orchestrator does json.dumps
                            data = json.loads(data_str)
                        except:
                            data = data_str
            
            if event_type == "token" and data:
                 full_response += str(data)
                 
        except Exception as err:
            pass # Don't break stream on parsing error
            
        yield event
        
    # 2. Save AI Response
    if full_response:
        memory_manager.add_ai_message(session_id, full_response)




@app.post("/reset")
async def reset_session():
    """
    Clears Vector Store, Uploads, and Memory.
    """
    try:
        # 1. Clear Vector Store
        vs = get_vectorstore()
        vs.reset()
        
        # 2. Clear Uploads Dir
        upload_dir = os.environ.get("UPLOAD_DIR", "./data/uploads")
        if os.path.exists(upload_dir):
            shutil.rmtree(upload_dir)
            os.makedirs(upload_dir, exist_ok=True)
            
        # 3. Refresh retriever BM25 index and orchestrator state
        from .retriever import get_retriever
        from .orchestrator import _orchestrator
        get_retriever().refresh()
        _orchestrator.active_file_path = None
        if os.path.exists(".active_context"):
            os.remove(".active_context")
        
        logger.info("🧹 System Reset Success.")
        return {"status": "success", "message": "System memory cleared."}
    except Exception as e:
        logger.error(f"Reset failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Validations

    
class AnalyzeRequest(BaseModel):
    query: str
    filename: Optional[str] = None
    file_list: Optional[List[str]] = None # List of active files from UI

@app.post("/analyze_data")
async def analyze_data(request: AnalyzeRequest):
    """
    Process a Data Analysis query on the active CSV/Excel.
    """
    from .orchestrator import _orchestrator
    import os
    from .config import UPLOAD_DIR
    
    analyst = _orchestrator.data_analyst
    
    # 1. Clear previous state to avoid "Ghost Files"
    analyst.reset_data()
    
    loaded_count = 0
    active_files = request.file_list if request.file_list else []
    
    if os.path.exists(UPLOAD_DIR):
        for fname in os.listdir(UPLOAD_DIR):
            # Strict Filtering: Only load files that are currently active in UI
            if active_files and fname not in active_files:
                continue
                
            if fname.endswith(('.csv', '.xlsx', '.xls', '.txt', '.pdf')):
                fpath = os.path.join(UPLOAD_DIR, fname)
                if analyst.load_data(fpath, fname):
                    loaded_count += 1
    
    if loaded_count == 0:
        return {"answer": "No active data files found. Please ensure files are uploaded and active."}
    
    # Analyze
    # effectively passing None for file_path relies on the fact we just loaded everything manually above
    result = analyst.analyze_file(None, request.query)
    return {"answer": result}

@app.get("/usage")
async def get_usage():
    """
    Returns current session token usage and cost.
    """
    from .llm_client import TOKEN_USAGE
    return TOKEN_USAGE

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
