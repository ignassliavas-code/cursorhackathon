import { NextRequest, NextResponse } from 'next/server';

interface AutomationRequest {
  recommendation: string;
  url: string;
  analysisData?: any;
  processedData?: any;
}

interface AutomationStep {
  id: string;
  description: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  timestamp?: string;
}

// Import shared task storage
import { taskStorage } from './shared-storage';

export async function POST(request: NextRequest) {
  try {
    const { recommendation, url, analysisData, processedData }: AutomationRequest = await request.json();
    
    if (!recommendation || !url) {
      return NextResponse.json({ 
        success: false, 
        error: 'Recommendation and URL are required' 
      }, { status: 400 });
    }

    // Validate URL format
    try {
      new URL(url);
    } catch {
      return NextResponse.json({ 
        success: false, 
        error: 'Invalid URL format' 
      }, { status: 400 });
    }

    // Generate task ID
    const taskId = `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Analyze recommendation to create preliminary steps
    const steps = await createPreliminarySteps(recommendation);
    
    // Store task in memory
    const taskData = {
      id: taskId,
      recommendation,
      url,
      analysisData,
      processedData, // Include processed data from OpenAI
      status: 'pending',
      steps,
      progress: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    taskStorage.set(taskId, taskData);
    
    // Debug: Confirm task was stored
    console.log('🟢 MAIN ROUTE: Stored task:', taskId, 'with CMS detection:', analysisData?.cmsDetection?.cms);
    console.log('🟢 MAIN ROUTE: TaskStorage now has:', taskStorage.size, 'tasks');
    console.log('🟢 MAIN ROUTE: TaskStorage keys:', Array.from(taskStorage.keys()));
    console.log('🟢 MAIN ROUTE: Global storage check:', !!globalThis.__taskStorage);
    console.log('🟢 MAIN ROUTE: Storage sizes match:', taskStorage.size === globalThis.__taskStorage?.size);

    return NextResponse.json({
      success: true,
      taskId,
      steps,
      message: 'Automation task created successfully'
    });

  } catch (error) {
    console.error('Browser automation API error:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to create automation task' 
    }, { status: 500 });
  }
}

async function createPreliminarySteps(recommendation: string): Promise<AutomationStep[]> {
  // Analyze the recommendation to create appropriate steps
  const recLower = recommendation.toLowerCase();
  
  const steps: AutomationStep[] = [
    {
      id: '1',
      description: 'Initialize browser and navigate to website',
      status: 'pending'
    }
  ];

  // Add specific steps based on recommendation type
  if (recLower.includes('meta') || recLower.includes('description') || recLower.includes('title')) {
    steps.push(
      {
        id: '2',
        description: 'Locate website head section or meta tag editor',
        status: 'pending'
      },
      {
        id: '3', 
        description: 'Add or modify meta tags',
        status: 'pending'
      },
      {
        id: '4',
        description: 'Verify meta tag implementation',
        status: 'pending'
      }
    );
  } else if (recLower.includes('heading') || recLower.includes('h1') || recLower.includes('h2')) {
    steps.push(
      {
        id: '2',
        description: 'Analyze current heading structure',
        status: 'pending'
      },
      {
        id: '3',
        description: 'Modify heading hierarchy',
        status: 'pending'
      },
      {
        id: '4', 
        description: 'Validate heading structure changes',
        status: 'pending'
      }
    );
  } else if (recLower.includes('alt') || recLower.includes('image')) {
    steps.push(
      {
        id: '2',
        description: 'Identify images missing alt text',
        status: 'pending'
      },
      {
        id: '3',
        description: 'Add descriptive alt text to images',
        status: 'pending'
      },
      {
        id: '4',
        description: 'Verify alt text implementation',
        status: 'pending'
      }
    );
  } else {
    // Generic steps for other recommendations
    steps.push(
      {
        id: '2',
        description: 'Analyze current page state',
        status: 'pending'
      },
      {
        id: '3',
        description: 'Implement recommended changes',
        status: 'pending'
      },
      {
        id: '4',
        description: 'Verify implementation',
        status: 'pending'
      }
    );
  }

  steps.push({
    id: '5',
    description: 'Generate completion report',
    status: 'pending'
  });

  return steps;
}

// GET endpoint to check task status
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const taskId = searchParams.get('taskId');
  
  if (!taskId) {
    return NextResponse.json({ 
      success: false, 
      error: 'Task ID is required' 
    }, { status: 400 });
  }

  const task = taskStorage.get(taskId);
  
  if (!task) {
    return NextResponse.json({ 
      success: false, 
      error: 'Task not found' 
    }, { status: 404 });
  }

  return NextResponse.json({
    success: true,
    task
  });
}
