import { useEffect, useState } from 'react';
import { Loader2, Trash2, Pencil, X, Flag, CalendarDays } from 'lucide-react';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import type { Task, TaskPriority, TaskStatus } from '@/types';

interface TaskFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (payload: {
    title: string; description: string; status: TaskStatus; priority: TaskPriority;
    category: string; due_date: string | null; project_id: string | null;
  }) => Promise<{ error: string | null }>;
  initial?: Task | null;
  projects: { id: string; name: string }[];
  defaultProjectId?: string | null;
}

const CATEGORIES = ['', 'Work', 'Personal', 'Study', 'Health', 'Errand'];

export function TaskFormDialog({
  open, onOpenChange, onSubmit, initial, projects, defaultProjectId,
}: TaskFormDialogProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('pending');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [projectId, setProjectId] = useState<string>('none');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTitle(initial?.title ?? '');
      setDescription(initial?.description ?? '');
      setStatus(initial?.status ?? 'pending');
      setPriority(initial?.priority ?? 'medium');
      setCategory(initial?.category ?? '');
      setDueDate(initial?.due_date ?? '');
      setProjectId(initial?.project_id ?? defaultProjectId ?? 'none');
      setError(null);
    }
  }, [open, initial, defaultProjectId]);

  const handleSubmit = async () => {
    setError(null);
    if (!title.trim()) { setError('Please give the task a title.'); return; }
    setSaving(true);
    const { error: submitError } = await onSubmit({
      title: title.trim(),
      description: description.trim(),
      status,
      priority,
      category,
      due_date: dueDate || null,
      project_id: projectId === 'none' ? null : projectId,
    });
    setSaving(false);
    if (submitError) { setError(submitError); return; }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{initial ? 'Edit task' : 'New task'}</DialogTitle>
          <DialogDescription>
            {initial ? 'Update the details of this task.' : 'Capture what needs to get done.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

          <div className="space-y-1.5">
            <Label htmlFor="task-title">Title</Label>
            <Input id="task-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What needs doing?" maxLength={200} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-desc">Description</Label>
            <Textarea id="task-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional details" rows={3} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as TaskStatus)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as TaskPriority)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={category || 'none-cat'} onValueChange={(v) => setCategory(v === 'none-cat' ? '' : v)}>
                <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none-cat">None</SelectItem>
                  {CATEGORIES.filter(Boolean).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Due date</Label>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Project</Label>
            <Select value={projectId} onValueChange={setProjectId}>
              <SelectTrigger><SelectValue placeholder="No project" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No project</SelectItem>
                {projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            <X className="mr-1 h-4 w-4" /> Cancel
          </Button>
          <Button onClick={() => void handleSubmit()} disabled={saving}>
            {saving ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Flag className="mr-1 h-4 w-4" />}
            {initial ? 'Save changes' : 'Create task'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteConfirmDialog({
  open, onOpenChange, onConfirm, title, description, deleting,
}: {
  open: boolean; onOpenChange: (open: boolean) => void;
  onConfirm: () => void; title: string; description: string; deleting: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={deleting}>Cancel</Button>
          <Button variant="destructive" onClick={onConfirm} disabled={deleting}>
            {deleting ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Trash2 className="mr-1 h-4 w-4" />}
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function dueDateMeta(dueDate: string | null, status: TaskStatus): { label: string; className: string } {
  if (!dueDate || status === 'completed') return { label: '', className: '' };
  const today = new Date(new Intl.DateTimeFormat('en-CA').format(new Date()));
  const due = new Date(dueDate);
  const diff = Math.round((due.getTime() - today.getTime()) / 86400000);
  if (diff < 0) return { label: `Overdue by ${Math.abs(diff)}d`, className: 'text-destructive' };
  if (diff === 0) return { label: 'Due today', className: 'text-warning' };
  if (diff <= 3) return { label: `Due in ${diff}d`, className: 'text-warning' };
  return { label: `Due ${due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`, className: 'text-muted-foreground' };
}

export function DueIndicator({ meta }: { meta: { label: string; className: string } }) {
  if (!meta.label) return null;
  return (
    <span className={`flex items-center gap-1 text-xs ${meta.className}`}>
      <CalendarDays className="h-3 w-3" /> {meta.label}
    </span>
  );
}
