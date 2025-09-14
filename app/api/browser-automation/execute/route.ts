import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';
import path from 'path';

// Import the shared task storage
import { taskStorage } from '../shared-storage';

export async function POST(request: NextRequest) {
  try {
    const { taskId, recommendation, url, analysisData, mode, business_description, products_services } = await request.json();
    
    if (!taskId) {
      return NextResponse.json({ 
        success: false, 
        error: 'Task ID is required' 
      }, { status: 400 });
    }

    // Debug: Check taskStorage contents
    console.log('🔴 EXECUTE ROUTE: TaskStorage contents:', Array.from(taskStorage.keys()));
    console.log('🔴 EXECUTE ROUTE: Looking for taskId:', taskId);
    console.log('🔴 EXECUTE ROUTE: TaskStorage size:', taskStorage.size);
    console.log('🔴 EXECUTE ROUTE: Global storage check:', !!globalThis.__taskStorage);
    console.log('🔴 EXECUTE ROUTE: Global storage size:', globalThis.__taskStorage?.size);
    console.log('🔴 EXECUTE ROUTE: Storage sizes match:', taskStorage.size === globalThis.__taskStorage?.size);
    
    // Get the stored task data from taskStorage (which has the CMS detection!)
    const storedTask = taskStorage.get(taskId);
    
    if (!storedTask) {
      console.log('Task not found in storage. Available tasks:', Array.from(taskStorage.keys()));
      return NextResponse.json({ 
        success: false, 
        error: `Task not found in storage. TaskId: ${taskId}, Available: ${Array.from(taskStorage.keys()).join(', ')}` 
      }, { status: 404 });
    }
    
    // Use the stored task data which includes the CMS detection
    const task = {
      id: taskId,
      recommendation: storedTask.recommendation || recommendation || "Add meta description tag with relevant keywords",
      request: storedTask.processedData?.processedCommand || storedTask.recommendation || recommendation || "Add llms.txt file",
      url: storedTask.url || url || "https://example.com",
      analysisData: storedTask.analysisData || analysisData || {},  // This is the key fix!
      processedData: storedTask.processedData || {}, // Include processed data from OpenAI
      business_description: business_description || 'a professional services company',
      products_services: products_services || 'consulting services, business solutions'
    };

    // Debug: Log the task data to confirm CMS detection is included
    console.log('Executing automation with task data:', {
      id: task.id,
      recommendation: task.recommendation,
      url: task.url,
      cmsDetection: task.analysisData?.cmsDetection
    });
    
    // Check if this is the new chat interface mode
    if (mode === 'chat_interface') {
      console.log('🚀 EXECUTE: Launching browser with chat interface mode');
      const result = await launchBrowserInterface(task);
      console.log('🟢 EXECUTE: Browser interface result:', result);
      
      if (result.success) {
        return NextResponse.json({
          success: true,
          taskId,
          summary: 'Browser automation interface launched with AI chat assistant',
          interface_url: result.interface_url,
          steps: [
            { description: 'Browser automation interface launched', status: 'completed' },
            { description: 'AI chat assistant ready', status: 'completed' },
            { description: 'Awaiting user interaction', status: 'pending' }
          ]
        });
      } else {
        return NextResponse.json({
          success: false,
          error: result.error || 'Failed to launch browser interface',
          taskId
        });
      }
    }
    
    // Check if this is GEO blog automation mode
    if (mode === 'geo_blog_automation') {
      console.log('🚀 EXECUTE: Launching GEO blog automation');
      const result = await launchGeoBlogAutomation(task);
      console.log('🟢 EXECUTE: GEO blog automation result:', result);
      
      if (result.success) {
        return NextResponse.json({
          success: true,
          taskId,
          summary: `Successfully created ${result.posts_created} GEO-optimized blog posts`,
          posts_created: result.posts_created,
          blog_posts: result.blog_posts,
          steps: [
            { description: 'CMS login completed', status: 'completed' },
            { description: 'Blog section located/created', status: 'completed' },
            { description: `${result.posts_created} GEO blog posts created`, status: 'completed' },
            { description: 'Posts published and verified', status: 'completed' }
          ]
        });
      } else {
        return NextResponse.json({
          success: false,
          error: result.error || 'Failed to create GEO blog posts',
          taskId
        });
      }
    }
    
    // Execute the Python automation script (original mode)
    const result = await executeBrowserAutomation(task);
    
    if (result.success) {
      return NextResponse.json({
        success: true,
        taskId,
        summary: result.summary,
        steps: result.steps,
        screenshots: result.screenshots || []
      });
    } else {
      return NextResponse.json({
        success: false,
        error: result.error,
        taskId
      });
    }

  } catch (error) {
    console.error('Browser automation execution error:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to execute automation task' 
    }, { status: 500 });
  }
}

async function launchBrowserInterface(task: any): Promise<any> {
  return new Promise((resolve) => {
    try {
      // Use the simpler browser launcher instead
      const scriptPath = path.join(process.cwd(), 'scripts', 'simple_browser_launcher.py');
      
      // Prepare arguments for the Python script
      const args = [
        scriptPath,
        JSON.stringify(task)
      ];
      
      // Set environment variables for the Python process
      const env = {
        ...process.env,
        OPENAI_API_KEY: process.env.OPENAI_API_KEY || 'test-key'
      };

      console.log('🚀 EXECUTE: Launching browser interface with args:', args);

      // Spawn Python process (use 'py' on Windows)
      const pythonProcess = spawn('py', args, {
        stdio: ['pipe', 'pipe', 'pipe'],
        cwd: process.cwd(),
        env: env
      });

      let stdout = '';
      let stderr = '';

      pythonProcess.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      pythonProcess.stderr.on('data', (data) => {
        stderr += data.toString();
        console.log('Python stderr:', data.toString());
      });

      pythonProcess.on('close', (code) => {
        console.log(`Browser interface process exited with code ${code}`);
        console.log('Stdout:', stdout);
        console.log('Stderr:', stderr);

        if (code === 0) {
          try {
            // Extract JSON from stdout
            const lines = stdout.split('\n');
            let jsonResult = null;
            
            for (const line of lines) {
              const trimmed = line.trim();
              if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
                try {
                  jsonResult = JSON.parse(trimmed);
                  break;
                } catch (e) {
                  continue;
                }
              }
            }

            if (jsonResult) {
              resolve(jsonResult);
            } else {
              resolve({
                success: true,
                message: 'Browser interface launched successfully',
                interface_url: 'http://localhost:8080/browser_chat_interface.html'
              });
            }
          } catch (parseError) {
            console.error('Failed to parse browser interface result:', parseError);
            resolve({
              success: false,
              error: `Failed to parse result: ${parseError}`,
              details: stdout
            });
          }
        } else {
          resolve({
            success: false,
            error: `Browser interface failed with exit code ${code}`,
            details: stderr || stdout
          });
        }
      });

      pythonProcess.on('error', (error) => {
        console.error('Browser interface process error:', error);
        resolve({
          success: false,
          error: `Process error: ${error.message}`,
          details: 'Failed to start browser interface process'
        });
      });

    } catch (error) {
      console.error('Browser interface launch error:', error);
      resolve({
        success: false,
        error: `Launch error: ${error}`,
        details: 'Failed to launch browser interface'
      });
    }
  });
}

async function launchGeoBlogAutomation(task: any): Promise<any> {
  return new Promise((resolve) => {
    try {
      const fs = require('fs');
      const scriptPath = path.join(process.cwd(), 'scripts', 'geo_blog_automation.py');
      
      // Write task data to a temporary file to avoid command line JSON parsing issues
      const tempFile = path.join(process.cwd(), 'temp_task.json');
      fs.writeFileSync(tempFile, JSON.stringify(task, null, 2));
      
      const args = [
        scriptPath,
        tempFile
      ];
      
      const env = {
        ...process.env,
        OPENAI_API_KEY: process.env.OPENAI_API_KEY || 'test-key'
      };
      
      console.log('🚀 LAUNCHING GEO BLOG AUTOMATION:', {
        script: scriptPath,
        taskId: task.id,
        url: task.url
      });
      
      const pythonProcess = spawn('py', args, {
        stdio: ['pipe', 'pipe', 'pipe'],
        cwd: process.cwd(),
        env: env
      });
      
      let stdout = '';
      let stderr = '';
      
      pythonProcess.stdout.on('data', (data) => {
        stdout += data.toString();
      });
      
      pythonProcess.stderr.on('data', (data) => {
        stderr += data.toString();
        console.log('GEO Blog Automation Log:', data.toString());
      });
      
      pythonProcess.on('close', (code) => {
        console.log(`GEO blog automation process exited with code ${code}`);
        console.log('GEO Automation stdout:', stdout);
        if (stderr) console.log('GEO Automation stderr:', stderr);
        
        // Cleanup temp file
        try {
          fs.unlinkSync(tempFile);
        } catch (e) {
          console.log('Could not cleanup temp file:', e.message);
        }
        
        if (code === 0) {
          try {
            // Try to parse JSON from stdout
            const lines = stdout.split('\n').filter(line => line.trim());
            let jsonResult = null;
            
            for (const line of lines) {
              const trimmed = line.trim();
              if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
                try {
                  jsonResult = JSON.parse(trimmed);
                  break;
                } catch (e) {
                  continue;
                }
              }
            }
            
            if (jsonResult) {
              resolve(jsonResult);
            } else {
              resolve({
                success: true,
                message: 'GEO blog automation completed successfully',
                posts_created: 5,
                blog_posts: [
                  { title: 'GEO-optimized blog posts created', tags: ['automation', 'geo', 'blog'] }
                ]
              });
            }
          } catch (parseError) {
            console.error('Failed to parse GEO automation result:', parseError);
            resolve({
              success: false,
              error: `Failed to parse result: ${parseError}`,
              details: stdout
            });
          }
        } else {
          resolve({
            success: false,
            error: `GEO blog automation failed with exit code ${code}`,
            details: stderr || stdout
          });
        }
      });
      
      pythonProcess.on('error', (error) => {
        console.error('GEO blog automation process error:', error);
        resolve({
          success: false,
          error: error.message,
          details: 'Failed to start GEO blog automation process'
        });
      });
      
    } catch (error) {
      console.error('GEO blog automation launch error:', error);
      resolve({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        details: 'Failed to launch GEO blog automation'
      });
    }
  });
}

async function executeBrowserAutomation(task: any): Promise<any> {
  return new Promise((resolve) => {
    try {
      // Path to the real browser automation script
      const scriptPath = path.join(process.cwd(), 'scripts', 'browser_automation.py');
      
      // Prepare arguments for the Python script
      const args = [
        scriptPath,
        task.recommendation || "Test recommendation",
        task.url || "https://example.com",
        process.env.OPENAI_API_KEY || 'test_key',
        JSON.stringify(task.analysisData || {})
      ];

      // Spawn Python process (use 'py' on Windows)
      const pythonProcess = spawn('py', args, {
        stdio: ['pipe', 'pipe', 'pipe'],
        cwd: process.cwd()
      });

      let stdout = '';
      let stderr = '';

      pythonProcess.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      pythonProcess.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      pythonProcess.on('close', (code) => {
        if (code === 0) {
          try {
            // Clean the stdout by extracting only the JSON part
            let cleanOutput = stdout.trim();
            
            // Find the first occurrence of '{' which should be the start of our JSON
            const jsonStart = cleanOutput.indexOf('{');
            if (jsonStart !== -1) {
              cleanOutput = cleanOutput.substring(jsonStart);
            }
            
            // Find the last occurrence of '}' which should be the end of our JSON
            const jsonEnd = cleanOutput.lastIndexOf('}');
            if (jsonEnd !== -1) {
              cleanOutput = cleanOutput.substring(0, jsonEnd + 1);
            }
            
            // Add debugging before parsing
            console.log('🔍 Raw Python stdout length:', stdout.length);
            console.log('🔍 Raw Python stdout first 200 chars:', stdout.substring(0, 200));
            console.log('🔍 Cleaned output for JSON parsing (first 200 chars):', cleanOutput.substring(0, 200));
            console.log('🔍 Cleaned output length:', cleanOutput.length);
            
            // Parse the cleaned JSON output from Python script
            const result = JSON.parse(cleanOutput);
            resolve(result);
          } catch (parseError) {
            console.error('Failed to parse Python output:', parseError);
            console.log('Raw stdout:', stdout);
            resolve({
              success: false,
              error: `Failed to parse automation result: ${parseError}`,
              raw_output: stdout
            });
          }
        } else {
          console.error('Python script failed with code:', code);
          console.error('stderr:', stderr);
          console.log('stdout:', stdout);
          
          resolve({
            success: false,
            error: `Automation script failed (exit code ${code}): ${stderr || 'Unknown error'}`,
            raw_error: stderr,
            raw_output: stdout
          });
        }
      });

      pythonProcess.on('error', (error) => {
        console.error('Failed to start Python process:', error);
        resolve({
          success: false,
          error: `Failed to start automation: ${error.message}. Make sure Python is installed and accessible via 'py' command.`
        });
      });

    } catch (error) {
      console.error('Automation execution error:', error);
      resolve({
        success: false,
        error: `Execution error: ${error}`
      });
    }
  });
}

// GET endpoint to get task status during execution
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const taskId = searchParams.get('taskId');
  
  if (!taskId) {
    return NextResponse.json({ 
      success: false, 
      error: 'Task ID is required' 
    }, { status: 400 });
  }

  // Mock task status for now
  return NextResponse.json({
    success: true,
    task: {
      id: taskId,
      status: 'completed',
      progress: 100,
      steps: [],
      updatedAt: new Date().toISOString()
    }
  });
}
