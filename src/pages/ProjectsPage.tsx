import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Plus, FolderKanban, Trash2, Pencil, Milestone, CalendarDays, CheckCircle2, ChevronDown,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { projectService, taskService } from '@/services/db';
import { useAsync, todayISO } from '@/hooks/useAsync';
import type { Project, ProjectMilestone, Task } from '@/types';

type ProjectStatus = Project['status'];

const STATUS_META: Record<ProjectStatus, { label: string; badge: string }> = {
  planning: { label: 'Planning', badge: 'bg-muted text-muted-foreground' },
  active: { label: 'Active', badge: 'bg-secondary/15 text-secondary' },
  on_hold: { label: 'On Hold', badge: 'bg-warning/15 text-warning' },
  completed: { label: 'Completed', badge: 'bg-success/15 text-success' },
};

interface FormState {
  name: string; description: string; status: ProjectStatus; start_date: string; deadline: string;
}
const emptyForm: FormState = { name: '', description: '', status: 'planning', start_date: '', deadline: '' };

export function ProjectsPage() {
  const projectsQuery = useAsync<Project[]>(() => projectService.list(), []);
  const tasksQuery = useAsync<Task[]>(() => taskService.list(), []);
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [milestones, setMilestones] = useState<Record<string, ProjectMilestone[]>>({});
  const [newMilestone, setNewMilestone] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const projects = projectsQuery.data ?? [];
  const tasks = tasksQuery.data ?? [];
  const today = todayISO();

  const filtered = useMemo(
    () => (statusFilter === 'all' ? projects : projects.filter((p) => p.status === statusFilter)),
    [projects, statusFilter]
  );

  // Project progress = completed milestones + completed linked tasks over total work items
  const progressFor = (project: Project, ms: ProjectMilestone[]): number => {
    const linked = tasks.filter((t) => t.project_id === project.id);
    const items = [...ms.map((m) => ({ done: m.completed })), ...linked.map((t) => ({ done: t.status === 'completed' }))];
    if (items.length === 0) return project.status === 'completed' ? 100 : 0;
    return Math.round((items.filter((i) => i.done).length / items.length) * 100);
  };

  const loadMilestones = async (projectId: string) => {
    const { data } = await projectService.listMilestones(projectId);
    setMilestones((prev) => ({ ...prev, [projectId]: data ?? [] }));
  };

  const openForm = (project?: Project) => {
    setEditing(project ?? null);
    setForm(project ? {
      name: project.name, description: project.description, status: project.status,
      start_date: project.start_date ?? '', deadline: project.deadline ?? '',
    } : emptyForm);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async () => {
    if (!form.name.trim()) { setFormError('Please give the project a name.'); return; }
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      status: form.status,
      start_date: form.start_date || null,
      deadline: form.deadline || null,
    };
    const { error } = editing ? await projectService.update(editing.id, payload) : await projectService.create(payload);
    setSaving(false);
    if (error) { setFormError(error); return; }
    toast.success(editing ? 'Project updated' : 'Project created');
    setFormOpen(false);
    projectsQuery.refresh();
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    const { error } = await projectService.delete(deleting.id);
    setDeleteBusy(false);
    if (error) { toast.error(`Could not delete project: ${error}`); return; }
    toast.success('Project deleted. Its tasks are kept and unlinked.');
    setDeleting(null);
    projectsQuery.refresh();
    tasksQuery.refresh();
  };

  const addMilestone = async (project: Project) => {
    const title = newMilestone.trim();
    if (!title) { toast.error('Please describe the milestone.'); return; }
    const { data, error } = await projectService.createMilestone({ project_id: project.id, title });
    if (error || !data) { toast.error(error ?? 'Could not add milestone.'); return; }
    setNewMilestone('');
    setMilestones((prev) => ({ ...prev, [project.id]: [...(prev[project.id] ?? []), data as ProjectMilestone] }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
          <SelectTrigger className="sm:w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All projects</SelectItem>
            <SelectItem value="planning">Planning</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="on_hold">On Hold</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={() => openForm()} className="gap-2"><Plus className="h-4 w-4" /> New project</Button>
      </div>

      {projectsQuery.loading ? (
        <div className="space-y-3">{[...Array(2)].map((_, i) => <Skeleton key={i} className="h-32 w-full rounded-xl" />)}</div>
      ) : projectsQuery.error ? (
        <Card className="border-destructive/40"><CardContent className="p-6 text-sm text-destructive">Could not load projects: {projectsQuery.error}</CardContent></Card>
      ) : filtered.length === 0 ? (
        <Card className="border-dashed"><CardContent className="flex flex-col items-center px-6 py-14 text-center">
          <FolderKanban className="h-8 w-8 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">{statusFilter === 'all' ? 'No projects yet' : 'No projects with this status'}</p>
          <p className="mt-1 max-w-xs text-xs text-muted-foreground">Group related tasks and milestones under a project to see overall progress.</p>
          <Button className="mt-4 gap-2" onClick={() => openForm()}><Plus className="h-4 w-4" /> New project</Button>
        </CardContent></Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filtered.map((project) => {
            const ms = milestones[project.id];
            const isOpen = expanded === project.id;
            const pct = progressFor(project, ms ?? []);
            const linkedTasks = tasks.filter((t) => t.project_id === project.id);
            return (
              <Card key={project.id} className="border-border/60 bg-card transition-colors hover:border-primary/30">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <button className="min-w-0 flex-1 text-left" onClick={() => {
                      if (isOpen) { setExpanded(null); return; }
                      setExpanded(project.id);
                      if (!ms) void loadMilestones(project.id);
                    }}>
                      <p className="truncate text-sm font-semibold">{project.name}</p>
                      {project.description && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{project.description}</p>}
                    </button>
                    <div className="flex shrink-0 gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openForm(project)} aria-label="Edit project"><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleting(project)} aria-label="Delete project"><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className={`text-[10px] ${STATUS_META[project.status].badge}`}>{STATUS_META[project.status].label}</Badge>
                    {project.deadline && (
                      <Badge variant="outline" className={`gap-1 text-[10px] ${project.deadline < today && project.status !== 'completed' ? 'border-destructive/40 text-destructive' : 'text-muted-foreground'}`}>
                        <CalendarDays className="h-3 w-3" /> {project.deadline}
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-[10px] text-muted-foreground">{linkedTasks.filter((t) => t.status === 'completed').length}/{linkedTasks.length} tasks</Badge>
                  </div>

                  <div className="mt-4">
                    <div className="mb-1.5 flex justify-between text-xs text-muted-foreground"><span>Progress</span><span>{pct}%</span></div>
                    <Progress value={pct} className="h-1.5" />
                  </div>

                  {isOpen && (
                    <div className="mt-4 space-y-2 border-t border-border/60 pt-4">
                      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><Milestone className="h-3.5 w-3.5" /> Milestones</p>
                      {(ms ?? []).map((m) => (
                        <div key={m.id} className="flex items-center gap-2.5">
                          <Checkbox
                            checked={m.completed}
                            onCheckedChange={async () => {
                              const { error } = await projectService.updateMilestone(m.id, { completed: !m.completed });
                              if (error) { toast.error(`Could not update milestone: ${error}`); return; }
                              await loadMilestones(project.id);
                            }}
                            aria-label={m.title}
                          />
                          <span className={`flex-1 text-sm ${m.completed && 'text-muted-foreground line-through'}`}>{m.title}</span>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" onClick={async () => { await projectService.deleteMilestone(m.id); await loadMilestones(project.id); }} aria-label="Delete milestone">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ))}
                      {ms && ms.length === 0 && <p className="text-xs text-muted-foreground">No milestones yet.</p>}
                      <div className="flex gap-2 pt-1">
                        <Input value={newMilestone} onChange={(e) => setNewMilestone(e.target.value)} placeholder="Add milestone..." className="h-9 text-sm" />
                        <Button variant="outline" size="sm" className="gap-1" onClick={() => void addMilestone(project)}><Plus className="h-3.5 w-3.5" /> Add</Button>
                      </div>
                      {linkedTasks.length > 0 && (
                        <>
                          <p className="flex items-center gap-1.5 pt-2 text-xs font-medium text-muted-foreground"><CheckCircle2 className="h-3.5 w-3.5" /> Linked tasks</p>
                          {linkedTasks.slice(0, 5).map((t) => (
                            <div key={t.id} className="flex items-center gap-2 text-xs text-muted-foreground">
                              <span className={`h-1.5 w-1.5 rounded-full ${t.status === 'completed' ? 'bg-success' : 'bg-muted-foreground/40'}`} />
                              <span className={`flex-1 truncate ${t.status === 'completed' && 'line-through'}`}>{t.title}</span>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  )}
                  <button className="mt-3 flex w-full items-center justify-center gap-1 text-xs text-muted-foreground hover:text-foreground" onClick={() => { setExpanded(isOpen ? null : project.id); if (!ms) void loadMilestones(project.id); }}>
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isOpen && 'rotate-180'}`} /> {isOpen ? 'Hide details' : 'Show details'}
                  </button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit project' : 'New project'}</DialogTitle>
            <DialogDescription>Organize related work and track it to completion.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {formError && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{formError}</p>}
            <div className="space-y-1.5">
              <Label htmlFor="proj-name">Name</Label>
              <Input id="proj-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Portfolio website" maxLength={120} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proj-desc">Description</Label>
              <Textarea id="proj-desc" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={3} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v as ProjectStatus }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="planning">Planning</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="on_hold">On Hold</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Start date</Label>
                <Input type="date" value={form.start_date} onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Deadline</Label>
                <Input type="date" value={form.deadline} onChange={(e) => setForm((f) => ({ ...f, deadline: e.target.value }))} />
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={() => void handleSubmit()} disabled={saving} className="gap-1.5">
              <CheckCircle2 className="h-4 w-4" /> {editing ? 'Save changes' : 'Create project'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete project?</DialogTitle>
            <DialogDescription>"{deleting?.name}" and its milestones will be permanently removed. Linked tasks are kept but unlinked.</DialogDescription>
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
