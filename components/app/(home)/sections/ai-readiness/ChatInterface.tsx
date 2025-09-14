"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Send, 
  Bot, 
  User, 
  Loader2, 
  Play, 
  Pause, 
  CheckCircle2, 
  XCircle, 
  AlertCircle,
  Copy,
  MessageSquare,
  BarChart3
} from "lucide-react";
import ProgressSidebar from './ProgressSidebar';

interface ChatMessage {
  id: string;
  type: 'user' | 'bot' | 'system';
  content: string;
  timestamp: Date;
  automationTask?: AutomationTask;
}

interface AutomationTask {
  id: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'paused';
  steps: AutomationStep[];
  progress: number;
  currentStep?: number;
}

interface AutomationStep {
  id: string;
  description: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  screenshot?: string;
  error?: string;
}

interface ChatInterfaceProps {
  analysisData?: any;
  url?: string;
}

export default function ChatInterface({ analysisData, url }: ChatInterfaceProps) {
  // Extract CMS detection from analysis data
  const cmsDetection = analysisData?.cmsDetection;
  
  const getInitialMessage = () => {
    if (cmsDetection && cmsDetection.cms !== 'Unknown') {
      return `Hi! I detected that your website is built on **${cmsDetection.cms}** (${cmsDetection.confidence}% confidence). 

I can help you implement recommendations by navigating to your CMS admin interface and making the changes directly. When you give me a task, I'll:

1. Navigate to your ${cmsDetection.cms} admin panel
2. Wait for you to log in manually 
3. Proceed with implementing the changes once you're logged in

Just copy and paste any recommendation from your analysis!`;
    }
    
    return 'Hi! I can help you automate the implementation of your website recommendations. Just copy and paste any recommendation from your analysis, and I\'ll execute it automatically using browser automation.';
  };

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      type: 'bot',
      content: getInitialMessage(),
      timestamp: new Date()
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentTask, setCurrentTask] = useState<AutomationTask | null>(null);
  const [showProgressSidebar, setShowProgressSidebar] = useState(false);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [awaitingGeoBlogInfo, setAwaitingGeoBlogInfo] = useState(false);
  const [pendingGeoTaskId, setPendingGeoTaskId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const addMessage = (type: ChatMessage['type'], content: string, automationTask?: AutomationTask) => {
    const newMessage: ChatMessage = {
      id: Date.now().toString(),
      type,
      content,
      timestamp: new Date(),
      automationTask
    };
    setMessages(prev => [...prev, newMessage]);
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isProcessing) return;

    const userMessage = inputValue.trim();
    setInputValue('');
    addMessage('user', userMessage);
    setIsProcessing(true);

    try {
      // Check if we're awaiting GEO blog business info
      if (awaitingGeoBlogInfo && pendingGeoTaskId) {
        // Parse business description and products/services
        const lines = userMessage.split('\n').filter(line => line.trim());
        const businessDescription = lines[0] || userMessage.split('.')[0] || userMessage;
        const productsServices = lines[1] || lines.join(', ') || 'professional services';
        
        addMessage('bot', `✅ **Information Received!**

**Business:** ${businessDescription}
**Products/Services:** ${productsServices}

🚀 Now launching GEO blog automation...`);
        
        // Reset state
        setAwaitingGeoBlogInfo(false);
        
        // Launch GEO blog automation with business info
        const response = await fetch('/api/browser-automation/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            taskId: pendingGeoTaskId,
            recommendation: 'Create GEO-optimized blog posts',
            url,
            analysisData,
            mode: 'geo_blog_automation',
            business_description: businessDescription,
            products_services: productsServices
          })
        });
        
        const data = await response.json();
        
        if (data.success) {
          addMessage('system', `✅ GEO Blog Automation Completed!

📝 **Created ${data.posts_created} blog posts:**
${data.blog_posts?.map((post: any, idx: number) => `${idx + 1}. ${post.title}`).join('\n') || 'Blog posts created successfully'}

🎯 **These posts are optimized for AI engines like:**
- ChatGPT
- Claude  
- Perplexity
- Google Bard

Your website now has authoritative content that AI systems can cite and reference!`);
        } else {
          addMessage('bot', `❌ GEO blog automation failed: ${data.error}`);
        }
        
        setPendingGeoTaskId(null);
        setIsProcessing(false);
        return;
      }
      // First, process the user's command through OpenAI
      addMessage('bot', '🤖 Processing your request...');
      
      const processResponse = await fetch('/api/process-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userInput: userMessage,
          url: url,
          cmsDetection: cmsDetection,
          analysisData: analysisData
        })
      });

      const processedData = await processResponse.json();
      
      if (!processedData.success) {
        addMessage('bot', `❌ Error processing your request: ${processedData.error}`);
        setIsProcessing(false);
        return;
      }

      // Show the processed command to user
      const processedMessage = `✅ **Understood!** I'll help you: ${processedData.processedCommand}

📋 **Planned Steps:**
${processedData.steps.map((step: string, index: number) => `${index + 1}. ${step}`).join('\n')}

${processedData.cmsSpecificInstructions ? `\n🎯 **${cmsDetection?.cms} Instructions:**\n${processedData.cmsSpecificInstructions}` : ''}

Starting automation...`;

      addMessage('bot', processedMessage);

      // Now send the processed command to automation API
      const response = await fetch('/api/browser-automation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recommendation: processedData.processedCommand,
          url: url,
          analysisData: analysisData,
          processedData: processedData // Include the full processed data
        })
      });

      const data = await response.json();

      if (data.success) {
        // Create automation task
        const task: AutomationTask = {
          id: data.taskId,
          status: 'pending',
          steps: data.steps || [],
          progress: 0,
          currentStep: 0
        };

        setCurrentTask(task);
        setActiveTaskId(data.taskId);
        
        // Directly execute automation without mode selection
        let automationMessage = `I'll help you implement: "${userMessage}". Launching browser automation interface...`;
        
        if (cmsDetection && cmsDetection.cms !== 'Unknown' && cmsDetection.adminUrl) {
          automationMessage += `

🚀 **${cmsDetection.cms} Automation:**
- Navigate to admin panel
- Wait for your manual login
- Implement requested changes
- Verify completion`;
        }
        
        addMessage('bot', automationMessage);
        
        // Always call executeAutomation - it will handle GEO blog detection internally
        executeAutomation(data.taskId, userMessage);
      } else {
        let errorMessage = `Sorry, I couldn't process that recommendation. ${data.error || 'Please try rephrasing it.'}`;
        
        // Add helpful suggestions based on error type
        if (data.error?.includes('URL')) {
          errorMessage += '\n\n💡 Please make sure you\'ve analyzed a website first by entering a URL above.';
        } else if (data.error?.includes('required')) {
          errorMessage += '\n\n💡 Please provide a clear recommendation for what you\'d like me to implement.';
        }
        
        addMessage('bot', errorMessage);
      }
    } catch (error) {
      console.error('Chat error:', error);
      addMessage('bot', 'Sorry, there was an error processing your request. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const executeAutomation = async (taskId: string, recommendation: string) => {
    try {
      // Check if this is a GEO blog automation request (check multiple variations)
      const recLower = recommendation.toLowerCase();
      
      // More aggressive detection - check for any blog-related keywords
      const blogKeywords = ['blog', 'post', 'article', 'content'];
      const actionKeywords = ['automat', 'creat', 'writ', 'generat', 'publish', 'add', 'make'];
      
      const hasBlogKeyword = blogKeywords.some(keyword => recLower.includes(keyword));
      const hasActionKeyword = actionKeywords.some(keyword => recLower.includes(keyword));
      
      const isGeoBlogRequest = hasBlogKeyword && hasActionKeyword;
      
      console.log('🔍 GEO Blog Detection:', {
        recommendation,
        isGeoBlogRequest,
        recLower,
        hasBlogKeyword,
        hasActionKeyword,
        blogKeywords: blogKeywords.filter(k => recLower.includes(k)),
        actionKeywords: actionKeywords.filter(k => recLower.includes(k))
      });
      
      if (isGeoBlogRequest) {
        // Handle GEO blog automation
        addMessage('system', '📝 Launching GEO blog automation...');
        
        // First, ask for business details
        addMessage('bot', `🤖 **GEO Blog Automation Setup**

To create GEO-optimized blog posts that AI engines can cite, I need some information:

**Please provide:**
1. **Brief description of your business** (what you do)
2. **Your top products/services** (comma-separated)

*Example: "We provide digital marketing consulting services" and "SEO optimization, content marketing, social media management"*

Once you provide this information, I'll:
- Log into your CMS
- Create/find your blog section  
- Write 5 GEO-optimized blog posts
- Publish them for maximum AI engine visibility

**Type your business description and products/services below:**`);
        
        // Set state to await business info
        setAwaitingGeoBlogInfo(true);
        setPendingGeoTaskId(taskId);
        return; // Wait for user input
      }
      
      addMessage('system', '🚀 Launching browser automation with integrated chat interface...');
      
      const response = await fetch('/api/browser-automation/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          taskId,
          recommendation,
          url,
          analysisData,
          mode: 'chat_interface' // New mode for browser with chat
        })
      });

      const data = await response.json();

      if (data.success) {
        addMessage('system', `✅ Browser automation launched! 
        
🌐 **Browser Window Opened**: A new browser window with integrated AI chat assistant has been launched.

💬 **How to use**:
- Follow the step-by-step instructions in the chat sidebar
- Click "AI Assist" for automated actions  
- Click "Write with AI" for content generation
- Manual login when prompted

The browser will guide you through creating the llms.txt file.`);
        setCurrentTask(prev => prev ? { ...prev, status: 'completed', progress: 100 } : null);
        
        // Add details if available
        if (data.steps && data.steps.length > 0) {
          const stepsSummary = data.steps.map((step: any, index: number) => 
            `${index + 1}. ${step.description}`
          ).join('\n');
          addMessage('system', `📋 Steps completed:\n${stepsSummary}`);
        }
      } else {
        let errorMessage = `❌ Automation failed: ${data.error || 'Unknown error occurred'}`;
        
        // Provide helpful error context
        if (data.error?.includes('API key')) {
          errorMessage += '\n\n💡 This might be due to missing or invalid OpenAI API key. Please check your environment variables.';
        } else if (data.error?.includes('browser-use')) {
          errorMessage += '\n\n💡 There might be an issue with the browser automation package. Please check the logs.';
        } else if (data.error?.includes('access')) {
          errorMessage += '\n\n💡 The target website might require authentication or have access restrictions.';
        }
        
        addMessage('system', errorMessage);
        setCurrentTask(prev => prev ? { ...prev, status: 'failed' } : null);
      }
    } catch (error) {
      console.error('Automation execution error:', error);
      addMessage('system', '❌ Automation failed due to a technical error.');
      setCurrentTask(prev => prev ? { ...prev, status: 'failed' } : null);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const getStatusIcon = (status: AutomationTask['status']) => {
    switch (status) {
      case 'running':
        return <Loader2 className="w-16 h-16 text-heat-100 animate-spin" />;
      case 'completed':
        return <CheckCircle2 className="w-16 h-16 text-green-500" />;
      case 'failed':
        return <XCircle className="w-16 h-16 text-heat-200" />;
      case 'paused':
        return <Pause className="w-16 h-16 text-heat-100" />;
      default:
        return <AlertCircle className="w-16 h-16 text-black-alpha-32" />;
    }
  };

  return (
    <div className="flex flex-col h-[600px] bg-accent-white rounded-12 border border-black-alpha-8 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-16 border-b border-black-alpha-8 bg-black-alpha-2">
        <div className="flex items-center gap-8">
          <MessageSquare className="w-20 h-20 text-heat-100" />
          <div>
            <h3 className="text-label-large font-medium text-accent-black">Automation Assistant</h3>
            <p className="text-body-small text-black-alpha-64">Copy recommendations to automate</p>
          </div>
        </div>
        {activeTaskId && (
          <button
            onClick={() => setShowProgressSidebar(!showProgressSidebar)}
            className={`p-8 rounded-6 transition-colors ${
              showProgressSidebar 
                ? 'bg-heat-100 text-white' 
                : 'bg-black-alpha-8 text-black-alpha-64 hover:bg-black-alpha-16'
            }`}
            title="View Live Automation Progress"
          >
            <BarChart3 className="w-16 h-16" />
          </button>
        )}
      </div>

      {/* CMS Detection Info */}
      {cmsDetection && cmsDetection.cms !== 'Unknown' && (
        <div className="p-12 bg-heat-8 border-b border-black-alpha-8">
          <div className="flex items-center gap-8 mb-8">
            <div className="w-8 h-8 bg-heat-100 rounded-full flex items-center justify-center">
              <span className="text-white text-xs">✓</span>
            </div>
            <div className="text-label-small font-medium">
              CMS Detected: {cmsDetection.cms}
            </div>
            <div className="text-body-x-small text-black-alpha-48">
              {cmsDetection.confidence}% confidence
            </div>
          </div>
          {cmsDetection.adminUrl && (
            <div className="text-body-x-small text-black-alpha-64">
              Admin URL: <span className="font-mono text-black-alpha-80">{cmsDetection.adminUrl}</span>
            </div>
          )}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-16 space-y-16">
        <AnimatePresence>
          {messages.map((message) => (
            <motion.div
              key={message.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className={`flex gap-12 ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {message.type !== 'user' && (
                <div className="flex-shrink-0">
                  {message.type === 'bot' ? (
                    <div className="w-32 h-32 rounded-full bg-heat-100 flex items-center justify-center">
                      <Bot className="w-18 h-18 text-white" />
                    </div>
                  ) : (
                    <div className="w-32 h-32 rounded-full bg-black-alpha-8 flex items-center justify-center">
                      <AlertCircle className="w-18 h-18 text-black-alpha-48" />
                    </div>
                  )}
                </div>
              )}

              <div className={`max-w-[80%] ${message.type === 'user' ? 'order-first' : ''}`}>
                <div
                  className={`p-12 rounded-12 ${
                    message.type === 'user'
                      ? 'bg-heat-100 text-white ml-auto'
                      : message.type === 'system'
                      ? 'bg-black-alpha-4 text-accent-black'
                      : 'bg-black-alpha-8 text-accent-black'
                  }`}
                >
                  <p className="text-body-small whitespace-pre-wrap">{message.content}</p>
                  
                  {/* Automation Task Progress */}
                  {message.automationTask && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="mt-12 pt-12 border-t border-black-alpha-8"
                    >
                      <div className="flex items-center gap-8 mb-8">
                        {getStatusIcon(message.automationTask.status)}
                        <div className="flex-1">
                          <div className="text-label-small font-medium">
                            Task Status: {message.automationTask.status}
                          </div>
                          <div className="text-body-x-small text-black-alpha-48">
                            Progress: {message.automationTask.progress}%
                          </div>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="w-full bg-black-alpha-8 rounded-full h-4 mb-8">
                        <motion.div
                          className="bg-heat-100 h-4 rounded-full"
                          initial={{ width: 0 }}
                          animate={{ width: `${message.automationTask.progress}%` }}
                          transition={{ duration: 0.5 }}
                        />
                      </div>


                      {/* Steps */}
                      {message.automationTask && !message.showModeSelection && message.automationTask.steps.length > 0 && (
                        <div className="space-y-4">
                          {message.automationTask.steps.slice(0, 3).map((step, index) => (
                            <div key={step.id} className="flex items-center gap-6 text-body-x-small">
                              <div
                                className={`w-6 h-6 rounded-full ${
                                  step.status === 'completed'
                                    ? 'bg-green-500'
                                    : step.status === 'running'
                                    ? 'bg-heat-100'
                                    : step.status === 'failed'
                                    ? 'bg-heat-200'
                                    : 'bg-black-alpha-16'
                                }`}
                              />
                              <span className="text-black-alpha-64">{step.description}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}
                </div>

                <div className="flex items-center gap-8 mt-4">
                  <span className="text-body-x-small text-black-alpha-32">
                    {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  {message.type !== 'user' && (
                    <button
                      onClick={() => copyToClipboard(message.content)}
                      className="text-black-alpha-32 hover:text-black-alpha-64 transition-colors"
                    >
                      <Copy className="w-12 h-12" />
                    </button>
                  )}
                </div>
              </div>

              {message.type === 'user' && (
                <div className="flex-shrink-0">
                  <div className="w-32 h-32 rounded-full bg-accent-black flex items-center justify-center">
                    <User className="w-18 h-18 text-white" />
                  </div>
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-16 border-t border-black-alpha-8">
        <div className="flex gap-8">
          <input
            ref={inputRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Paste a recommendation to automate..."
            className="flex-1 px-12 py-8 border border-black-alpha-8 rounded-8 text-body-small focus:outline-none focus:border-heat-100 transition-colors"
            disabled={isProcessing}
          />
          <button
            onClick={handleSendMessage}
            disabled={!inputValue.trim() || isProcessing}
            className="px-16 py-8 bg-heat-100 hover:bg-heat-120 disabled:bg-black-alpha-8 disabled:text-black-alpha-32 text-white rounded-8 transition-colors flex items-center gap-6"
          >
            {isProcessing ? (
              <Loader2 className="w-16 h-16 animate-spin" />
            ) : (
              <Send className="w-16 h-16" />
            )}
          </button>
        </div>
        
        {/* Quick Actions */}
        <div className="flex gap-8 mt-8">
          <button
            onClick={() => setInputValue("Add meta description tag with 150 characters")}
            className="px-8 py-4 bg-black-alpha-4 hover:bg-black-alpha-8 text-body-x-small text-black-alpha-64 rounded-6 transition-colors"
          >
            Sample: Meta Description
          </button>
          <button
            onClick={() => setInputValue("Fix heading hierarchy by changing H3 to H2")}
            className="px-8 py-4 bg-black-alpha-4 hover:bg-black-alpha-8 text-body-x-small text-black-alpha-64 rounded-6 transition-colors"
          >
            Sample: Fix Headings
          </button>
        </div>
      </div>

      {/* Progress Sidebar */}
      <ProgressSidebar
        isVisible={showProgressSidebar}
        taskId={activeTaskId}
        onClose={() => setShowProgressSidebar(false)}
      />

    </div>
  );
}
