import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Plus, Wallet, ArrowDownCircle, ArrowUpCircle, Trash2, Pencil, TrendingUp, PiggyBank,
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip as ChartTooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell, Legend,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { financeService } from '@/services/db';
import { useAsync, todayISO } from '@/hooks/useAsync';
import type { Expense, ExpenseType } from '@/types';

const CATEGORIES = ['Food', 'Education', 'Shopping', 'Transport', 'Entertainment', 'Bills', 'Health', 'Other'];
const CAT_COLORS: Record<string, string> = {
  Food: '#8B5CF6', Education: '#22D3EE', Shopping: '#34D399', Transport: '#FBBF24',
  Entertainment: '#FB7185', Bills: '#60A5FA', Health: '#2DD4BF', Other: '#94A3B8',
};
const PAYMENT_LABELS: Record<Expense['payment_method'], string> = {
  cash: 'Cash', card: 'Card', upi: 'UPI', netbanking: 'Net Banking', other: 'Other',
};

const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);

function monthStart(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`;
}

export function FinancePage() {
  const expensesQuery = useAsync<Expense[]>(() => financeService.listExpenses(), []);
  const thisMonth = monthStart();
  const budgetQuery = useAsync<{ amount_limit: number } | null>(
    () => financeService.getBudget(thisMonth), [thisMonth]
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [type, setType] = useState<ExpenseType>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(todayISO());
  const [payment, setPayment] = useState<Expense['payment_method']>('upi');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Expense | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');
  const [budgetSaving, setBudgetSaving] = useState(false);

  const expenses = expensesQuery.data ?? [];
  const budget = budgetQuery.data?.amount_limit ?? null;

  const stats = useMemo(() => {
    const monthly = expenses.filter((e) => e.transaction_date >= thisMonth);
    const income = monthly.filter((e) => e.type === 'income').reduce((a, e) => a + Number(e.amount), 0);
    const spent = monthly.filter((e) => e.type === 'expense').reduce((a, e) => a + Number(e.amount), 0);
    const allTimeIncome = expenses.filter((e) => e.type === 'income').reduce((a, e) => a + Number(e.amount), 0);
    const allTimeSpent = expenses.filter((e) => e.type === 'expense').reduce((a, e) => a + Number(e.amount), 0);
    const byCat = new Map<string, number>();
    monthly.filter((e) => e.type === 'expense').forEach((e) => byCat.set(e.category, (byCat.get(e.category) ?? 0) + Number(e.amount)));
    // 6-month trend
    const months: { label: string; income: number; expense: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const m = monthStart(d);
      const rows = expenses.filter((e) => e.transaction_date.startsWith(m.slice(0, 7)));
      months.push({
        label: d.toLocaleDateString(undefined, { month: 'short' }),
        income: rows.filter((e) => e.type === 'income').reduce((a, e) => a + Number(e.amount), 0),
        expense: rows.filter((e) => e.type === 'expense').reduce((a, e) => a + Number(e.amount), 0),
      });
    }
    return {
      income, spent, balance: income - spent,
      allTime: allTimeIncome - allTimeSpent,
      catData: [...byCat.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
      trend: months,
      budgetUsed: budget ? Math.min(100, Math.round((spent / budget) * 100)) : 0,
    };
  }, [expenses, thisMonth, budget]);

  const openForm = (expense?: Expense) => {
    setEditing(expense ?? null);
    setType(expense?.type ?? 'expense');
    setAmount(expense ? String(expense.amount) : '');
    setCategory(expense?.category ?? 'Food');
    setDescription(expense?.description ?? '');
    setDate(expense?.transaction_date ?? todayISO());
    setPayment(expense?.payment_method ?? 'upi');
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async () => {
    const amt = Number(amount);
    if (!amount.trim() || Number.isNaN(amt) || amt <= 0) { setFormError('Please enter a valid positive amount.'); return; }
    setSaving(true);
    const payload = {
      type, amount: amt, category: type === 'income' ? 'Income' : category,
      description: description.trim(), transaction_date: date, payment_method: payment,
    };
    const { error } = editing ? await financeService.updateExpense(editing.id, payload) : await financeService.createExpense(payload);
    setSaving(false);
    if (error) { setFormError(error); return; }
    toast.success(editing ? 'Transaction updated' : type === 'income' ? 'Income added' : 'Expense added');
    setFormOpen(false);
    expensesQuery.refresh();
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    const { error } = await financeService.deleteExpense(deleting.id);
    setDeleteBusy(false);
    if (error) { toast.error(`Could not delete: ${error}`); return; }
    toast.success('Transaction deleted');
    setDeleting(null);
    expensesQuery.refresh();
  };

  const saveBudget = async () => {
    const amt = Number(budgetInput);
    if (!budgetInput.trim() || Number.isNaN(amt) || amt <= 0) { toast.error('Enter a valid budget amount.'); return; }
    setBudgetSaving(true);
    const { error } = await financeService.upsertBudget(thisMonth, amt);
    setBudgetSaving(false);
    if (error) { toast.error(`Could not save budget: ${error}`); return; }
    toast.success('Monthly budget saved');
    setBudgetOpen(false);
    budgetQuery.refresh();
  };

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Income (this month)', value: inr(stats.income), icon: ArrowDownCircle, cls: 'text-success' },
          { label: 'Spent (this month)', value: inr(stats.spent), icon: ArrowUpCircle, cls: 'text-destructive' },
          { label: 'Balance (this month)', value: inr(stats.balance), icon: Wallet, cls: 'text-primary' },
          { label: 'All-time savings', value: inr(stats.allTime), icon: PiggyBank, cls: 'text-secondary' },
        ].map(({ label, value, icon: Icon, cls }) => (
          <Card key={label} className="border-border/60 bg-card">
            <CardContent className="flex items-center gap-3 p-4">
              <Icon className={`h-5 w-5 shrink-0 ${cls}`} />
              <div className="min-w-0">
                <p className="truncate text-xs text-muted-foreground">{label}</p>
                <p className="truncate text-lg font-bold">{value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Budget */}
      {budget !== null && (
        <Card className="border-border/60 bg-card">
          <CardContent className="p-5">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-medium">Budget — {new Date().toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</p>
              <Button variant="ghost" size="sm" onClick={() => { setBudgetInput(String(budget)); setBudgetOpen(true); }}>
                <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
              </Button>
            </div>
            <Progress
              value={stats.budgetUsed}
              className="h-2.5"
              aria-label={`${stats.budgetUsed}% of budget used`}
            />
            <p className={`mt-2 text-xs ${stats.budgetUsed >= 100 ? 'text-destructive' : stats.budgetUsed >= 80 ? 'text-warning' : 'text-muted-foreground'}`}>
              {inr(stats.spent)} of {inr(budget)} used ({stats.budgetUsed}%)
              {stats.budgetUsed >= 100 && ' — budget exceeded'}
            </p>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => openForm()} className="gap-2"><Plus className="h-4 w-4" /> Add transaction</Button>
        {budget === null && (
          <Button variant="outline" onClick={() => { setBudgetInput(''); setBudgetOpen(true); }} className="gap-2">
            <TrendingUp className="h-4 w-4" /> Set monthly budget
          </Button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-border/60 bg-card">
          <CardHeader><CardTitle className="text-base">Income vs spending — 6 months</CardTitle></CardHeader>
          <CardContent>
            {expenses.length === 0 ? (
              <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted-foreground">
                Add transactions to see trends.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={stats.trend}>
                  <defs>
                    <linearGradient id="gInc" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#34D399" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#34D399" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gExp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FB7185" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#FB7185" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} width={44} />
                  <ChartTooltip contentStyle={{ backgroundColor: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 8 }} formatter={(v) => inr(Number(v))} />
                  <Area type="monotone" dataKey="income" stroke="#34D399" fill="url(#gInc)" strokeWidth={2} />
                  <Area type="monotone" dataKey="expense" stroke="#FB7185" fill="url(#gExp)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card">
          <CardHeader><CardTitle className="text-base">Spending by category — this month</CardTitle></CardHeader>
          <CardContent>
            {stats.catData.length === 0 ? (
              <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted-foreground">
                Category breakdown appears once you log expenses.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={stats.catData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={3}>
                    {stats.catData.map((c) => <Cell key={c.name} fill={CAT_COLORS[c.name] ?? '#94A3B8'} />)}
                  </Pie>
                  <ChartTooltip contentStyle={{ backgroundColor: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 8 }} formatter={(v) => inr(Number(v))} />
                  <Legend formatter={(v) => <span style={{ color: 'hsl(var(--muted-foreground))', fontSize: 12 }}>{v}</span>} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Transactions */}
      <Card className="border-border/60 bg-card">
        <CardHeader><CardTitle className="text-base">Transactions</CardTitle></CardHeader>
        <CardContent>
          {expensesQuery.loading ? (
            <div className="space-y-2">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}</div>
          ) : expenses.length === 0 ? (
            <div className="flex flex-col items-center rounded-xl border border-dashed border-border px-6 py-10 text-center">
              <Wallet className="h-7 w-7 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium">No transactions yet</p>
              <p className="mt-1 text-xs text-muted-foreground">Track income and expenses to understand your money.</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {expenses.slice(0, 30).map((e) => (
                <div key={e.id} className="group flex items-center gap-3 rounded-lg border border-border/60 px-3 py-2.5">
                  <ArrowDownCircle className={`h-5 w-5 shrink-0 ${e.type === 'income' ? 'text-success' : 'text-destructive'}`} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{e.description || (e.type === 'income' ? 'Income' : e.category)}</p>
                    <p className="text-xs text-muted-foreground">{e.transaction_date} · {e.type === 'income' ? 'Income' : e.category} · {PAYMENT_LABELS[e.payment_method]}</p>
                  </div>
                  <span className={`text-sm font-semibold ${e.type === 'income' ? 'text-success' : 'text-foreground'}`}>
                    {e.type === 'income' ? '+' : '−'}{inr(Number(e.amount))}
                  </span>
                  <div className="flex shrink-0 gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openForm(e)} aria-label="Edit"><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleting(e)} aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Transaction form */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit transaction' : 'New transaction'}</DialogTitle>
            <DialogDescription>Record income or an expense. Amounts are in INR.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {formError && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{formError}</p>}
            <Tabs value={type} onValueChange={(v) => setType(v as ExpenseType)}>
              <TabsList className="w-full">
                <TabsTrigger value="expense" className="flex-1">Expense</TabsTrigger>
                <TabsTrigger value="income" className="flex-1">Income</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="space-y-1.5">
              <Label htmlFor="txn-amount">Amount (₹)</Label>
              <Input id="txn-amount" type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="500" />
            </div>
            {type === 'expense' && (
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Date</Label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} max={todayISO()} />
              </div>
              <div className="space-y-1.5">
                <Label>Paid via</Label>
                <Select value={payment} onValueChange={(v) => setPayment(v as Expense['payment_method'])}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(PAYMENT_LABELS).map(([k, label]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="txn-desc">Description</Label>
              <Input id="txn-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional note" maxLength={200} />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={() => void handleSubmit()} disabled={saving}>{editing ? 'Save changes' : 'Add'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Budget dialog */}
      <Dialog open={budgetOpen} onOpenChange={setBudgetOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Monthly budget</DialogTitle>
            <DialogDescription>Set a spending limit for this month to track utilization.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="budget-amt">Budget (₹)</Label>
            <Input id="budget-amt" type="number" min="0" value={budgetInput} onChange={(e) => setBudgetInput(e.target.value)} placeholder="10000" />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setBudgetOpen(false)} disabled={budgetSaving}>Cancel</Button>
            <Button onClick={() => void saveBudget()} disabled={budgetSaving}>{budgetSaving ? 'Saving...' : 'Save budget'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete transaction?</DialogTitle>
            <DialogDescription>This {deleting?.type === 'income' ? 'income' : 'expense'} of {deleting ? inr(Number(deleting.amount)) : ''} will be permanently removed.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeleting(null)} disabled={deleteBusy}>Cancel</Button>
            <Button variant="destructive" onClick={() => void handleDelete()} disabled={deleteBusy}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
