
export interface Transaction {
  id: string;
  date: string;
  description: string;
  amount: number | string;
  notes: string;
}

export interface ProcessingResult {
  fileName: string;
  transactions: Transaction[];
  status: 'pending' | 'processing' | 'completed' | 'error';
  error?: string;
}

export interface FileData {
  file: File;
  previewUrl?: string;
  id: string;
}
