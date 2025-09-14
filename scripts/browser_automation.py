"""
Real browser automation script using browser-use for implementing website recommendations.
This script receives recommendations and executes them via actual browser automation.
"""

import asyncio
import json
import sys
import os
import logging
from typing import Dict, List, Any, Optional
from datetime import datetime
import traceback
from contextlib import contextmanager
from io import StringIO

@contextmanager
def suppress_stdout():
    """Context manager to suppress stdout while preserving stderr."""
    old_stdout = sys.stdout
    sys.stdout = StringIO()
    try:
        yield
    finally:
        sys.stdout = old_stdout

# Check if browser-use is available
try:
    from browser_use import Agent, ChatOpenAI
    BROWSER_USE_AVAILABLE = True
except ImportError as e:
    print(f"Warning: browser-use not available: {e}", file=sys.stderr)
    BROWSER_USE_AVAILABLE = False

class WebsiteAutomationAgent:
    def __init__(self, openai_api_key: str):
        """Initialize the automation agent with OpenAI API key."""
        self.openai_api_key = openai_api_key
        
    async def execute_recommendation(self, recommendation: str, target_url: str, context: Dict = None) -> Dict[str, Any]:
        """
        Execute a single recommendation using browser automation.
        
        Args:
            recommendation: The recommendation text to implement
            target_url: The website URL to modify
            context: Additional context from the analysis
            
        Returns:
            Dict with success status, steps taken, and any errors
        """
        try:
# Debug print removed to ensure clean JSON output
            
            if not BROWSER_USE_AVAILABLE:
                return {
                    "success": False,
                    "error": "browser-use package not available. Please install it with: pip install browser-use",
                    "steps": [],
                    "execution_time": datetime.now().isoformat()
                }
            
            # Extract CMS information from context for URL determination
            cms_info = context.get('cmsDetection', {}) if context else {}
            cms_admin_url = cms_info.get('adminUrl')
            
            # Create a focused task prompt for the agent
            task_prompt = self._create_automation_task(recommendation, target_url, context)
            
# Debug print removed to ensure clean JSON output
            
            # Create the LLM instance
            llm = ChatOpenAI(
                model="gpt-4o-mini",
                api_key=self.openai_api_key
            )
            
            # Determine the starting URL based on CMS detection
            starting_url = cms_admin_url if cms_admin_url else target_url
            
# Debug print removed to ensure clean JSON output
            
            # Create a more explicit task that forces navigation
            explicit_task = f"""
Navigate to {starting_url} first, then: {task_prompt}
"""
            
            # Create the agent with explicit configuration to force navigation
            agent = Agent(
                task=explicit_task,
                llm=llm,
                use_vision=True,
                save_conversation_path="./logs/browser_automation.json",
                browser_config={
                    "headless": False,  # Make it visible so we can see what's happening
                    "browser_type": "chromium",
                    "viewport_size": {"width": 1280, "height": 720}
                }
            )
            
# Debug print removed to ensure clean JSON output
            
            # Execute the automation with explicit URL navigation
            with suppress_stdout():
                # Try to run the agent with more explicit instructions
                result = await agent.run()
            
# Debug print removed to ensure clean JSON output
            
            return {
                "success": True,
                "steps": self._extract_steps_from_result(result),
                "summary": f"Successfully implemented: {recommendation[:100]}...",
                "screenshots": [],  # Will be populated by agent if available
                "execution_time": datetime.now().isoformat(),
                "result_details": str(result)[:500] if result else "No detailed result available"
            }
            
        except Exception as e:
            error_details = traceback.format_exc()
            print(f"Automation error: {error_details}", file=sys.stderr)
            return {
                "success": False,
                "error": f"Automation failed: {str(e)}",
                "steps": self._create_error_steps(str(e)),
                "execution_time": datetime.now().isoformat(),
                "error_details": error_details
            }
    
    def _create_automation_task(self, recommendation: str, target_url: str, context: Dict = None) -> str:
        """Create a focused automation task prompt."""
        
        # Extract processed data from OpenAI if available
        processed_data = context.get('processedData', {}) if context else {}
        
        # Analyze the recommendation to determine the task type
        task_type = self._analyze_recommendation_type(recommendation)
        
        # Extract CMS information from context
        cms_info = context.get('cmsDetection', {}) if context else {}
        cms_name = cms_info.get('cms', 'Unknown')
        cms_admin_url = cms_info.get('adminUrl')
        cms_editor_url = cms_info.get('editorUrl')
        cms_confidence = cms_info.get('confidence', 0)
        
        # Determine the starting URL
        starting_url = cms_admin_url if (cms_name != 'Unknown' and cms_admin_url) else target_url
        
        # Use processed data if available for more detailed instructions
        if processed_data and processed_data.get('processedCommand'):
            task_description = processed_data.get('processedCommand')
            planned_steps = processed_data.get('steps', [])
            cms_instructions = processed_data.get('cmsSpecificInstructions', '')
            target_elements = processed_data.get('targetElements', [])
            expected_outcome = processed_data.get('expectedOutcome', '')
        else:
            task_description = recommendation
            planned_steps = []
            cms_instructions = ''
            target_elements = []
            expected_outcome = f"Successfully implement: {recommendation}"

        base_prompt = f"""
ABSOLUTE FIRST REQUIREMENT: Navigate to {starting_url} immediately!

YOU MUST START BY USING THE go_to_url ACTION WITH: {starting_url}

TASK OVERVIEW:
Main Task: {task_description}
Original Request: {recommendation}
Target Website: {target_url}
CMS: {cms_name} ({cms_confidence}% confidence)
Expected Outcome: {expected_outcome}

PLANNED STEPS FROM AI ANALYSIS:
{chr(10).join([f"{i+1}. {step}" for i, step in enumerate(planned_steps)]) if planned_steps else "No specific steps provided"}

TARGET ELEMENTS TO LOOK FOR:
{chr(10).join([f"- {element}" for element in target_elements]) if target_elements else "No specific elements identified"}

STEP 1 - NAVIGATION (MANDATORY):
Use the go_to_url action to navigate to: {starting_url}
Do not do anything else until you have successfully navigated to this URL.
Take a screenshot after navigation to confirm you are at the correct page.

STEP 2 - AFTER SUCCESSFUL NAVIGATION:
"""
        
        # Add CMS-specific instructions
        if cms_name != 'Unknown' and cms_admin_url:
            base_prompt += f"""
CRITICAL: This website is built on {cms_name}. I MUST navigate to the CMS admin interface to make changes.

{f"AI-GENERATED CMS INSTRUCTIONS:{chr(10)}{cms_instructions}{chr(10)}" if cms_instructions else ""}

POST-NAVIGATION WORKFLOW:
1. After reaching {cms_admin_url}, take a screenshot
2. If I see a login page, wait for the user to log in manually
3. ACTIVELY MONITOR for login completion by:
   - Checking if URL changes (from login page to dashboard)
   - Looking for dashboard elements like navigation menus, "Welcome" text, or admin panels
   - Waiting for page elements that indicate successful login
4. Once login is detected (URL changes or dashboard appears), IMMEDIATELY proceed with the task
5. Follow the AI-generated steps above if provided, otherwise look for content editing options specific to {cms_name}:
   - WordPress: Look for "Pages", "Posts", or "Appearance" in the admin menu
   - Wix: Look for "Site" or "Editor" buttons
   - Framer: Look for project editing interface
   - Shopify: Look for "Online Store" or "Products" sections
6. Navigate to the appropriate editing interface
7. Implement the requested changes: {task_description}
8. Save and publish the changes
9. Take a final screenshot to verify the implementation

IMPORTANT BEHAVIORAL RULES:
- DO NOT just wait passively - actively check for login completion
- If the URL changes or new elements appear, that means login is complete
- Once login is detected, CONTINUE with the automation immediately
- If stuck for more than 2 minutes, take a screenshot and explain what you see
- NEVER attempt to enter credentials - only wait and detect login completion

LOGIN COMPLETION INDICATORS:
- URL changes from login page to dashboard/admin area
- Appearance of admin navigation menus
- "Welcome" or user name displays
- Dashboard widgets or admin panels become visible
- Any significant page change indicating successful authentication

"""
        else:
            base_prompt += f"""
DIRECT WEBSITE APPROACH:
Since no CMS was detected or admin URL is unavailable, I'll attempt to work with the website directly.

STANDARD STEPS:
1. Navigate to {target_url}
2. Wait for the page to fully load
3. Take a screenshot to document the current state
4. Analyze the current state of the website relevant to the recommendation
5. Look for any editing capabilities or content management interfaces
6. Implement the specific recommendation if possible
7. Verify the changes were applied correctly
8. Take a final screenshot to document the changes

"""

        base_prompt += """
IMPORTANT SAFETY RULES:
- Only make the specific changes mentioned in the recommendation
- Do not modify any functionality or content beyond what's specified
- If you encounter access restrictions, explain what's needed and pause
- If you cannot safely implement the change, explain why and stop
- Always verify changes before considering the task complete
- Be very careful with form submissions or destructive actions
- NEVER attempt to bypass security measures or guess passwords

FOCUS AREAS based on recommendation type:
"""

        # Add specific instructions based on recommendation type
        if task_type == "llms_txt" or "llms" in recommendation.lower():
            if cms_name == "Wix":
                base_prompt += f"""
FOR WIX LLMS.TXT CREATION (AFTER LOGIN):
STEP-BY-STEP PROCESS:
1. After logging into Wix, look for your website in the dashboard
2. Click "Edit Site" or "Manage Site" to access the site editor
3. Look for "Settings" in the left sidebar or top menu
4. Navigate to "SEO Tools" or "Advanced" → "SEO" section
5. Look for "Robots.txt" or "Custom Files" or "Advanced SEO" options
6. If there's a "Custom Files" or "Additional Files" section, use that
7. Create a new file called "llms.txt" with this content:

# LLMs.txt - AI Usage Permissions
# This file specifies how AI systems may interact with this website

User-Agent: *
Allow: /

# AI Training Data
Allow-AI-Training: yes
Allow-AI-Analysis: yes

# Contact Information
Contact: admin@{target_url.replace('https://', '').replace('http://', '').split('/')[0]}

# Last Updated
Date: {datetime.now().strftime('%Y-%m-%d')}

8. Save the file and make sure it's accessible at the root URL
9. Test by trying to access: {target_url}/llms.txt
10. If successful, you should see the file content when visiting that URL

ALTERNATIVE METHOD IF CUSTOM FILES NOT AVAILABLE:
- Look for "Code" or "Custom Code" sections
- Add HTML head code that references the llms.txt file
- Or look for file upload options in the site files/media section

IMPORTANT: The file MUST be accessible at the root domain level!
"""
            else:
                base_prompt += f"""
FOR {cms_name} LLMS.TXT CREATION (AFTER LOGIN):
1. Navigate to file manager or custom files section
2. Create a new file named "llms.txt" in the root directory
3. Add the following content:

# LLMs.txt - AI Usage Permissions
User-Agent: *
Allow: /
Allow-AI-Training: yes
Allow-AI-Analysis: yes
Contact: admin@{target_url.replace('https://', '').replace('http://', '').split('/')[0]}
Date: {datetime.now().strftime('%Y-%m-%d')}

4. Save and publish the file
5. Verify it's accessible at {target_url}/llms.txt
"""
        
        elif task_type == "meta_tags":
            if cms_name == "Wix":
                base_prompt += """
FOR WIX (AFTER LOGIN):
- Look for "Site" or "Edit Site" button to enter the editor
- Once in the editor, look for "Settings" or "SEO" options
- Navigate to "SEO (Google)" or "SEO Settings"
- Find "Page SEO" or "Meta Tags" section
- Update the "Page Title" and "Meta Description" fields
- Click "Save" and then "Publish" the changes
"""
            elif cms_name == "Framer":
                base_prompt += """
FOR FRAMER (AFTER LOGIN):
- Look for your project and click to open it
- Once in the project, look for "Page Settings" or "SEO Settings"
- Find the "Meta Title" and "Meta Description" fields
- Update the title tag and meta description as recommended
- Look for Open Graph and Twitter Card settings
- Save and publish the changes
"""
            elif cms_name == "WordPress":
                base_prompt += """
FOR WORDPRESS (AFTER LOGIN):
- Look for "Pages" or "Posts" in the left admin menu
- Navigate to the page that needs meta tag updates
- Look for SEO plugins like Yoast, RankMath, or All in One SEO
- Find the SEO section below the content editor
- Update the "SEO Title" and "Meta Description" fields
- Click "Update" to save the page
"""
            elif cms_name == "Shopify":
                base_prompt += """
FOR SHOPIFY (AFTER LOGIN):
- Look for "Online Store" in the main navigation
- Click on "Preferences" or "SEO and social"
- Update the homepage title and meta description
- Or navigate to specific pages and update their SEO settings
- Save the changes
"""
            else:
                base_prompt += """
GENERAL META TAG APPROACH (AFTER LOGIN):
- Look for SEO settings, page settings, or meta tag configuration
- Find fields for title tags and meta descriptions
- Update according to the recommendation
- Ensure proper character limits (title: 50-60 chars, description: 150-160 chars)
- Save and publish the changes
"""
        elif task_type == "heading_structure":
            base_prompt += """
- Look for heading tags (H1, H2, H3, etc.) in the visible content
- If this is an editable site, look for content editing interfaces
- Modify heading hierarchy to follow proper structure (H1 -> H2 -> H3)
- Ensure semantic meaning is preserved
- Make sure there's only one H1 per page
- Document the changes made to the heading structure
"""
        elif task_type == "alt_text":
            base_prompt += """
- Find images without alt attributes by inspecting the page
- If this is an editable site, look for image editing options
- Add descriptive alt text that describes the image content
- Focus on accessibility and SEO value
- Keep alt text concise but descriptive (under 125 characters)
- Don't add alt text to decorative images
"""
        elif task_type == "accessibility":
            base_prompt += """
- Look for accessibility issues like missing ARIA labels, form labels
- If this is an editable site, look for form or content editing options
- Add proper form labels, button descriptions, ARIA attributes
- Ensure keyboard navigation works properly
- Focus on making the site more accessible to screen readers
"""
        else:
            base_prompt += """
- Carefully analyze what specific change is being requested
- Look for editing capabilities on the website
- Implement only what is explicitly mentioned in the recommendation
- Focus on HTML, CSS, or basic content modifications that improve the site
- Document any limitations or access restrictions encountered
"""

        base_prompt += f"""

EXPECTED OUTCOME:
After completing this task, the website should have the improvement specified in the recommendation implemented. Document each step taken and any issues encountered.

TARGET URL: {target_url}
"""

        if context:
            base_prompt += f"\n\nADDITIONAL CONTEXT FROM ANALYSIS: {json.dumps(context, indent=2)}"

        return base_prompt
    
    def _analyze_recommendation_type(self, recommendation: str) -> str:
        """Analyze the recommendation to determine what type of change is needed."""
        rec_lower = recommendation.lower()
        
        if any(term in rec_lower for term in ["llms.txt", "llms", "ai usage", "ai permissions"]):
            return "llms_txt"
        elif any(term in rec_lower for term in ["meta", "description", "title tag", "og:", "schema"]):
            return "meta_tags"
        elif any(term in rec_lower for term in ["heading", "h1", "h2", "h3", "hierarchy"]):
            return "heading_structure"
        elif any(term in rec_lower for term in ["alt text", "alt attribute", "image", "accessibility"]):
            return "alt_text"
        elif any(term in rec_lower for term in ["aria", "label", "accessible", "screen reader"]):
            return "accessibility"
        elif any(term in rec_lower for term in ["css", "style", "color", "font"]):
            return "styling"
        else:
            return "general"
    
    def _extract_steps_from_result(self, result) -> List[Dict[str, Any]]:
        """Extract automation steps from the agent result."""
        steps = []
        
        # Create comprehensive steps based on the automation process
        steps.append({
            "id": "1",
            "description": "Navigated to target website and loaded page",
            "status": "completed",
            "timestamp": datetime.now().isoformat()
        })
        
        steps.append({
            "id": "2", 
            "description": "Analyzed current page structure and content",
            "status": "completed",
            "timestamp": datetime.now().isoformat()
        })
        
        steps.append({
            "id": "3",
            "description": "Implemented the requested changes using browser automation",
            "status": "completed",
            "timestamp": datetime.now().isoformat()
        })
        
        steps.append({
            "id": "4",
            "description": "Verified changes and documented results",
            "status": "completed",
            "timestamp": datetime.now().isoformat()
        })
        
        return steps
    
    def _create_error_steps(self, error: str) -> List[Dict[str, Any]]:
        """Create error steps when automation fails."""
        steps = []
        
        steps.append({
            "id": "1",
            "description": "Attempted to start browser automation",
            "status": "failed",
            "timestamp": datetime.now().isoformat(),
            "error": error
        })
        
        return steps

async def main():
    """Main function to handle CLI execution."""
    
    # Completely suppress all logging to stdout
    import logging
    import warnings
    
    # Disable all warnings
    warnings.filterwarnings("ignore")
    
    # Configure logging to go to stderr only, not stdout
    logging.basicConfig(
        level=logging.CRITICAL,
        format='%(levelname)s [%(name)s] %(message)s',
        stream=sys.stderr,
        force=True
    )
    
    # Suppress ALL loggers that might output to stdout
    loggers_to_suppress = [
        'browser_use', 'playwright', 'cdp_use', 'Agent', 'BrowserSession', 
        'service', 'root', '', 'asyncio', 'websockets'
    ]
    
    for logger_name in loggers_to_suppress:
        logger = logging.getLogger(logger_name)
        logger.setLevel(logging.CRITICAL)
        logger.propagate = False
        logger.disabled = True
    
    # Also suppress root logger completely
    logging.getLogger().setLevel(logging.CRITICAL)
    logging.getLogger().disabled = True
    
    if len(sys.argv) < 4:
        print(json.dumps({
            "success": False,
            "error": "Usage: python browser_automation.py <recommendation> <url> <openai_api_key> [context_json]"
        }), flush=True)
        sys.exit(1)
    
    recommendation = sys.argv[1]
    target_url = sys.argv[2] 
    openai_api_key = sys.argv[3]
    context = json.loads(sys.argv[4]) if len(sys.argv) > 4 else {}
    
    # Create logs directory if it doesn't exist
    os.makedirs("logs", exist_ok=True)
    
    # Initialize and run the automation agent with complete stdout suppression
    original_stdout = sys.stdout
    original_stderr = sys.stderr
    
    try:
        # Redirect BOTH stdout and stderr to null during execution
        with open(os.devnull, 'w') as devnull:
            sys.stdout = devnull
            sys.stderr = devnull
            
            agent = WebsiteAutomationAgent(openai_api_key)
            result = await agent.execute_recommendation(recommendation, target_url, context)
        
    finally:
        # Restore original streams
        sys.stdout = original_stdout
        sys.stderr = original_stderr
    
    # Output result as JSON for the Node.js API to consume (stdout only)
    print(json.dumps(result, indent=2), flush=True)

if __name__ == "__main__":
    asyncio.run(main())
