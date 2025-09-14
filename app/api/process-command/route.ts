import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';

interface ProcessCommandRequest {
  userInput: string;
  url: string;
  cmsDetection?: {
    cms: string;
    confidence: number;
    adminUrl: string;
    editorUrl: string;
    indicators: string[];
  };
  analysisData?: any;
}

export async function POST(request: NextRequest) {
  try {
    console.log('ðŸ” PROCESS-COMMAND: Starting request processing');
    console.log('ðŸ” PROCESS-COMMAND: OpenAI API key exists:', !!process.env.OPENAI_API_KEY);
    console.log('ðŸ” PROCESS-COMMAND: OpenAI API key length:', process.env.OPENAI_API_KEY?.length);
    
    const { userInput, url, cmsDetection, analysisData }: ProcessCommandRequest = await request.json();
    console.log('ðŸ” PROCESS-COMMAND: Request data:', { userInput, url, cms: cmsDetection?.cms });

    if (!process.env.OPENAI_API_KEY) {
      console.error('âŒ PROCESS-COMMAND: No OpenAI API key found');
      return NextResponse.json({
        success: false,
        error: 'OpenAI API key not configured'
      }, { status: 500 });
    }

    // Initialize OpenAI client inside the function to ensure env vars are loaded
    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY || 'REDACTED',
    });

    // Create a detailed prompt for OpenAI to process the user's request
    const systemPrompt = `You are an expert web developer and CMS specialist. Your job is to take a user's natural language request about website improvements and convert it into a detailed, actionable plan for browser automation.

WEBSITE CONTEXT:
- URL: ${url}
- CMS: ${cmsDetection?.cms || 'Unknown'}
- CMS Admin URL: ${cmsDetection?.adminUrl || 'Unknown'}

IMPORTANT GUIDELINES:
1. The automation will first navigate to the CMS admin/editor URL
2. The user will manually log in (automation pauses for this)
3. After login, automation continues with the implementation
4. Be specific about UI elements, form fields, and steps
5. Consider the specific CMS when giving instructions

OUTPUT FORMAT:
Return a JSON object with:
{
  "processedCommand": "Clear, actionable description of what to implement",
  "steps": ["Step 1", "Step 2", "Step 3", ...],
  "cmsSpecificInstructions": "Detailed instructions for this specific CMS",
  "targetElements": ["CSS selectors or element descriptions to look for"],
  "expectedOutcome": "What the result should look like"
}

EXAMPLE USER REQUESTS AND RESPONSES:
- "Add meta description" â†’ Detailed steps to navigate to SEO settings and add meta description
- "Fix headings" â†’ Steps to find content editor and restructure H1, H2, H3 tags
- "Add alt text to images" â†’ Navigate to media library and add alt text to images
- "Improve page structure" â†’ Reorganize content sections for better hierarchy

Be thorough and specific!`;

    const userPrompt = `User request: "${userInput}"

Please process this request and provide detailed automation steps for the ${cmsDetection?.cms || 'detected'} CMS.`;

    console.log('ðŸ” PROCESS-COMMAND: Making OpenAI API call...');
    
    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      temperature: 0.3,
      max_tokens: 1000
    });

    console.log('ðŸ” PROCESS-COMMAND: OpenAI API call successful');
    const response = completion.choices[0].message.content;
    
    try {
      const processedData = JSON.parse(response || '{}');
      
      return NextResponse.json({
        success: true,
        ...processedData,
        originalRequest: userInput,
        cmsInfo: cmsDetection
      });
    } catch (parseError) {
      // If OpenAI didn't return valid JSON, create a structured response
      return NextResponse.json({
        success: true,
        processedCommand: userInput,
        steps: [
          `Navigate to ${cmsDetection?.adminUrl || 'CMS admin panel'}`,
          "Wait for manual user login",
          `Implement: ${userInput}`,
          "Verify changes were applied"
        ],
        cmsSpecificInstructions: `For ${cmsDetection?.cms || 'this CMS'}: ${response}`,
        targetElements: [],
        expectedOutcome: `Successfully implemented: ${userInput}`,
        originalRequest: userInput,
        cmsInfo: cmsDetection
      });
    }

  } catch (error) {
    console.error('Error processing command:', error);
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      name: error.name,
      cause: error.cause
    });
    return NextResponse.json({
      success: false,
      error: `Failed to process command: ${error.message}`,
      details: error.stack
    }, { status: 500 });
  }
}

