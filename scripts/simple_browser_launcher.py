#!/usr/bin/env python3
"""
Simple browser launcher that creates a side-by-side experience.
This opens your chat interface and WordPress in positioned windows.
"""

import asyncio
import json
import sys
import os
import logging
import time
from pathlib import Path
import http.server
import socketserver
import threading
from browser_use import Agent, ChatOpenAI

def setup_logging():
    """Setup logging to stderr to avoid stdout interference."""
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s - %(levelname)s - %(message)s',
        stream=sys.stderr
    )

def detect_cms_type(url):
    """Detect CMS type from URL patterns."""
    url_lower = url.lower()
    
    if 'wordpress.com' in url_lower:
        return 'WordPress.com'
    elif 'wix.com' in url_lower:
        return 'Wix'
    elif 'squarespace.com' in url_lower:
        return 'Squarespace'
    elif 'shopify' in url_lower:
        return 'Shopify'
    elif 'webflow.com' in url_lower:
        return 'Webflow'
    elif 'framer.com' in url_lower:
        return 'Framer'
    else:
        return 'WordPress (Self-hosted)'

def detect_cms_admin_url(url):
    """Detect CMS admin URL based on platform."""
    url_lower = url.lower()
    
    if 'wordpress.com' in url_lower:
        return 'https://wordpress.com/log-in'
    elif 'wix.com' in url_lower:
        return 'https://www.wix.com/my-account/site-selector/?buttonText=Select%20Site&title=Select%20a%20Site&autoSelectOnSingleSite=true&actionUrl=https%3A%2F%2Feditor.wix.com%2Fhtml%2Feditor%2Fweb%2Frenderer%2Fedit'
    elif 'squarespace.com' in url_lower:
        return 'https://account.squarespace.com/login'
    elif 'shopify' in url_lower:
        # Extract shop name from URL like shop.shopify.com
        if '.shopify.com' in url_lower:
            shop_name = url_lower.split('.shopify.com')[0].split('://')[-1]
            return f'https://{shop_name}.shopify.com/admin'
        return 'https://accounts.shopify.com/login'
    elif 'webflow.com' in url_lower:
        return 'https://webflow.com/dashboard'
    elif 'framer.com' in url_lower:
        return 'https://framer.com/projects'
    else:
        # Default to WordPress wp-admin
        return url.rstrip('/') + '/wp-admin'

def get_cms_specific_instructions(cms_type, user_request):
    """Get CMS-specific implementation instructions."""
    
    # Determine if this is an llms.txt request
    is_llms_request = 'llms' in user_request.lower() or 'llms.txt' in user_request.lower()
    
    if cms_type == "WordPress.com":
        if is_llms_request:
            return """
FOR WORDPRESS.COM LLMS.TXT CREATION:
1. Look for "Pages" in the left sidebar and click it
2. Click "Add New Page" 
3. Set the page title to "llms" (this will create the URL /llms)
4. In the content area, add this text:

# LLMs.txt - AI Usage Permissions
# This file specifies how AI systems may interact with this website

User-Agent: *
Allow: /

# AI Training Data  
Allow-AI-Training: yes
Allow-AI-Analysis: yes

# Contact Information
Contact: admin@yoursite.com

5. Click "Publish" to make the page live
6. Verify the page is accessible at yoursite.wordpress.com/llms
            """
    elif cms_type == "WordPress (Self-hosted)":
        if is_llms_request:
            return """
FOR SELF-HOSTED WORDPRESS LLMS.TXT CREATION:
1. Go to "Appearance" → "Theme Editor" in the left sidebar
2. Look for "functions.php" in the file list and click it
3. Add this code at the end of the file:

// Add llms.txt endpoint
add_action('init', function() {
    add_rewrite_rule('^llms\\.txt$', 'index.php?llms_txt=1', 'top');
});

add_action('template_redirect', function() {
    if (get_query_var('llms_txt')) {
        header('Content-Type: text/plain');
        echo "# LLMs.txt - AI Usage Permissions\\n";
        echo "User-Agent: *\\n";
        echo "Allow: /\\n\\n";
        echo "Allow-AI-Training: yes\\n";
        echo "Allow-AI-Analysis: yes\\n";
        exit;
    }
});

4. Click "Update File"
5. Go to "Settings" → "Permalinks" and click "Save Changes" to flush rewrite rules
            """
    elif cms_type == "Wix":
        if is_llms_request:
            return """
FOR WIX LLMS.TXT CREATION:
1. Look for "Settings" in the left sidebar
2. Navigate to "SEO Tools" or "Advanced" → "SEO"  
3. Look for "Custom Files" or "robots.txt" section
4. If available, add a custom file called "llms.txt" with the content above
5. If custom files aren't available, create a new page called "llms" and add the content there
6. Make sure the page is published and accessible
            """
    elif cms_type == "Shopify":
        if is_llms_request:
            return """
FOR SHOPIFY LLMS.TXT CREATION:
1. Go to "Online Store" → "Themes"
2. Click "Actions" → "Edit files"
3. In the "Templates" folder, create a new file called "page.llms.liquid"
4. Add this content:

# LLMs.txt - AI Usage Permissions
User-Agent: *
Allow: /
Allow-AI-Training: yes
Allow-AI-Analysis: yes

5. Save the file
6. Go to "Online Store" → "Pages"
7. Create a new page with handle "llms" and template "page.llms"
8. Publish the page
            """
    
    # Default instructions for other requests
    return f"""
GENERAL IMPLEMENTATION INSTRUCTIONS:
1. Navigate through the {cms_type} admin interface
2. Look for the appropriate section to implement: {user_request}
3. Follow {cms_type} best practices for the implementation
4. Verify the changes are saved and active
5. Test that the implementation works as expected
    """

def start_http_server():
    """Start HTTP server for the chat interface."""
    try:
        script_dir = Path(__file__).parent
        
        class CustomHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
            def __init__(self, *args, **kwargs):
                super().__init__(*args, directory=str(script_dir), **kwargs)
        
        port = 8080
        with socketserver.TCPServer(("", port), CustomHTTPRequestHandler) as httpd:
            logging.info(f"HTTP server started on port {port}")
            httpd.serve_forever()
    except Exception as e:
        logging.error(f"Failed to start HTTP server: {e}")

async def launch_guided_automation(task_data):
    """Launch guided automation workflow: CMS login → wait → implement request."""
    try:
        # Get OpenAI API key
        openai_api_key = os.environ.get('OPENAI_API_KEY')
        if not openai_api_key:
            raise ValueError("OPENAI_API_KEY environment variable is required")
        
        # Get task details
        task_id = task_data.get('id', 'unknown')
        target_url = task_data.get('url', 'https://example.com')
        user_request = task_data.get('request', 'Add llms.txt file')
        cms_type = detect_cms_type(target_url)
        admin_url = detect_cms_admin_url(target_url)
        
        logging.info(f"Starting guided automation for {cms_type}")
        logging.info(f"Request: {user_request}")
        logging.info(f"Admin URL: {admin_url}")
        
        # Initialize ChatOpenAI for browser-use
        llm = ChatOpenAI(
            model="gpt-4o-mini",
            api_key=openai_api_key,
            temperature=0.1
        )
        
        # Create comprehensive automation task
        automation_task = f"""
GUIDED AUTOMATION WORKFLOW FOR {cms_type}:

PHASE 1: SETUP & LOGIN
1. Navigate to {admin_url}
2. Wait for the login page to load completely
3. Display a clear message: "Please log in to your {cms_type} account. I'll wait for you to complete the login."
4. Wait patiently for the user to manually log in (do not attempt to enter credentials)
5. Detect when login is successful by looking for dashboard/admin interface elements
6. Once logged in, display: "Login successful! Now I'll help you implement: {user_request}"

PHASE 2: IMPLEMENT REQUEST
Based on the request "{user_request}" and CMS type "{cms_type}":

{get_cms_specific_instructions(cms_type, user_request)}

PHASE 3: COMPLETION
1. Verify the implementation was successful
2. Display: "Task completed successfully! Your {user_request} has been implemented."
3. Provide a summary of what was done

IMPORTANT RULES:
- NEVER attempt to guess or enter login credentials
- Wait patiently for human login - this is critical
- Be very clear about what you're doing at each step
- If you encounter any issues, explain them clearly and wait for guidance
- Only proceed to implementation after successful login detection
        """
        
        # Create the automation agent
        automation_agent = Agent(
            task=automation_task,
            llm=llm,
            headless=False,
            browser_type="chromium"
        )
        
        logging.info("Starting browser automation...")
        result = await automation_agent.run()
        
        return {
            "success": True,
            "message": f"Guided automation completed for {cms_type}",
            "cms_detected": cms_type,
            "admin_url": admin_url,
            "request": user_request,
            "automation_result": str(result)
        }
        
    except Exception as e:
        logging.error(f"Failed to launch browsers: {e}")
        return {
            "success": False,
            "error": str(e),
            "details": "Failed to launch side-by-side browsers"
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
            result = await launch_guided_automation(task_data)
        
        # Output result as JSON to stdout
        print(json.dumps(result), flush=True)
        
    except Exception as e:
        logging.error(f"Main execution error: {e}")
        error_result = {
            "success": False,
            "error": str(e),
            "details": "Failed to execute guided automation"
        }
        print(json.dumps(error_result), flush=True)

if __name__ == "__main__":
    asyncio.run(main())
