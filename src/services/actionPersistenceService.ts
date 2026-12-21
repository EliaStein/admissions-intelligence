
// How long a saved action stays valid. It exists to carry "submit this essay"
// across a sign-in or a purchase, which takes minutes. Without a limit, a flag
// left behind by an abandoned sign-in submitted the stored essay on whatever
// visit came next, days later, with no click.
export const ACTION_MAX_AGE_MS = 30 * 60 * 1000;

export class ActionPersistenceService {
  private static readonly ACTION_STORAGE_KEY = 'action';
  private static readonly ACTION_SAVED_AT_STORAGE_KEY = 'actionSavedAt';
  private static readonly PENDING_REQUIREMENT_STORAGE_KEY = 'pendingRequirement';

  static setItem(key: string, value: string): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem(key, value);
    }
  }

  static getItem(key: string): string | null {
    if (typeof window !== 'undefined') {
      return localStorage.getItem(key);
    }
    return null;
  }

  static removeItem(key: string): void {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(key);
    }
  }

  static saveAction(action: string): void {
    this.setItem(this.ACTION_STORAGE_KEY, action);
    this.setItem(this.ACTION_SAVED_AT_STORAGE_KEY, String(Date.now()));
  }

  static savePendingRequirement(requirement: 'credit' | 'login'): void {
    this.setItem(this.PENDING_REQUIREMENT_STORAGE_KEY, requirement);
  }

  /** The saved action, or null once it is older than ACTION_MAX_AGE_MS. A flag
   * with no timestamp (saved before timestamps existed) counts as expired. */
  static getAction(): string | null {
    const action = this.getItem(this.ACTION_STORAGE_KEY);
    if (!action) return null;

    const savedAt = Number(this.getItem(this.ACTION_SAVED_AT_STORAGE_KEY));
    const age = Date.now() - savedAt;
    if (!Number.isFinite(savedAt) || savedAt <= 0 || age < 0 || age > ACTION_MAX_AGE_MS) {
      this.clearAction();
      return null;
    }
    return action;
  }

  static getPendingRequirement(): string | null {
    return this.getItem(this.PENDING_REQUIREMENT_STORAGE_KEY);
  }

  static clearAction(): void {
    this.removeItem(this.ACTION_STORAGE_KEY);
    this.removeItem(this.ACTION_SAVED_AT_STORAGE_KEY);
  }

  static clearPendingRequirement(): void {
    this.removeItem(this.PENDING_REQUIREMENT_STORAGE_KEY);
  }

  static shouldRedirectForAction(): { shouldRedirect: boolean; action: string | null } {
    const action = this.getAction();
    return {
      shouldRedirect: action === 'request_feedback',
      action
    };
  }
}
