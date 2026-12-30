import streamlit as st
import requests
import json
import os
import uuid
import streamlit_mermaid as stmd

# --- Configuration ---
API_URL = "http://localhost:8000"
st.set_page_config(page_title="Cognos Agent", layout="wide", page_icon="🤖")

# --- CSS Styling ---
# --- CSS Styling ---
st.markdown("""
<style>
    /* Global Font */
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600&display=swap');
    
    html, body, [class*="css"] {
        font-family: 'Inter', sans-serif;
    }

    /* Chat Bubbles */
    /* Chat Bubbles Container */
    .stChatMessage {
        padding: 15px;
        border-radius: 12px;
        margin-bottom: 10px;
        box-shadow: 0 2px 4px rgba(0,0,0,0.05);
    }

    /* Force Dark Text for content inside bubbles (Fix for Dark Mode) */
    .stChatMessage, 
    .stChatMessage p, 
    .stChatMessage ul, 
    .stChatMessage ol, 
    .stChatMessage li, 
    .stChatMessage h1, 
    .stChatMessage h2, 
    .stChatMessage h3, 
    .stChatMessage h4, 
    .stChatMessage h5, 
    .stChatMessage h6, 
    .stChatMessage span {
        color: #31333F !important;
    }
    
    /* User Bubble (Right/Blue-ish) */
    .stChatMessage[data-testid="stChatMessage"]:nth-child(odd) {
        background-color: #f0f4f8; 
        border: 1px solid #d1e3f0;
    }
    
    /* Agent Bubble (Left/White) */
    .stChatMessage[data-testid="stChatMessage"]:nth-child(even) {
        background-color: #ffffff;
        border: 1px solid #e0e0e0;
    }

    .stChatInputContainer { padding-bottom: 20px; }
    
    /* Sidebar Headers */
    [data-testid="stSidebar"] h1, [data-testid="stSidebar"] h2, [data-testid="stSidebar"] h3 {
        color: #4a4a4a;
    }
    
    /* Metric Values */
    [data-testid="stMetricValue"] {
        font-size: 1.2rem !important;
    }
</style>
""", unsafe_allow_html=True)

# --- Session State ---
if "messages" not in st.session_state:
    st.session_state.messages = []

# History Pruning (Memory Prevention)
MAX_HISTORY = 20 # Keep last 20 messages (approx 10 turns)
if len(st.session_state.messages) > MAX_HISTORY:
    st.session_state.messages = st.session_state.messages[-MAX_HISTORY:]
if "processed_files" not in st.session_state:
    st.session_state.processed_files = set()
if "session_id" not in st.session_state:
    st.session_state.session_id = str(uuid.uuid4())

# --- Sidebar ---
with st.sidebar:
    st.title("🎛️ Control Center")
    st.caption(f"Session ID: {st.session_state.session_id}")
    
    # Connection Check
    try:
        requests.get(f"{API_URL}/", timeout=2)
        st.success("Backend Connected", icon="🟢")
    except:
        st.error("Backend Offline", icon="🔴")
    
    st.divider()
    
    # Mode Selection (Strict vs Hybrid)
    mode = st.radio("Agent Mode", ["Strict", "Hybrid"], captions=["The Vault (Docs Only)", "The Researcher (Docs + Web)"])
    
    # Self-Critique / Loop Settings
    critique_loops = st.slider("Quality Loops", 0, 3, 0, help="0=Fastest, 3=Max Quality (Self-Correction)")
    
    st.divider()
    
    # File Uploader
    st.subheader("📂 Knowledge Base")
    uploaded_files = st.file_uploader(
        "Upload Documents", 
        type=['pdf', 'txt', 'csv', 'xlsx', 'xls', 'docx', 'md'], 
        accept_multiple_files=True
    )
    
    
    

    
    if uploaded_files:
        # Determine new files
        new_files = [f for f in uploaded_files if f.name not in st.session_state.processed_files]
        
        if new_files:
            with st.spinner(f"Ingesting {len(new_files)} new files..."):
                try:
                    files_payload = [('files', (f.name, f.getvalue(), f.type)) for f in new_files]
                    response = requests.post(f"{API_URL}/upload", files=files_payload)
                    response.raise_for_status()
                    
                    for f in new_files:
                        st.session_state.processed_files.add(f.name)
                    st.success("Files Ingested Successfully!")
                except Exception as e:
                    # Parse error
                    try:
                        err_msg = response.json().get("detail", str(e))
                        st.error(f"Ingest failed: {err_msg}")
                    except:
                        st.error(str(e))
        else:
             st.caption(f"{len(st.session_state.processed_files)} files active.")

    st.divider()
    
    # Cost Tracker
    st.subheader("💰 Cost Tracker")
    usage_placeholder = st.empty()
    
    # Auto-refresh usage
    try:
        u_resp = requests.get(f"{API_URL}/usage", timeout=1)
        if u_resp.status_code == 200:
            usage = u_resp.json()
            cost = usage.get("total_cost", 0.0)
            in_tok = usage.get("input_tokens", 0)
            out_tok = usage.get("output_tokens", 0)
            
            usage_placeholder.markdown(f"""
            **Total Cost:** `${cost:.4f}`
            
            - **Input:** {in_tok:,} toks
            - **Output:** {out_tok:,} toks
            """)
        else:
             usage_placeholder.error("Stats Error")
    except:
        usage_placeholder.caption("Stats Offline")

    st.divider()
    if st.button("Clear Conversation", type="primary"):
        st.session_state.messages = []
        st.session_state.processed_files = set() # Fix Ghost Files
        # Call backend to reset vector store/memory if needed
        try:
             requests.post(f"{API_URL}/reset")
        except:
             pass 
        st.rerun()

# --- Main Layout ---
st.title("🤖 Cognos: Agentic Intelligence")

# Tabs for Multi-Modal Agent
# Tabs for Multi-Modal Agent
tab1, tab2 = st.tabs(["💬 Chat", " Data Analysis"])

# --- TAB 1: Main Chat ---
with tab1:
    # Render History
    for message in st.session_state.messages:
        with st.chat_message(message["role"]):
            content = message["content"]
            # Handle Mermaid
            if "```mermaid" in content:
                try:
                    parts = content.split("```mermaid")
                    st.markdown(parts[0])
                    if len(parts) > 1:
                        code = parts[1].split("```")[0]
                        stmd.st_mermaid(code, height="300px")
                    if len(parts) > 2:
                        st.markdown(parts[2]) # Post-text
                except:
                    st.markdown(content)
            else:
                st.markdown(content)

    # Chat Input
    if prompt := st.chat_input("Ask about your documents..."):
        # Add User Message
        st.session_state.messages.append({"role": "user", "content": prompt})
        with st.chat_message("user"):
            st.markdown(prompt)

        # Assistant Response
        with st.chat_message("assistant"):
            message_placeholder = st.empty()
            full_response = ""
            status_placeholder = st.empty()
            
            try:
                # Prepare streaming request
                payload = {
                    "message": prompt,
                    "mode": mode.lower(),
                    "history": [], # Server manages history now via session_id
                    "critique_loops": critique_loops,
                    "session_id": st.session_state.session_id,
                    "active_files": [f.name for f in uploaded_files] if uploaded_files else []
                }
                
                with requests.post(f"{API_URL}/chat", json=payload, stream=True) as response:
                    response.raise_for_status()
                    
                    # Streaming Logic for SSE
                    current_event = None
                    
                    for line in response.iter_lines():
                        if line:
                            decoded_line = line.decode('utf-8')
                            
                            if decoded_line.startswith("event:"):
                                current_event = decoded_line.split(":", 1)[1].strip()
                            elif decoded_line.startswith("data:"):
                                data_content = decoded_line[5:].strip() # Remove 'data:'
                                
                                if current_event == "token":
                                    try:
                                        token = json.loads(data_content)
                                        full_response += token
                                        message_placeholder.markdown(full_response + "▌")
                                    except:
                                        full_response += data_content
                                        
                                elif current_event == "status":
                                    try:
                                        status_msg = json.loads(data_content)
                                        status_placeholder.markdown(f"*{status_msg}*")
                                    except:
                                        pass
                                
                                elif current_event == "error":
                                    try:
                                        err = json.loads(data_content)
                                        st.error(err)
                                        full_response = f"**Error:** {err}"
                                    except:
                                        pass

                                elif current_event == "done":
                                    status_placeholder.empty()
                    
                    message_placeholder.markdown(full_response)
                
                # Save to history FIRST
                st.session_state.messages.append({"role": "assistant", "content": full_response})

                # Post-processing for Mermaid (force re-render to load component script)
                if "```mermaid" in full_response:
                    st.rerun()
                
            except Exception as e:
                st.error(f"Error communicating with agent: {e}")

# --- TAB 2: Knowledge Graph ---


# --- TAB 3: Data Analysis ---
with tab2:
    st.header("📊 Data Analyst")
    st.caption("Analyze CSV/Excel files using Python logic (Pandas).")
    
    data_query = st.text_input("Ask a question about your data:", placeholder="e.g., 'What is the average revenue per region?'")
    
    if st.button("Run Analysis", key="btn_analyze"):
        if not data_query:
            st.warning("Please enter a query.")
        else:
            with st.spinner("Analyzing data..."):
                try:
                    # Get list of currently active files from the uploader
                    # uploaded_files is the Streamlit object from the sidebar
                    active_filenames = [f.name for f in uploaded_files] if uploaded_files else []
                    
                    payload = {
                        "query": data_query,
                        "file_list": active_filenames
                    }
                    response = requests.post(f"{API_URL}/analyze_data", json=payload)
                    response.raise_for_status()
                    result = response.json()
                    
                    answer = result.get("answer", "No answer")
                    
                    # Check for Mermaid in answer
                    import re
                    # Regex to find all mermaid blocks (case insensitive, tolerant of spaces)
                    mermaid_pattern = r"```\s*mermaid\s*(.*?)```"
                    parts = re.split(mermaid_pattern, answer, flags=re.DOTALL | re.IGNORECASE)
                    
                    if len(parts) > 1:
                        # Iterate through parts: evens are text, odds are mermaid code
                        for i, part in enumerate(parts):
                            if i % 2 == 0:
                                st.markdown(part)
                            else:
                                code = part.strip()
                                with st.expander(f"🛠️ Debug Chart {i//2 + 1}"):
                                    st.code(code, language="mermaid")
                                stmd.st_mermaid(code, height="400px")
                    else:
                        st.markdown(answer)
                         
                except Exception as e:
                    st.error(f"Analysis failed: {e}")
