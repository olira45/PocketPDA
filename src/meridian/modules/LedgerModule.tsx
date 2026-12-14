import React, {useMemo, useState} from 'react';
import {Download, Plus, Trash2} from 'lucide-react';
import type {ExpenseItem, LedgerType} from '../types/pda';
import {formatDateISO} from '../lib/seedData';
import {exportExpensesToCSV, triggerFileDownload} from '../lib/db';

interface LedgerModuleProps {
  expenses: ExpenseItem[];
  currencySymbol: string;
  monthlyBudget: number;
  onSaveExpense: (item: ExpenseItem) => void;
  onDeleteExpense: (id: string) => void;
}

const EXPENSE_CATEGORIES = [
  'Groceries',
  'Utilities',
  'Housing',
  'Transport',
  'Health',
  'Dining',
  'Supplies',
  'Giving',
  'Other',
];

const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Business', 'Gift', 'Refund', 'Other'];

export const LedgerModule: React.FC<LedgerModuleProps> = ({
  expenses,
  currencySymbol,
  monthlyBudget,
  onSaveExpense,
  onDeleteExpense,
}) => {
  const [type, setType] = useState<LedgerType>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Groceries');
  const [date, setDate] = useState(formatDateISO(new Date()));
  const [method, setMethod] = useState('Card');
  const [note, setNote] = useState('');
  const [filterType, setFilterType] = useState<'all' | LedgerType>('all');

  const stats = useMemo(() => {
    let income = 0;
    let spent = 0;
    const byCategory = new Map<string, number>();

    for (const item of expenses) {
      if (item.type === 'income') {
        income += item.amount;
      } else {
        spent += item.amount;
        byCategory.set(item.category, (byCategory.get(item.category) ?? 0) + item.amount);
      }
    }

    const breakdown = Array.from(byCategory.entries())
      .map(([name, total]) => ({
        name,
        total,
        pct: spent > 0 ? (total / spent) * 100 : 0,
      }))
      .sort((a, b) => b.total - a.total);

    return {
      income,
      spent,
      net: income - spent,
      budgetPct: monthlyBudget > 0 ? Math.min(100, (spent / monthlyBudget) * 100) : 0,
      breakdown,
    };
  }, [expenses, monthlyBudget]);

  const visibleEntries = useMemo(
    () =>
      expenses
        .filter((e) => (filterType === 'all' ? true : e.type === filterType))
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt),
    [expenses, filterType],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseFloat(amount);
    if (!title.trim() || Number.isNaN(numeric) || numeric <= 0) return;
    onSaveExpense({
      id: `exp-${Date.now()}`,
      title: title.trim(),
      amount: numeric,
      type,
      category,
      date,
      method,
      note: note.trim(),
      createdAt: Date.now(),
    });
    setTitle('');
    setAmount('');
    setNote('');
  };

  const handleTypeSwitch = (next: LedgerType) => {
    setType(next);
    setCategory(next === 'expense' ? 'Groceries' : 'Salary');
  };

  const handleExportCSV = () => {
    const csv = exportExpensesToCSV(expenses);
    triggerFileDownload(
      `meridian-ledger-${formatDateISO(new Date())}.csv`,
      csv,
      'text/csv;charset=utf-8',
    );
  };

  return (
    <div className="space-y-6">
      {/* 4-Column Financial Summary */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Income</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
            +{currencySymbol}
            {stats.income.toFixed(2)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Expenses</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            -{currencySymbol}
            {stats.spent.toFixed(2)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Net Balance</div>
          <div
            className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
              stats.net >= 0
                ? 'text-slate-900 dark:text-white'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {stats.net >= 0 ? '' : '-'}
            {currencySymbol}
            {Math.abs(stats.net).toFixed(2)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Budget Used</span>
            <span className="font-mono tabular-nums">{stats.budgetPct.toFixed(0)}%</span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all ${
                stats.budgetPct > 90
                  ? 'bg-red-600'
                  : stats.budgetPct > 70
                    ? 'bg-amber-500'
                    : 'bg-blue-600'
              }`}
              style={{width: `${stats.budgetPct}%`}}
            />
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Target {currencySymbol}
            {monthlyBudget.toLocaleString()}
          </div>
        </div>
      </section>

      {/* Log New Entry Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
                type === 'expense'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
                type === 'income'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Income
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Description (e.g., Groceries, Rent)"
            className="h-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none lg:col-span-3"
          />
          <input
            type="number"
            step="0.01"
            min="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={`Amount (${currencySymbol})`}
            className="h-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 font-mono text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none lg:col-span-2"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none lg:col-span-2"
          >
            {(type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 font-mono text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none lg:col-span-2"
          />
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none lg:col-span-2"
          >
            <option value="Card">Card</option>
            <option value="Debit Card">Debit Card</option>
            <option value="Cash">Cash</option>
            <option value="Bank Transfer">Bank Transfer</option>
            <option value="Direct Deposit">Direct Deposit</option>
          </select>
          <button
            type="submit"
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap lg:col-span-1"
          >
            <Plus className="h-4 w-4" />
            Log
          </button>
        </div>
      </form>

      {/* Register + Category Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden lg:col-span-8">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-3.5">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Transaction Register
            </h3>
            <div className="flex items-center gap-1">
              {(['all', 'expense', 'income'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilterType(f)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                    filterType === f
                      ? 'bg-slate-900 dark:bg-slate-700 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {f === 'all' ? 'All' : f === 'expense' ? 'Expenses' : 'Income'}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-3 py-3">Description</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3 text-right">Amount</th>
                  <th className="w-12 px-3 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {visibleEntries.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {item.date}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-slate-900 dark:text-white">
                        {item.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {item.method}
                        {item.note ? ` · ${item.note}` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {item.category}
                    </td>
                    <td
                      className={`px-3 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        item.type === 'income'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {item.type === 'income' ? '+' : '-'}
                      {currencySymbol}
                      {item.amount.toFixed(2)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(item.id)}
                        aria-label={`Delete ${item.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {visibleEntries.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                      No transactions recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 lg:col-span-4 space-y-4">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
            Spending Breakdown
          </h3>
          {stats.breakdown.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Log expenses to view category distribution.
            </p>
          ) : (
            <div className="space-y-3.5">
              {stats.breakdown.map((cat) => (
                <div key={cat.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {cat.name}
                    </span>
                    <span className="font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                      {currencySymbol}
                      {cat.total.toFixed(2)} ({cat.pct.toFixed(0)}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{width: `${cat.pct}%`}}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
