import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { BannedAccount, FlaggedAccountSummary, ReportStatus, SafetyReport } from '../shared/types.ts';

interface ModerationFileData {
  reports: SafetyReport[];
  bannedAccounts: BannedAccount[];
}

export class ModerationStore {
  private filePath: string;
  private data: ModerationFileData;
  private supabaseAdmin: SupabaseClient | null = null;

  constructor(customFilePath?: string) {
    this.filePath = customFilePath ?? path.resolve(process.cwd(), 'data', 'moderation.json');
    this.data = this.loadFromDisk();

    const sbUrl = process.env.SUPABASE_URL?.trim() || process.env.VITE_SUPABASE_URL?.trim();
    const sbServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (sbUrl && sbServiceKey) {
      this.supabaseAdmin = createClient(sbUrl, sbServiceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
    }
  }

  isSupabaseSynced(): boolean {
    return this.supabaseAdmin !== null;
  }

  private loadFromDisk(): ModerationFileData {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<ModerationFileData>;
        return {
          reports: Array.isArray(parsed.reports) ? parsed.reports : [],
          bannedAccounts: Array.isArray(parsed.bannedAccounts) ? parsed.bannedAccounts : [],
        };
      }
    } catch (err) {
      console.error('[ModerationStore] Failed loading moderation.json:', err);
    }
    return { reports: [], bannedAccounts: [] };
  }

  private saveToDisk() {
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      const tmp = `${this.filePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
      fs.renameSync(tmp, this.filePath);
    } catch (err) {
      console.error('[ModerationStore] Failed saving moderation.json:', err);
    }
  }

  addReport(report: SafetyReport): SafetyReport {
    this.data.reports.unshift(report);
    if (this.data.reports.length > 2000) this.data.reports.length = 2000;
    this.saveToDisk();

    // Optional mirror to Supabase public.reports when service role key is configured
    if (this.supabaseAdmin) {
      void this.supabaseAdmin
        .from('reports')
        .insert({
          reporter_id: report.reporterId,
          reported_user_id: report.targetUserId,
          room_id: report.roomId ?? null,
          reason: report.reason,
          details: report.details,
          status: report.status,
        })
        .then(({ error }) => {
          if (error) console.warn('[ModerationStore] Supabase reports mirror skipped:', error.message);
        });
    }

    return report;
  }

  getReports(status?: ReportStatus | 'all'): SafetyReport[] {
    if (!status || status === 'all') return [...this.data.reports];
    return this.data.reports.filter((r) => r.status === status);
  }

  updateReport(
    id: string,
    patch: { status?: ReportStatus; adminNote?: string; actionTaken?: SafetyReport['actionTaken'] }
  ): SafetyReport | null {
    const found = this.data.reports.find((r) => r.id === id);
    if (!found) return null;
    if (patch.status) found.status = patch.status;
    if (typeof patch.adminNote === 'string') found.adminNote = patch.adminNote.slice(0, 500);
    if (patch.actionTaken) found.actionTaken = patch.actionTaken;
    found.updatedAt = Date.now();
    this.saveToDisk();
    return { ...found };
  }

  banAccount(entry: BannedAccount): BannedAccount {
    const existingIdx = this.data.bannedAccounts.findIndex((b) => b.userId === entry.userId);
    if (existingIdx >= 0) {
      this.data.bannedAccounts[existingIdx] = entry;
    } else {
      this.data.bannedAccounts.unshift(entry);
    }
    // Automatically mark open reports against this user as resolved + actionTaken=banned
    const now = Date.now();
    for (const r of this.data.reports) {
      if (r.targetUserId === entry.userId && (r.status === 'open' || r.status === 'reviewed')) {
        r.status = 'resolved';
        r.actionTaken = 'banned';
        r.adminNote = r.adminNote || `Akun diblokir global: ${entry.reason}`;
        r.updatedAt = now;
      }
    }
    this.saveToDisk();
    return entry;
  }

  unbanAccount(userId: string): boolean {
    const before = this.data.bannedAccounts.length;
    this.data.bannedAccounts = this.data.bannedAccounts.filter((b) => b.userId !== userId);
    if (this.data.bannedAccounts.length !== before) {
      this.saveToDisk();
      return true;
    }
    return false;
  }

  isBanned(userId: string): BannedAccount | undefined {
    return this.data.bannedAccounts.find((b) => b.userId === userId);
  }

  getBannedAccounts(): BannedAccount[] {
    return [...this.data.bannedAccounts];
  }

  getFlaggedAccounts(): FlaggedAccountSummary[] {
    const map = new Map<string, FlaggedAccountSummary>();
    for (const r of this.data.reports) {
      const existing = map.get(r.targetUserId);
      const banned = Boolean(this.isBanned(r.targetUserId));
      if (!existing) {
        map.set(r.targetUserId, {
          userId: r.targetUserId,
          displayName: r.targetDisplayName || r.targetUserId,
          reportCount: 1,
          openReportCount: r.status === 'open' ? 1 : 0,
          latestReason: r.reason,
          lastReportedAt: r.createdAt,
          isBanned: banned,
        });
      } else {
        existing.reportCount += 1;
        if (r.status === 'open') existing.openReportCount += 1;
        if (r.createdAt > existing.lastReportedAt) {
          existing.lastReportedAt = r.createdAt;
          existing.latestReason = r.reason;
        }
        existing.isBanned = banned;
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => b.openReportCount - a.openReportCount || b.reportCount - a.reportCount
    );
  }
}
