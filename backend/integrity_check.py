import os
import ast
import sys

def check_integrity():
    print("Starting Integrity Check...")
    error_count = 0
    
    # Files to check
    files = [
        "app/orchestrator.py",
        "app/agents/data_analyst.py",
        "app/llm_client.py",
        "app/web_search.py",
        "app/ingest.py",
        "ui.py",
        "app/agents/critic.py",
        "app/api.py"
    ]
    
    for file_path in files:
        if not os.path.exists(file_path):
             print(f"MISSING: {file_path}")
             error_count += 1
             continue
             
        try:
            with open(file_path, "r", encoding="utf-8") as f:
                content = f.read()
            ast.parse(content)
            print(f"OK: {file_path}")
        except SyntaxError as e:
            print(f"SYNTAX ERROR in {file_path}: {e}")
            error_count += 1
        except Exception as e:
            print(f"ERROR reading {file_path}: {e}")
            error_count += 1
            
    if error_count == 0:
        print("Integrity Check PASSED. System is ready.")
        sys.exit(0)
    else:
        print(f"Integrity Check FAILED with {error_count} errors.")
        sys.exit(1)

if __name__ == "__main__":
    check_integrity()
