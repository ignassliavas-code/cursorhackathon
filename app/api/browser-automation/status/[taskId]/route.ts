import { NextRequest, NextResponse } from 'next/server';
import { taskStorage } from '../../shared-storage';

export async function GET(
  request: NextRequest,
  { params }: { params: { taskId: string } }
) {
  try {
    const taskId = params.taskId;
    
    if (!taskId) {
      return NextResponse.json({ 
        success: false, 
        error: 'Task ID is required' 
      }, { status: 400 });
    }

    // Get the stored task data
    const storedTask = taskStorage.get(taskId);
    
    if (!storedTask) {
      return NextResponse.json({ 
        success: false, 
        error: 'Task not found' 
      }, { status: 404 });
    }

    // Return current status and progress
    return NextResponse.json({
      success: true,
      taskId,
      status: storedTask.status,
      progress: storedTask.progress || 0,
      currentStep: storedTask.currentStep || 'Initializing...',
      steps: storedTask.steps || [],
      startTime: storedTask.createdAt,
      lastUpdate: storedTask.updatedAt,
      details: storedTask.details || null,
      isRunning: storedTask.status === 'running' || storedTask.status === 'pending',
      isComplete: storedTask.status === 'completed' || storedTask.status === 'failed'
    });

  } catch (error) {
    console.error('Error fetching task status:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch task status'
    }, { status: 500 });
  }
}
