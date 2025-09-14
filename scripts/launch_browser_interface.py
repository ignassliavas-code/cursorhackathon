#!/usr/bin/env python3
"""
Launch browser automation with integrated chat interface.
This script opens a browser window with a custom HTML interface that includes
step-by-step guidance and AI assistance.
"""

import asyncio
import json
import sys
import os
import logging
import http.server
import socketserver
import threading
import webbrowser
import time
from pathlib import Path

def setup_logging():
    """Setup logging to stderr to avoid stdout interference."""
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s - %(levelname)s - %(message)s',
        stream=sys.stderr
    )

def start_local_server(port=8080):
    """Start a local HTTP server to serve the chat interface."""
    try:
        # Get the directory where this script is located
        script_dir = Path(__file__).parent
        
        class CustomHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
            def __init__(self, *args, **kwargs):
                super().__init__(*args, directory=str(script_dir), **kwargs)
        
        # Find an available port
        while port < 8090:
            try:
                httpd = socketserver.TCPServer(("", port), CustomHTTPRequestHandler)
                logging.info(f"HTTP server started on port {port}")
                httpd.serve_forever()
                break
            except OSError:
                port += 1
                continue
        
        return port
    except Exception as e:
        logging.error(f"Failed to start HTTP server: {e}")
        return None

async def launch_browser_with_interface(task_data):
    """Launch browser-use with integrated chat interface."""
    try:
        # Import browser-use components
        from browser_use import Agent, ChatOpenAI
        
        # Get OpenAI API key
        openai_api_key = os.environ.get('OPENAI_API_KEY')
        if not openai_api_key:
            raise ValueError("OPENAI_API_KEY environment variable is required")
        
        # Initialize the LLM
        llm = ChatOpenAI(
            model="gpt-4o-mini",
            api_key=openai_api_key,
            temperature=0.1
        )
        
        # Start HTTP server for chat interface in a separate thread
        port = 8080
        server_thread = threading.Thread(
            target=start_local_server, 
            args=(port,), 
            daemon=True
        )
        server_thread.start()
        
        # Wait for server to start
        time.sleep(2)
        
        # Get task details
        task_id = task_data.get('id', 'unknown')
        target_url = task_data.get('url', 'https://example.com')
        recommendation = task_data.get('recommendation', 'Implement website improvements')
        
        logging.info(f"Starting browser-use automation for: {target_url}")
        
        # Determine if this is a WordPress.com hosted site
        is_wordpress_com = 'wordpress.com' in target_url
        admin_url = target_url
        
        if is_wordpress_com:
            # For WordPress.com sites, use the main WordPress.com login
            admin_url = 'https://wordpress.com/log-in'
            login_instructions = "This is a WordPress.com hosted site. You'll need to log in through the main WordPress.com login page first."
        else:
            # For self-hosted WordPress, try /wp-admin
            if not target_url.endswith('/wp-admin'):
                admin_url = target_url.rstrip('/') + '/wp-admin'
            login_instructions = "Navigate to your WordPress admin panel and log in with your credentials."

        # Create browser-use agent with a simpler dual-window approach
        agent = Agent(
            task=f"""You are a browser automation assistant. Create a side-by-side experience:

STEP 1: Navigate to http://localhost:{port}/browser_chat_interface.html?taskId={task_id}&url={target_url}

STEP 2: Resize this window to take up the RIGHT side of the screen (about 400px wide)

STEP 3: Open a new browser window and navigate to {admin_url}

STEP 4: Position the WordPress window on the LEFT side of the screen (taking up the remaining space)

STEP 5: Now you have:
- LEFT: WordPress window (where you do the work)  
- RIGHT: Chat interface window (for guidance)

STEP 6: Help the user log in and create the llms.txt file in the LEFT window

This creates a natural side-by-side experience without iframe issues.

Target: {target_url}
Admin: {admin_url}
Type: {"WordPress.com hosted" if is_wordpress_com else "Self-hosted WordPress"}

Simple approach: Two positioned windows that look like one interface.""",
            llm=llm,
            headless=False,
            browser_type="chromium",
            viewport_size=(400, 900)  # Smaller width for chat window
        )
        
        # Execute the automation task
        result = await agent.run()
        
        return {
            "success": True,
            "message": "Browser automation with chat interface launched successfully",
            "interface_url": f"http://localhost:{port}/browser_chat_interface.html?taskId={task_id}",
            "task_id": task_id,
            "target_url": target_url,
            "automation_result": str(result) if result else "Browser automation started"
        }
        
    except ImportError as e:
        logging.error(f"browser-use not available: {e}")
        return {
            "success": False,
            "error": "browser-use library not installed",
            "details": "Please install browser-use: pip install browser-use"
        }
    except Exception as e:
        logging.error(f"Failed to launch browser automation: {e}")
        return {
            "success": False,
            "error": str(e),
            "details": "Failed to launch browser automation with chat interface"
        }

async def main():
    """Main execution function."""
    setup_logging()
    
    try:
        if len(sys.argv) < 2:
            result = {"error": "Task data is required"}
        else:
            task_data = json.loads(sys.argv[1])
            logging.info(f"Received task data: {task_data}")
            result = await launch_browser_with_interface(task_data)
        
        # Output result as JSON to stdout
        print(json.dumps(result), flush=True)
        
    except Exception as e:
        logging.error(f"Main execution error: {e}")
        error_result = {
            "success": False,
            "error": str(e),
            "details": "Failed to execute browser interface launcher"
        }
        print(json.dumps(error_result), flush=True)

if __name__ == "__main__":
    asyncio.run(main())
