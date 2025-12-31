
import React, { useState, useMemo } from 'react';
import { 
  Upload, 
  FileText, 
  Trash2, 
  Download, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Plus, 
  Table, 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  PieChart,
  Copy,
  Check
} from 'lucide-react';
import { FileData, ProcessingResult, Transaction } from './types';
import { processStatement } from './services/ocrService';

const App: React.FC = () => {
  const [files, setFiles] = useState<FileData[]>([]);
  const [results, setResults] = useState<ProcessingResult[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles: FileData[] = Array.from(e.target.files).map((file: File) => ({
        file,
        id: Math.random().toString(36).substring(2, 11),
        previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined
      }));
      setFiles(prev => [...prev, ...newFiles]);
    }
  };

  const removeFile = (id: string) => {
    const fileToRemove = files.find(f => f.id === id);
    if (fileToRemove) {
      if (fileToRemove.previewUrl) {
        URL.revokeObjectURL(fileToRemove.previewUrl);
      }
      const fileName = fileToRemove.file.name;
      setFiles(prev => prev.filter(f => f.id !== id));
      setResults(prev => prev.filter(r => r.fileName !== fileName));
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const result = reader.result as string;
        const base64 = result.split(',')[1];
        resolve(base64);
      };
      reader.onerror = error => reject(error);
    });
  };

  const processAllFiles = async () => {
    if (files.length === 0) return;
    setIsProcessing(true);

    const newResults: ProcessingResult[] = [];

    for (const fileItem of files) {
      if (results.find(r => r.fileName === fileItem.file.name && r.status === 'completed')) {
        continue;
      }

      try {
        const base64 = await fileToBase64(fileItem.file);
        const transactions = await processStatement(fileItem.file, base64);
        
        newResults.push({
          fileName: fileItem.file.name,
          transactions,
          status: 'completed'
        });
      } catch (err) {
        newResults.push({
          fileName: fileItem.file.name,
          transactions: [],
          status: 'error',
          error: err instanceof Error ? err.message : 'Unknown error'
        });
      }
    }

    setResults(prev => {
      const filteredPrev = prev.filter(p => !newResults.find(n => n.fileName === p.fileName));
      return [...filteredPrev, ...newResults];
    });
    setIsProcessing(false);
  };

  const parseAmount = (val: string | number): number => {
    if (typeof val === 'number') return val;
    const cleaned = val.replace(/[^\d.-]/g, '');
    const num = parseFloat(cleaned);
    return isNaN(num) ? 0 : num;
  };

  const summary = useMemo(() => {
    const allTransactions = results.flatMap(r => r.transactions);
    const totals = allTransactions.reduce((acc, t) => {
      const val = parseAmount(t.amount);
      if (val >= 0) {
        acc.income += val;
      } else {
        acc.spending += Math.abs(val);
      }
      return acc;
    }, { income: 0, spending: 0 });

    return {
      count: allTransactions.length,
      income: totals.income,
      spending: totals.spending,
      net: totals.income - totals.spending
    };
  }, [results]);

  const cleanForSpreadsheet = (val: string | number) => {
    return String(val).replace(/\n/g, ' ').replace(/\r/g, ' ').trim();
  };

  const exportToCSV = () => {
    const allTransactions = results.flatMap(r => r.transactions);
    if (allTransactions.length === 0) return;

    const headers = ['Transaction Date', 'Description', 'Amount', 'Notes'];
    const csvRows = [
      headers.join(','),
      ...allTransactions.map(t => [
        `"${cleanForSpreadsheet(t.date)}"`,
        `"${cleanForSpreadsheet(t.description).replace(/"/g, '""')}"`,
        `"${cleanForSpreadsheet(t.amount)}"`,
        `"${cleanForSpreadsheet(t.notes).replace(/"/g, '""')}"`
      ].join(','))
    ];

    // Add UTF-8 BOM for perfect Excel/Google Sheets compatibility
    const csvContent = '\uFEFF' + csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `statement_extract_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const copyToClipboard = async () => {
    const allTransactions = results.flatMap(r => r.transactions);
    if (allTransactions.length === 0) return;

    // TSV (Tab Separated Values) is best for direct pasting into Google Sheets
    const headers = ['Date', 'Description', 'Amount', 'Notes'];
    const rows = [
      headers.join('\t'),
      ...allTransactions.map(t => [
        cleanForSpreadsheet(t.date),
        cleanForSpreadsheet(t.description),
        cleanForSpreadsheet(t.amount),
        cleanForSpreadsheet(t.notes)
      ].join('\t'))
    ];

    try {
      await navigator.clipboard.writeText(rows.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy!', err);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(val);
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Navigation */}
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2">
              <div className="bg-indigo-600 p-2 rounded-lg">
                <FileText className="w-6 h-6 text-white" />
              </div>
              <span className="text-xl font-bold text-slate-900 tracking-tight">StatementScan AI</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={copyToClipboard}
                disabled={results.length === 0 || isProcessing}
                className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all font-medium text-sm"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Copy for Sheets'}
              </button>
              <button
                onClick={exportToCSV}
                disabled={results.length === 0 || isProcessing}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all font-medium text-sm"
              >
                <Download className="w-4 h-4" />
                Download CSV
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Column: Upload and Files */}
          <div className="lg:col-span-4 space-y-6">
            <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm sticky top-24">
              <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                <Upload className="w-5 h-5 text-indigo-600" />
                Upload Statements
              </h2>
              
              <div className="relative group">
                <input
                  type="file"
                  multiple
                  accept="image/*,.pdf"
                  onChange={handleFileChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                />
                <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center group-hover:border-indigo-500 group-hover:bg-indigo-50 transition-all">
                  <div className="bg-slate-100 w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:bg-indigo-100">
                    <Plus className="w-6 h-6 text-slate-400 group-hover:text-indigo-600" />
                  </div>
                  <p className="text-sm font-medium text-slate-700">Drop files or click to upload</p>
                  <p className="text-xs text-slate-500 mt-1">Images or PDFs up to 10MB</p>
                </div>
              </div>

              {files.length > 0 && (
                <div className="mt-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Queue</span>
                    <span className="text-xs font-medium text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">{files.length} Files</span>
                  </div>
                  <div className="max-h-[300px] overflow-y-auto pr-1 space-y-2">
                    {files.map((fileData) => {
                      const status = results.find(r => r.fileName === fileData.file.name)?.status;
                      return (
                        <div key={fileData.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100 group animate-in fade-in slide-in-from-bottom-2 duration-300">
                          {fileData.previewUrl ? (
                            <img src={fileData.previewUrl} className="w-10 h-10 object-cover rounded shadow-sm" alt="Preview" />
                          ) : (
                            <div className="w-10 h-10 bg-indigo-100 rounded flex items-center justify-center">
                              <FileText className="w-5 h-5 text-indigo-600" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-slate-700 truncate">{fileData.file.name}</p>
                            <p className="text-xs text-slate-500">{(fileData.file.size / 1024).toFixed(1)} KB</p>
                          </div>
                          <div className="flex items-center gap-2">
                            {status === 'completed' ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                            ) : status === 'error' ? (
                              <AlertCircle className="w-5 h-5 text-rose-500" />
                            ) : null}
                            <button
                              onClick={() => removeFile(fileData.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors opacity-0 group-hover:opacity-100"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  
                  <button
                    onClick={processAllFiles}
                    disabled={isProcessing || files.length === 0}
                    className="w-full mt-4 flex items-center justify-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-all font-semibold shadow-md shadow-indigo-100"
                  >
                    {isProcessing ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Table className="w-5 h-5" />
                    )}
                    {isProcessing ? 'Processing...' : 'Run Extraction'}
                  </button>
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Insights & Results */}
          <div className="lg:col-span-8 space-y-6">
            {/* Insights Dashboard */}
            {results.some(r => r.status === 'completed') && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 animate-in fade-in slide-in-from-top-4 duration-500">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Total Records</span>
                    <div className="bg-indigo-50 p-1.5 rounded-lg text-indigo-600">
                      <PieChart className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-slate-900">{summary.count}</div>
                  <div className="text-xs text-slate-400 mt-1">Found in statement</div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Total Income</span>
                    <div className="bg-emerald-50 p-1.5 rounded-lg text-emerald-600">
                      <TrendingUp className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-emerald-600">{formatCurrency(summary.income)}</div>
                  <div className="text-xs text-emerald-600/60 mt-1">Total Credits</div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Total Spending</span>
                    <div className="bg-rose-50 p-1.5 rounded-lg text-rose-600">
                      <TrendingDown className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-rose-600">{formatCurrency(summary.spending)}</div>
                  <div className="text-xs text-rose-600/60 mt-1">Total Debits</div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Net Flow</span>
                    <div className="bg-indigo-50 p-1.5 rounded-lg text-indigo-600">
                      <DollarSign className="w-4 h-4" />
                    </div>
                  </div>
                  <div className={`text-2xl font-bold ${summary.net >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {formatCurrency(summary.net)}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">Impact on balance</div>
                </div>
              </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden min-h-[500px]">
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Extraction Results</h2>
                  <p className="text-xs text-slate-500 mt-1">Ready for spreadsheet export</p>
                </div>
                <div className="flex items-center gap-2">
                   <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></div>
                   <span className="text-xs text-slate-500 font-medium">Auto-extracted by Gemini</span>
                </div>
              </div>

              {results.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 px-10 text-center">
                  <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-6">
                    <Table className="w-10 h-10 text-slate-300" />
                  </div>
                  <h3 className="text-slate-900 font-medium text-lg">Analysis pending</h3>
                  <p className="text-slate-500 max-w-sm mt-2">Upload bank statements to calculate spending patterns and extract detailed transaction data.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50/50">
                      <tr>
                        <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Date</th>
                        <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Description</th>
                        <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Amount</th>
                        <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {results.map((result) => (
                        <React.Fragment key={result.fileName}>
                          {result.status === 'error' ? (
                            <tr>
                              <td colSpan={4} className="px-6 py-4">
                                <div className="flex items-center gap-2 text-rose-600 bg-rose-50 p-3 rounded-lg border border-rose-100">
                                  <AlertCircle className="w-4 h-4" />
                                  <span className="text-sm">Failed to process {result.fileName}: {result.error}</span>
                                </div>
                              </td>
                            </tr>
                          ) : (
                            result.transactions.map((t) => (
                              <tr key={t.id} className="hover:bg-slate-50 transition-colors group">
                                <td className="px-6 py-4 text-sm text-slate-600 font-medium whitespace-nowrap">{t.date}</td>
                                <td className="px-6 py-4 text-sm text-slate-900 font-semibold">{t.description}</td>
                                <td className="px-6 py-4 text-sm whitespace-nowrap text-right">
                                  <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                                    String(t.amount).includes('-') 
                                      ? 'text-rose-700 bg-rose-50' 
                                      : 'text-emerald-700 bg-emerald-50'
                                  }`}>
                                    {t.amount}
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-sm text-slate-500 italic max-w-xs truncate">{t.notes || '-'}</td>
                              </tr>
                            ))
                          )}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Floating Processing Indicator */}
      {isProcessing && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-6 py-4 rounded-full shadow-2xl flex items-center gap-4 animate-bounce z-[60]">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
          <span className="font-medium">AI is synthesizing financial insights...</span>
        </div>
      )}
    </div>
  );
};

export default App;
