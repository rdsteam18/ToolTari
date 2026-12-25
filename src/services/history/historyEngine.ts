import { findToolById } from '../../toolRegistry';

export interface HistoryRecord {
  id: string;
  toolId: string;
  toolName: string;
  timestamp: number;
  fileName: string;
  fileSize: number;
  outputSize?: number;
  status: 'success' | 'failed';
  benefits: string[];
}

export const historyEngine = {
  /**
   * Retrieves all logged history records from localStorage
   */
  getHistory(): HistoryRecord[] {
    try {
      const data = localStorage.getItem('tooltari_history');
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Failed to parse history:', e);
      return [];
    }
  },

  /**
   * Logs a new run record into localStorage with calculated privacy benefits
   */
  addRecord(record: {
    toolId: string;
    fileName: string;
    fileSize: number;
    outputSize?: number;
    status: 'success' | 'failed';
  }): void {
    try {
      const history = this.getHistory();
      const tool = findToolById(record.toolId);
      const toolName = tool ? tool.name : record.toolId;

      // Construct descriptive, privacy-centric benefit items based on run
      const benefits: string[] = [];
      benefits.push(record.toolId === 'youtube-thumbnail' || record.toolId === 'instagram-downloader'
        ? 'Public media request uses an external provider' : 'Recorded browser tool activity');
      if (record.status === 'success' && record.outputSize && record.fileSize > record.outputSize) {
        benefits.push(`Reduced by ${this.formatBytes(record.fileSize - record.outputSize)}`);
      }

      const newRecord: HistoryRecord = {
        id: `hist_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        timestamp: Date.now(),
        toolName,
        benefits,
        ...record,
        fileName: 'File or input'
      };

      // Cap logs size at 50 to keep localStorage payload tiny
      const updated = [newRecord, ...history].slice(0, 50);
      localStorage.setItem('tooltari_history', JSON.stringify(updated));
    } catch (e) {
      console.error('Failed to write history record:', e);
    }
  },

  /**
   * Wipes all history logs
   */
  clearHistory(): void {
    localStorage.removeItem('tooltari_history');
  },

  formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
};
