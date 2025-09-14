'use client'

import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, 
  Pause, 
  User, 
  Bot, 
  Edit3, 
  CheckCircle, 
  ArrowRight, 
  UserCheck,
  Cpu,
  MessageSquare,
  X
} from 'lucide-react';

interface AutomationStep {
  id: string;
  type: 'navigation' | 'text_input' | 'click' | 'wait_for_user';
  description: string;
  status: 'pending' | 'in_progress' | 'completed' | 'paused_for_input';
  aiSuggestion?: string;
  userInput?: string;
  timestamp?: string;
}

interface GuidedAutomationOverlayProps {
  isVisible: boolean;
  taskId?: string;
  onClose: () => void;
  browserWindowRef?: React.RefObject<HTMLIFrameElement>;
}

export default function GuidedAutomationOverlay({ 
  isVisible, 
  taskId, 
  onClose, 
  browserWindowRef 
}: GuidedAutomationOverlayProps) {
  const [steps, setSteps] = useState<AutomationStep[]>([]);
  const [currentStep, setCurrentStep] = useState<AutomationStep | null>(null);
  const [isAIActive, setIsAIActive] = useState(false);
  const [pendingText, setPendingText] = useState('');
  const [editingText, setEditingText] = useState('');
  const [showTextEditor, setShowTextEditor] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{
    id: string;
    type: 'ai' | 'user' | 'system';
    content: string;
    timestamp: Date;
  }>>([]);

  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isVisible) {
      addChatMessage('system', 'Guided automation started. Click "AI Assist" when ready.');
      initializeSteps();
    }
  }, [isVisible]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const initializeSteps = () => {
    const initialSteps: AutomationStep[] = [
      {
        id: 'nav_admin',
        type: 'navigation',
        description: 'Navigate to CMS admin panel',
        status: 'pending'
      },
      {
        id: 'wait_login',
        type: 'wait_for_user',
        description: 'Wait for manual login',
        status: 'pending'
      },
      {
        id: 'find_files_section',
        type: 'navigation',
        description: 'Locate file management section',
        status: 'pending'
      },
      {
        id: 'create_llms_file',
        type: 'text_input',
        description: 'Create and configure llms.txt file',
        status: 'pending',
        aiSuggestion: `# LLMs.txt - AI Usage Permissions
# This file specifies how AI systems may interact with this website

User-Agent: *
Allow: /

# AI Training Data
Allow-AI-Training: yes
Allow-AI-Analysis: yes

# Contact Information
Contact: admin@example.com

# Last Updated
Date: ${new Date().toISOString().split('T')[0]}`
      },
      {
        id: 'verify_implementation',
        type: 'navigation',
        description: 'Verify file is accessible',
        status: 'pending'
      }
    ];
    
    setSteps(initialSteps);
    setCurrentStep(initialSteps[0]);
  };

  const addChatMessage = (type: 'ai' | 'user' | 'system', content: string) => {
    const newMessage = {
      id: Date.now().toString(),
      type,
      content,
      timestamp: new Date()
    };
    setChatMessages(prev => [...prev, newMessage]);
  };

  const handleAIAssist = async () => {
    if (!currentStep) return;
    
    setIsAIActive(true);
    addChatMessage('ai', `Starting: ${currentStep.description}`);
    
    // Simulate AI processing (this overlay is no longer used)
    setCurrentStep({ ...currentStep, status: 'in_progress' });
    
    if (currentStep.type === 'text_input') {
      // For text input, show the AI suggestion for editing
      setPendingText(currentStep.aiSuggestion || '');
      setEditingText(currentStep.aiSuggestion || '');
      setShowTextEditor(true);
      setCurrentStep({ ...currentStep, status: 'paused_for_input' });
      addChatMessage('ai', 'I\'ve prepared the text content. Please review and edit if needed.');
    } else {
      // For navigation steps, simulate completion
      setTimeout(() => {
        setCurrentStep({ ...currentStep, status: 'completed' });
        addChatMessage('ai', `Completed: ${currentStep.description}`);
        setIsAIActive(false);
      }, 2000);
    }
  };

  const handleCompleteText = () => {
    if (currentStep) {
      const updatedStep = { 
        ...currentStep, 
        status: 'completed' as const, 
        userInput: editingText 
      };
      setCurrentStep(updatedStep);
      setShowTextEditor(false);
      addChatMessage('user', `Text approved: "${editingText.substring(0, 50)}..."`);
      addChatMessage('ai', 'Text has been applied. Ready for next step.');
    }
    setIsAIActive(false);
  };

  const handleEditText = () => {
    setShowTextEditor(true);
    addChatMessage('user', 'Editing text content...');
  };

  const handleTakeOver = () => {
    setIsAIActive(false);
    addChatMessage('user', 'Taking manual control of the process.');
  };

  const handleContinueAI = () => {
    const currentIndex = steps.findIndex(s => s.id === currentStep?.id);
    if (currentIndex < steps.length - 1) {
      const nextStep = steps[currentIndex + 1];
      setCurrentStep(nextStep);
      addChatMessage('ai', `Moving to next step: ${nextStep.description}`);
    } else {
      addChatMessage('system', 'All steps completed!');
    }
  };

  const getChatIcon = (type: 'ai' | 'user' | 'system') => {
    switch (type) {
      case 'ai':
        return <Bot className="w-4 h-4 text-blue-500" />;
      case 'user':
        return <User className="w-4 h-4 text-green-500" />;
      default:
        return <MessageSquare className="w-4 h-4 text-gray-500" />;
    }
  };

  if (!isVisible) {
    console.log('🔍 GuidedAutomationOverlay not visible:', { isVisible, taskId });
    return null;
  }
  
  console.log('🚀 GuidedAutomationOverlay rendering:', { isVisible, taskId });

  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-50">
      <div className="flex h-full">
        {/* Browser Area - 80% */}
        <div className="flex-1 bg-gray-100 relative">
          <div className="absolute top-4 left-4 bg-white rounded-lg shadow-lg p-3">
            <div className="flex items-center space-x-2">
              <div className={`w-3 h-3 rounded-full ${isAIActive ? 'bg-blue-500 animate-pulse' : 'bg-gray-300'}`}></div>
              <span className="text-sm font-medium">
                {isAIActive ? 'AI Active' : 'Manual Control'}
              </span>
            </div>
          </div>
          
          <div className="absolute top-4 right-4">
            <button
              onClick={onClose}
              className="bg-white rounded-full p-2 shadow-lg hover:bg-gray-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Browser placeholder */}
          <div className="w-full h-full bg-white flex items-center justify-center">
            <div className="text-center">
              <div className="text-6xl mb-4">🌐</div>
              <p className="text-xl text-gray-600">Browser Window</p>
              <p className="text-sm text-gray-400">Chromium automation area</p>
            </div>
          </div>
        </div>

        {/* Chat Sidebar - 20% */}
        <div className="w-1/5 bg-white border-l border-gray-200 flex flex-col">
          {/* Header */}
          <div className="p-4 border-b border-gray-200 bg-gray-50">
            <h2 className="font-semibold text-gray-900">AI Guidance</h2>
            <p className="text-xs text-gray-600">Step-by-step assistance</p>
          </div>

          {/* Current Step */}
          {currentStep && (
            <div className="p-4 border-b border-gray-200 bg-blue-50">
              <div className="flex items-center space-x-2 mb-2">
                <div className={`w-2 h-2 rounded-full ${
                  currentStep.status === 'completed' ? 'bg-green-500' :
                  currentStep.status === 'in_progress' ? 'bg-blue-500 animate-pulse' :
                  currentStep.status === 'paused_for_input' ? 'bg-yellow-500' :
                  'bg-gray-300'
                }`}></div>
                <span className="text-sm font-medium">Current Step</span>
              </div>
              <p className="text-sm text-gray-700">{currentStep.description}</p>
              
              {/* Action Buttons */}
              <div className="mt-3 space-y-2">
                {currentStep.status === 'pending' && (
                  <button
                    onClick={handleAIAssist}
                    className="w-full bg-blue-500 text-white px-3 py-2 rounded text-sm hover:bg-blue-600 flex items-center justify-center space-x-1"
                  >
                    <Cpu className="w-4 h-4" />
                    <span>AI Assist</span>
                  </button>
                )}
                
                {currentStep.status === 'completed' && (
                  <div className="flex space-x-2">
                    <button
                      onClick={handleTakeOver}
                      className="flex-1 bg-green-500 text-white px-3 py-2 rounded text-sm hover:bg-green-600 flex items-center justify-center space-x-1"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>Take Over</span>
                    </button>
                    <button
                      onClick={handleContinueAI}
                      className="flex-1 bg-blue-500 text-white px-3 py-2 rounded text-sm hover:bg-blue-600 flex items-center justify-center space-x-1"
                    >
                      <ArrowRight className="w-4 h-4" />
                      <span>Continue AI</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Text Editor */}
          {showTextEditor && (
            <div className="p-4 border-b border-gray-200 bg-yellow-50">
              <h3 className="text-sm font-medium mb-2">Review AI Generated Text:</h3>
              <textarea
                value={editingText}
                onChange={(e) => setEditingText(e.target.value)}
                className="w-full h-32 text-xs border border-gray-300 rounded p-2 resize-none"
                placeholder="Edit the AI generated text..."
              />
              <div className="flex space-x-2 mt-2">
                <button
                  onClick={handleCompleteText}
                  className="flex-1 bg-green-500 text-white px-3 py-1 rounded text-sm hover:bg-green-600 flex items-center justify-center space-x-1"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>Complete</span>
                </button>
                <button
                  onClick={() => setEditingText(pendingText)}
                  className="flex-1 bg-gray-500 text-white px-3 py-1 rounded text-sm hover:bg-gray-600 flex items-center justify-center space-x-1"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          )}

          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {chatMessages.map((message) => (
              <div key={message.id} className="flex items-start space-x-2">
                <div className="flex-shrink-0 mt-1">
                  {getChatIcon(message.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-gray-500">
                    {message.timestamp.toLocaleTimeString()}
                  </div>
                  <div className="text-sm text-gray-900 mt-1">
                    {message.content}
                  </div>
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>
        </div>
      </div>
    </div>
  );
}
