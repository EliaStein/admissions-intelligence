import { EssayPrompt } from '../types/prompt';

export interface EssayWizardProgress {
  essayType: 'personal' | 'supplemental' | null;
  currentStep: 'type' | 'school' | 'prompt' | 'essay' | 'info' | 'confirm';
  selectedSchool: string;
  selectedPrompt: EssayPrompt | null;
  essay: string;
  /** When the draft was last saved (ms since epoch). Absent on drafts saved
   * before this field existed; those are kept. */
  savedAt?: number;
}

const STORAGE_KEY = 'essayWizardProgress';

// The draft is saved as the student types, in this browser only. It is dropped
// after a week so an essay does not sit on a shared computer indefinitely
// (signing out also clears it).
export const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export const essayStorageService = {

  saveProgress(progress: Omit<EssayWizardProgress, 'savedAt'>): boolean {
    try {
      const progressWithTimestamp: EssayWizardProgress = {
        ...progress,
        savedAt: Date.now(),
      };

      localStorage.setItem(STORAGE_KEY, JSON.stringify(progressWithTimestamp));
      return true;
    } catch (error) {
      console.error('Error saving essay progress to localStorage:', error);
      return false;
    }
  },

  restoreProgress(): EssayWizardProgress | null {
    try {
      const savedData = localStorage.getItem(STORAGE_KEY);
      if (!savedData) {
        return null;
      }

      const parsedData = JSON.parse(savedData) as EssayWizardProgress | null;
      if (!parsedData || typeof parsedData !== 'object') {
        this.clearProgress();
        return null;
      }
      if (typeof parsedData.savedAt === 'number' && Date.now() - parsedData.savedAt > DRAFT_MAX_AGE_MS) {
        this.clearProgress();
        return null;
      }

      return parsedData;
    } catch (error) {
      console.error('Error restoring essay progress from localStorage:', error);
      this.clearProgress();
      return null;
    }
  },

  clearProgress(): boolean {
    try {
      localStorage.removeItem(STORAGE_KEY);
      return true;
    } catch (error) {
      console.error('Error clearing essay progress from localStorage:', error);
      return false;
    }
  },

  hasProgress(): boolean {
    try {
      const savedData = localStorage.getItem(STORAGE_KEY);
      return savedData !== null;
    } catch (error) {
      console.error('Error checking for saved progress:', error);
      return false;
    }
  },

  updateProgress(updates: Partial<Omit<EssayWizardProgress, 'savedAt'>>): boolean {
    try {
      const currentProgress = this.restoreProgress();
      if (!currentProgress) {
        console.warn('No existing progress to update');
        return false;
      }

      const updatedProgress = {
        ...currentProgress,
        ...updates
      };

      return this.saveProgress(updatedProgress);
    } catch (error) {
      console.error('Error updating progress:', error);
      return false;
    }
  },

  getProgressSummary(): { hasProgress: boolean; lastSaved?: string; essayType?: string; stepCount?: number } {
    try {
      const progress = this.restoreProgress();
      if (!progress) {
        return { hasProgress: false };
      }

      const stepOrder = ['type', 'school', 'prompt', 'essay', 'info', 'confirm'];
      const currentStepIndex = stepOrder.indexOf(progress.currentStep);

      return {
        hasProgress: true,
        essayType: progress.essayType || undefined,
        stepCount: currentStepIndex >= 0 ? currentStepIndex + 1 : 0
      };
    } catch (error) {
      console.error('Error getting progress summary:', error);
      return { hasProgress: false };
    }
  }
};
