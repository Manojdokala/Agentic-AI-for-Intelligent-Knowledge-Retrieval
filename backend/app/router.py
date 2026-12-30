import re
import os
from enum import Enum
from typing import List, Optional

class RouteType(Enum):
    EMPTY = "EMPTY"

    FILE = "FILE"
    DATA = "DATA"
    CHAT_ONLY = "CHAT_ONLY" # Fallback if history exists but no new input

class InputRouter:
    def __init__(self):

        self.data_extensions = {'.csv', '.xlsx', '.xls'}
        self.doc_extensions = {'.pdf', '.docx', '.txt', '.md'}

    def route_input(self, user_query: str, active_file_path: Optional[str] = None, history_len: int = 0) -> dict:
        """
        Traffic Cop: Decides where the request goes.
        """


        # 2. Check for Active Data File
        # If a CSV/Excel is loaded, we bias towards Data Agent unless explicitly told otherwise?
        # Actually, simpler: if data file exists, treat as DATA path for "querying the data".
        if active_file_path:
            ext = os.path.splitext(active_file_path)[1].lower()
            if ext in self.data_extensions:
                return {
                    "type": RouteType.DATA,
                    "payload": active_file_path
                }
            elif ext in self.doc_extensions:
                # Check if user explicitly wants Data Analysis on this doc (e.g., "Plot table from PDF")
                data_keywords = ["plot", "chart", "graph", "analyze table", "correlation", "trend"]
                if any(k in user_query.lower() for k in data_keywords):
                     return {
                        "type": RouteType.DATA,
                        "payload": active_file_path
                     }
                
                # Otherwise, standard RAG
                return {
                    "type": RouteType.FILE,
                    "payload": active_file_path
                }

        # 3. Check for Empty State (No file, no URL, no history)
        if not active_file_path and history_len == 0:
            # Maybe pure chitchat? But "Strict" mode implies we need documents.
            # User instruction: "Case A (No Data) -> Reply: Please provide doc".
            # We'll return EMPTY to signal this rejection.
            return {
                "type": RouteType.EMPTY,
                "payload": None
            }

        # 4. Fallback: Chat with History (or just general question)
        # If we have history but no current file, we assume conversation continuation?
        # But if the Goal is RAG, we might still want to warn.
        # However, plan says: "Case D (Data Exists) -> Send to Retrieval".
        # If history_len > 0, we assume data exists in vector store from previous turns?
        # We can't easily check VectorStore *content* here efficiently.
        # Let's assume if history exists, we are in CHAT_ONLY flow (which uses Retrieval).
        
        return {
            "type": RouteType.CHAT_ONLY,
            "payload": None
        }

