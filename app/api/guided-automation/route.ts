import { NextRequest, NextResponse } from 'next/server';

interface AutomationAction {
  type: 'navigate' | 'fill_text' | 'click' | 'wait_for_user' | 'complete_step';
  target?: string;
  value?: string;
  description: string;
}

interface GuidedAutomationRequest {
  taskId: string;
  stepId: string;
  action: 'get_next_action' | 'execute_action' | 'pause_for_input' | 'resume';
  userInput?: string;
  context?: any;
}

// In-memory storage for guided automation sessions
const guidedSessions = new Map<string, any>();

export async function POST(request: NextRequest) {
  try {
    const { taskId, stepId, action, userInput, context }: GuidedAutomationRequest = await request.json();

    console.log('🤖 Guided Automation:', { taskId, stepId, action });

    switch (action) {
      case 'get_next_action':
        return handleGetNextAction(taskId, stepId, context);
      
      case 'execute_action':
        return handleExecuteAction(taskId, stepId, userInput);
      
      case 'pause_for_input':
        return handlePauseForInput(taskId, stepId);
      
      case 'resume':
        return handleResume(taskId, stepId, userInput);
      
      default:
        return NextResponse.json({
          success: false,
          error: 'Invalid action'
        }, { status: 400 });
    }

  } catch (error) {
    console.error('Guided automation error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to process guided automation request'
    }, { status: 500 });
  }
}

async function handleGetNextAction(taskId: string, stepId: string, context: any) {
  // Generate AI-powered next action based on current step
  const nextAction = await generateNextAction(stepId, context);
  
  return NextResponse.json({
    success: true,
    action: nextAction,
    requiresUserInput: nextAction.type === 'fill_text',
    pauseForConfirmation: true
  });
}

async function handleExecuteAction(taskId: string, stepId: string, userInput?: string) {
  // Log the action execution
  console.log('🚀 Executing action for step:', stepId, 'with input:', userInput);
  
  // Here you would integrate with browser-use for actual execution
  // For now, simulate execution
  
  return NextResponse.json({
    success: true,
    message: 'Action executed successfully',
    nextStep: getNextStepId(stepId)
  });
}

async function handlePauseForInput(taskId: string, stepId: string) {
  // Store the pause state
  const session = guidedSessions.get(taskId) || {};
  session.pausedAt = stepId;
  session.status = 'waiting_for_input';
  guidedSessions.set(taskId, session);
  
  return NextResponse.json({
    success: true,
    message: 'Paused for user input',
    status: 'waiting_for_input'
  });
}

async function handleResume(taskId: string, stepId: string, userInput?: string) {
  // Resume with user input
  const session = guidedSessions.get(taskId) || {};
  session.userInput = userInput;
  session.status = 'resumed';
  guidedSessions.set(taskId, session);
  
  return NextResponse.json({
    success: true,
    message: 'Resumed with user input',
    userInput
  });
}

async function generateNextAction(stepId: string, context: any): Promise<AutomationAction> {
  // AI-powered action generation based on step and context
  switch (stepId) {
    case 'nav_admin':
      return {
        type: 'navigate',
        target: context?.cmsDetection?.adminUrl || 'admin panel',
        description: 'Navigate to CMS admin panel'
      };
    
    case 'find_files_section':
      return {
        type: 'click',
        target: 'file management section',
        description: 'Look for file management or custom files section'
      };
    
    case 'create_llms_file':
      return {
        type: 'fill_text',
        value: generateLLMSContent(context?.url),
        description: 'Create llms.txt file with AI usage permissions'
      };
    
    default:
      return {
        type: 'wait_for_user',
        description: 'Waiting for user guidance'
      };
  }
}

function generateLLMSContent(url?: string): string {
  const domain = url ? new URL(url).hostname : 'example.com';
  
  return `# LLMs.txt - AI Usage Permissions
# This file specifies how AI systems may interact with this website

User-Agent: *
Allow: /

# AI Training Data
Allow-AI-Training: yes
Allow-AI-Analysis: yes

# Contact Information
Contact: admin@${domain}

# Last Updated
Date: ${new Date().toISOString().split('T')[0]}

# Additional Information
# This website allows AI systems to crawl and analyze content
# for training and research purposes while respecting user privacy`;
}

function getNextStepId(currentStepId: string): string | null {
  const stepOrder = [
    'nav_admin',
    'wait_login', 
    'find_files_section',
    'create_llms_file',
    'verify_implementation'
  ];
  
  const currentIndex = stepOrder.indexOf(currentStepId);
  return currentIndex < stepOrder.length - 1 ? stepOrder[currentIndex + 1] : null;
}
