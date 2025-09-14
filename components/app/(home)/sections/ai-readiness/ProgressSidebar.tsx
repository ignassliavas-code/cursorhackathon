'use client'

import React, { useState, useEffect } from 'react';
import { CheckCircle, Clock, AlertCircle, Loader2, Eye, Settings, Code, Upload } from 'lucide-react';

interface ProgressStep {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'waiting_for_user';
  timestamp?: string;
  details?: string;
  icon?: React.ReactNode;
}

interface ProgressSidebarProps {
  isVisible: boolean;
  taskId?: string;
  onClose: () => void;
}

const ProgressSidebar: React.FC<ProgressSidebarProps> = ({ isVisible, taskId, onClose }) => {
  const [steps, setSteps] = useState<ProgressStep[]>([]);
  const [currentStep, setCurrentStep] = useState<string>('');
  const [elapsedTime, setElapsedTime] = useState(0);
  const [startTime, setStartTime] = useState<Date | null>(null);

  // Initialize default steps
  useEffect(() => {
    if (isVisible && taskId) {
      setStartTime(new Date());
      setSteps([
        {
          id: 'navigation',
          title: 'Navigate to CMS Admin',
          description: 'Opening browser and navigating to admin panel',
          status: 'in_progress',
          icon: <Settings className="w-4 h-4" />
        },
        {
          id: 'login_wait',
          title: 'Wait for Manual Login',
          description: 'Waiting for user to log in manually',
          status: 'pending',
          icon: <Eye className="w-4 h-4" />
        },
        {
          id: 'analyze_interface',
          title: 'Analyze Interface',
          description: 'Understanding the CMS structure and options',
          status: 'pending',
          icon: <Code className="w-4 h-4" />
        },
        {
          id: 'implement_changes',
          title: 'Implement Changes',
          description: 'Making the requested modifications',
          status: 'pending',
          icon: <Upload className="w-4 h-4" />
        },
        {
          id: 'verify_completion',
          title: 'Verify & Complete',
          description: 'Confirming changes were applied successfully',
          status: 'pending',
          icon: <CheckCircle className="w-4 h-4" />
        }
      ]);
    }
  }, [isVisible, taskId]);

  // Timer for elapsed time
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (startTime && isVisible) {
      interval = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - startTime.getTime()) / 1000));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [startTime, isVisible]);

  // Poll for progress updates
  useEffect(() => {
    let pollInterval: NodeJS.Timeout;
    
    if (isVisible && taskId) {
      pollInterval = setInterval(async () => {
        try {
          const response = await fetch(`/api/browser-automation/status/${taskId}`);
          if (response.ok) {
            const data = await response.json();
            updateProgressFromData(data);
          }
        } catch (error) {
          console.error('Failed to fetch progress:', error);
        }
      }, 2000); // Poll every 2 seconds
    }
    
    return () => clearInterval(pollInterval);
  }, [isVisible, taskId]);

  const updateProgressFromData = (data: any) => {
    if (data.currentStep) {
      setCurrentStep(data.currentStep);
    }
    
    if (data.steps) {
      setSteps(prevSteps => 
        prevSteps.map(step => {
          const updateData = data.steps.find((s: any) => s.id === step.id);
          if (updateData) {
            return { ...step, ...updateData, timestamp: new Date().toISOString() };
          }
          return step;
        })
      );
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getStatusIcon = (status: ProgressStep['status']) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'in_progress':
        return <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />;
      case 'failed':
        return <AlertCircle className="w-5 h-5 text-red-500" />;
      case 'waiting_for_user':
        return <Eye className="w-5 h-5 text-yellow-500" />;
      default:
        return <Clock className="w-5 h-5 text-gray-400" />;
    }
  };

  const getStatusColor = (status: ProgressStep['status']) => {
    switch (status) {
      case 'completed':
        return 'border-green-200 bg-green-50';
      case 'in_progress':
        return 'border-blue-200 bg-blue-50';
      case 'failed':
        return 'border-red-200 bg-red-50';
      case 'waiting_for_user':
        return 'border-yellow-200 bg-yellow-50';
      default:
        return 'border-gray-200 bg-gray-50';
    }
  };

  if (!isVisible) return null;

  return (
    <div className="fixed right-0 top-0 h-full w-96 bg-white shadow-2xl border-l border-gray-200 z-50 flex flex-col">
      {/* Header */}
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900">Automation Progress</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            ✕
          </button>
        </div>
        <div className="mt-2 flex items-center justify-between text-sm text-gray-600">
          <span>Task ID: {taskId?.slice(-8)}</span>
          <span>Time: {formatTime(elapsedTime)}</span>
        </div>
      </div>

      {/* Progress Steps */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="space-y-4">
          {steps.map((step, index) => (
            <div
              key={step.id}
              className={`p-4 rounded-lg border-2 transition-all duration-300 ${getStatusColor(step.status)}`}
            >
              <div className="flex items-start space-x-3">
                <div className="flex-shrink-0 mt-1">
                  {getStatusIcon(step.status)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-medium text-gray-900">{step.title}</h3>
                    <span className="text-xs text-gray-500">
                      {step.timestamp && new Date(step.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-gray-600">{step.description}</p>
                  {step.details && (
                    <div className="mt-2 p-2 bg-white rounded text-xs text-gray-700 font-mono">
                      {step.details}
                    </div>
                  )}
                  {step.status === 'waiting_for_user' && (
                    <div className="mt-2 p-2 bg-yellow-100 rounded text-xs text-yellow-800">
                      <strong>Action Required:</strong> Please complete the manual step in the browser window
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Current Status */}
      <div className="p-6 border-t border-gray-200 bg-gray-50">
        <div className="text-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="font-medium text-gray-700">Current Status:</span>
            <span className="text-xs text-gray-500">Live Updates</span>
          </div>
          <div className="p-3 bg-white rounded border text-sm text-gray-900">
            {currentStep || 'Initializing automation...'}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProgressSidebar;
