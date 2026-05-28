import type { Transaction } from '../types';

export function exportToCSV(transactions: Transaction[], filename: string): void {
  const header = 'type,amount,currency,category,description,date';
  const rows = transactions.map(t =>
    `${t.type},${t.amount},${t.currency},"${t.category}","${t.description}",${t.date}`
  ).join('\n');

  const bom = '\uFEFF';
  const blob = new Blob([bom + header + '\n' + rows], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function getUniqueMonths(transactions: Transaction[]): string[] {
  const set = new Set<string>();
  for (const t of transactions) {
    set.add(t.date.slice(0, 7));
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}
