import { NotificationRule, EmailNotificationLog, NotificationEventCode } from '../types';
import { emailNotificationDirect } from './emailNotificationDirect';
import { authHeaders, getApiUrl, apiService, shouldPreferDirectSupabase, isDirectSupabaseActive, getApiBaseUrl, fetchWithTimeout } from './apiService';

/**
 * Client Service for Email Notification Management
 * Communicates with backend endpoints (/api/smtp/*); rules and delivery logs
 * are persisted in the email_notification_rules / email_notification_logs tables.
 */

function getAuthHeaders(): Record<string, string> {
  // Same session token as every other API call. This previously looked under
  // four localStorage keys, none of which the app writes, so notification
  // requests went out unauthenticated.
  return { 'Content-Type': 'application/json', ...authHeaders() };
}

/** True when this site runs without the SDTracker server (static hosting): settings then go straight to the database. */
const withoutServer = () => (shouldPreferDirectSupabase() || isDirectSupabaseActive()) && !getApiBaseUrl();

export const emailNotificationService = {
  /** Whether emails can actually be sent from this site (they are sent by the SDTracker server). */
  canSend(): boolean { return !withoutServer(); },

  /**
   * Fetch all configured notification rules
   */
  async getRules(): Promise<NotificationRule[] | null> {
    if (withoutServer()) return emailNotificationDirect.getRules();
    try {
      const res = await fetch(getApiUrl('/api/smtp/rules'), {
        headers: getAuthHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.rules)) {
          return data.rules;
        }
      }
    } catch (err) {
      console.warn('Failed to fetch notification rules from server:', err);
    }
    const fromDb = await emailNotificationDirect.getRules();
    if (fromDb) return fromDb;
    // null = could not load. The caller keeps what is on screen: showing factory defaults here made saved ON/OFF
    // settings look as if they had reverted whenever a refresh failed or timed out.
    return null;
  },

  /** Modules discovered from the app's entity registry, with the fields an update rule can react to. */
  async getModules(): Promise<Array<{ table: string; label: string; fields: string[] }>> {
    if (withoutServer()) return [];
    try {
      const res = await fetch(getApiUrl('/api/smtp/modules'), { headers: getAuthHeaders() });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.modules)) return data.modules;
    } catch {}
    return [];
  },

  /** Master switch for every notification email. */
  async getMaster(): Promise<boolean | null> {
    if (withoutServer()) return emailNotificationDirect.getMaster();
    try {
      const res = await fetch(getApiUrl('/api/smtp/master'), { headers: getAuthHeaders() });
      const data = await res.json().catch(() => ({}));
      if (res.ok && typeof data.enabled === 'boolean') return data.enabled;
    } catch {}
    return null;
  },

  async setMaster(enabled: boolean): Promise<{ success: boolean; enabled?: boolean; error?: string }> {
    if (withoutServer()) { const r = await emailNotificationDirect.setMaster(enabled); return r.success ? { success: true, enabled } : r; }
    try {
      const res = await fetch(getApiUrl('/api/smtp/master'), { method: 'PUT', headers: getAuthHeaders(), body: JSON.stringify({ enabled }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.success === false) return { success: false, error: data?.error || `HTTP ${res.status}` };
      return data;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  /** Renders the subject and email for sample data; nothing is sent. */
  async preview(input: { subjectTemplate?: string; bodyTemplate?: string; module?: string; title?: string; includeLink?: boolean }): Promise<{ success: boolean; subject?: string; html?: string; error?: string }> {
    if (withoutServer()) return { success: false, error: 'Preview needs the SDTracker server, which this site is not connected to.' };
    try {
      const res = await fetch(getApiUrl('/api/smtp/preview'), { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(input) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.success === false) return { success: false, error: data?.error || `HTTP ${res.status}` };
      return data;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  /**
   * Update a specific notification rule
   */
  async updateRule(id: string, updates: Partial<NotificationRule>): Promise<{ success: boolean; rule?: NotificationRule; error?: string }> {
    if (withoutServer()) return emailNotificationDirect.updateRule(id, updates);
    try {
      const res = await fetch(getApiUrl(`/api/smtp/rules/${encodeURIComponent(id)}`), {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(updates)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.success === false) {
        return { success: false, error: data?.error || `HTTP ${res.status}` };
      }
      return data;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  /**
   * Reset all notification rules to factory defaults
   */
  async resetRules(): Promise<{ success: boolean; rules?: NotificationRule[]; message?: string }> {
    if (withoutServer()) return { success: false, message: 'Reset to defaults needs the SDTracker server, which this site is not connected to.' };
    try {
      const res = await fetch(getApiUrl('/api/smtp/rules/reset'), {
        method: 'POST',
        headers: getAuthHeaders()
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.success === false) {
        return { success: false, message: data?.error || data?.message || `HTTP ${res.status}` };
      }
      return data;
    } catch (err: any) {
      return { success: false, message: err.message };
    }
  },

  /**
   * Trigger an automated event notification across any module
   */
  async triggerNotification(
    eventCode: NotificationEventCode | string,
    payload: Record<string, any>,
    options?: {
      site?: string;
      severity?: 'Low' | 'Medium' | 'High' | 'Critical';
      entityId?: string;
      targetRecipients?: string[];
    }
  ): Promise<{
    success: boolean;
    delivered?: boolean;
    simulated?: boolean;
    skipped?: boolean;
    reason?: string;
    recipients?: string[];
    subject?: string;
    logId?: string;
    error?: string;
  }> {
    try {
      const res = await fetch(getApiUrl('/api/smtp/trigger'), {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          eventCode,
          payload,
          site: options?.site,
          severity: options?.severity || 'Medium',
          entityId: options?.entityId,
          targetRecipients: options?.targetRecipients
        })
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  /**
   * Fetch recent delivery logs
   */
  async getLogs(): Promise<EmailNotificationLog[]> {
    if (withoutServer()) return emailNotificationDirect.getLogs();
    try {
      const res = await fetch(getApiUrl('/api/smtp/logs'), {
        headers: getAuthHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.logs)) {
          return data.logs;
        }
      }
    } catch (err) {
      console.warn('Failed to fetch delivery logs from server:', err);
    }
    return [];
  },

  /**
   * Test dispatch a specific rule with sample data
   */
  async testRule(ruleId: string, targetEmail: string): Promise<{ success: boolean; simulated?: boolean; message?: string; error?: string }> {
    if (withoutServer()) return { success: false, error: 'Test emails are sent by the SDTracker server, which this site is not connected to.' };
    try {
      const res = await fetch(getApiUrl('/api/smtp/test-rule'), {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ ruleId, targetEmail })
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  /**
   * Check SMTP configuration status
   */
  /** The mail server's real status, or null when the SDTracker server cannot be reached (nothing is invented). */
  async getStatus(): Promise<{ configured: boolean; host: string | null; port: string | number; from: string | null; user: string | null } | null> {
    if ((shouldPreferDirectSupabase() || isDirectSupabaseActive()) && !getApiBaseUrl()) {
      return null;
    }
    try {
      let res = await fetchWithTimeout(getApiUrl('/api/smtp/account'), { headers: getAuthHeaders() }, 3000);
      // Non-administrators only learn whether mail is configured.
      if (res.status === 401 || res.status === 403) res = await fetchWithTimeout(getApiUrl('/api/smtp/status'), {}, 3000);
      if (res.ok) {
        return await res.json();
      }
    } catch {}
    return null;
  },

  /**
   * Verify SMTP connection with a test email
   */
  async testConnection(testRecipient: string): Promise<{ success: boolean; message: string }> {
    return await apiService.testSmtp(testRecipient);
  }
};
