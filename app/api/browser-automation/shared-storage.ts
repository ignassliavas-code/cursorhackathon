// Shared task storage for browser automation
// This ensures both routes use the same Map instance
// Using global to ensure singleton across module reloads

declare global {
  var __taskStorage: Map<string, any> | undefined;
}

export const taskStorage = globalThis.__taskStorage || (globalThis.__taskStorage = new Map<string, any>());

export interface AutomationTask {
  id: string;
  recommendation: string;
  url: string;
  analysisData: any;
  status: string;
  steps: any[];
  progress: number;
  createdAt: string;
  updatedAt: string;
}
