import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  Plus, Search, StickyNote, Pin, PinOff, Archive, ArchiveRestore, Trash2, Pencil, Check, Loader2,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { noteService } from '@/services/db';
import { useAsync } from '@/hooks/useAsync';
import type { Note } from '@/types';

const NOTE_CATEGORIES = ['', 'Ideas', 'Learning', 'Journal', 'Reference'];

export function NotesPage() {
  const notesQuery = useAsync<Note[]>(() => noteService.list(), []);
  const notes = notesQuery.data ?? [];

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);
  const [deleting, setDeleting] = useState<Note | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Editor state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'dirty' | 'saving' | 'saved'>('idle');
  const saveTimer = useRef<number | null>(null);
  const currentNote = useRef<Note | null>(null);

  const filtered = useMemo(() => {
    let list = notes.filter((n) => n.archived === showArchived);
    if (categoryFilter !== 'all') list = list.filter((n) => n.category === categoryFilter);
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updated_at.localeCompare(a.updated_at);
    });
  }, [notes, search, categoryFilter, showArchived]);

  // Autosave: debounce 900ms after changes while the editor is open
  useEffect(() => {
    if (!editorOpen || !editId || saveState !== 'dirty') return;
    saveTimer.current = window.setTimeout(() => void persist(), 900);
    return () => { if (saveTimer.current) window.clearTimeout(saveTimer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, content, category, tagsInput, editorOpen, editId, saveState]);

  const persist = async () => {
    if (!editId) return;
    setSaveState('saving');
    const tags = tagsInput.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 8);
    const { error } = await noteService.update(editId, { title: title.trim() || 'Untitled', content, category, tags });
    if (error) {
      setSaveState('dirty');
      toast.error(`Autosave failed: ${error}`);
      return;
    }
    setSaveState('saved');
    notesQuery.refresh();
  };

  const openEditor = (note?: Note) => {
    if (note) {
      currentNote.current = note;
      setEditId(note.id);
      setTitle(note.title);
      setContent(note.content);
      setCategory(note.category);
      setTagsInput(note.tags.join(', '));
    } else {
      currentNote.current = null;
      setEditId(null);
      setTitle('');
      setContent('');
      setCategory('');
      setTagsInput('');
    }
    setSaveState('idle');
    setEditorOpen(true);
  };

  const createNow = async () => {
    if (!title.trim() && !content.trim()) { toast.error('Write something first.'); return; }
    const tags = tagsInput.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 8);
    const { data, error } = await noteService.create({
      title: title.trim() || 'Untitled', content, category, tags,
    });
    if (error || !data) { toast.error(error ?? 'Could not create note.'); return; }
    notesQuery.refresh();
    currentNote.current = data as Note;
    setEditId((data as Note).id);
    setSaveState('saved');
  };

  const handleSaveAndClose = async () => {
    if (editId) {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      await persist();
    }
    setEditorOpen(false);
  };

  const togglePin = async (note: Note) => {
    const { error } = await noteService.update(note.id, { pinned: !note.pinned });
    if (error) { toast.error(`Could not update note: ${error}`); return; }
    notesQuery.refresh();
  };

  const toggleArchive = async (note: Note) => {
    const { error } = await noteService.update(note.id, { archived: !note.archived });
    if (error) { toast.error(`Could not update note: ${error}`); return; }
    toast.success(note.archived ? 'Note restored' : 'Note archived');
    notesQuery.refresh();
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    const { error } = await noteService.delete(deleting.id);
    setDeleteBusy(false);
    if (error) { toast.error(`Could not delete note: ${error}`); return; }
    toast.success('Note deleted');
    setDeleting(null);
    notesQuery.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search notes and tags..." className="pl-9" />
        </div>
        <div className="flex gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            aria-label="Filter by category"
          >
            <option value="all">All categories</option>
            {NOTE_CATEGORIES.filter(Boolean).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <Button variant="outline" onClick={() => setShowArchived((v) => !v)} className="gap-1.5">
            <Archive className="h-4 w-4" /> {showArchived ? 'Notes' : 'Archive'}
          </Button>
          <Button onClick={() => openEditor()} className="gap-2 shrink-0"><Plus className="h-4 w-4" /> New note</Button>
        </div>
      </div>

      {notesQuery.loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-36 w-full rounded-xl" />)}</div>
      ) : notesQuery.error ? (
        <Card className="border-destructive/40"><CardContent className="p-6 text-sm text-destructive">Could not load notes: {notesQuery.error}</CardContent></Card>
      ) : filtered.length === 0 ? (
        <Card className="border-dashed"><CardContent className="flex flex-col items-center px-6 py-14 text-center">
          <StickyNote className="h-8 w-8 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">{search || categoryFilter !== 'all' ? 'No notes match' : showArchived ? 'Archive is empty' : 'No notes yet'}</p>
          <p className="mt-1 max-w-xs text-xs text-muted-foreground">
            {search || categoryFilter !== 'all' ? 'Try a different search or category.' : 'Capture ideas, learnings and thoughts — they autosave as you type.'}
          </p>
          {!showArchived && <Button className="mt-4 gap-2" onClick={() => openEditor()}><Plus className="h-4 w-4" /> New note</Button>}
        </CardContent></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((note) => (
            <Card key={note.id} className="group border-border/60 bg-card transition-colors hover:border-primary/30">
              <CardContent className="flex h-full flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <button className="min-w-0 flex-1 text-left" onClick={() => openEditor(note)}>
                    <p className="truncate text-sm font-semibold">{note.title || 'Untitled'}</p>
                  </button>
                  {note.pinned && <Pin className="h-3.5 w-3.5 shrink-0 rotate-45 text-primary" />}
                </div>
                <button className="mt-1 flex-1 text-left" onClick={() => openEditor(note)}>
                  <p className="line-clamp-3 text-xs text-muted-foreground">{note.content || 'Empty note'}</p>
                </button>
                <div className="mt-3 flex flex-wrap gap-1">
                  {note.category && <Badge variant="outline" className="text-[10px] text-secondary">{note.category}</Badge>}
                  {note.tags.slice(0, 2).map((t) => <Badge key={t} variant="outline" className="text-[10px] text-muted-foreground">#{t}</Badge>)}
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2">
                  <span className="text-[10px] text-muted-foreground">
                    {new Date(note.updated_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </span>
                  <div className="flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => void togglePin(note)} aria-label={note.pinned ? 'Unpin' : 'Pin'}>
                      {note.pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => void toggleArchive(note)} aria-label={note.archived ? 'Restore' : 'Archive'}>
                      {note.archived ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleting(note)} aria-label="Delete">
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Editor */}
      <Dialog open={editorOpen} onOpenChange={(o) => { if (!o) void handleSaveAndClose(); }}>
        <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              {editId ? 'Edit note' : 'New note'}
              {editId && (
                <span className="flex items-center gap-1 text-xs font-normal text-muted-foreground">
                  {saveState === 'saving' && <><Loader2 className="h-3 w-3 animate-spin" /> Saving...</>}
                  {saveState === 'saved' && <><Check className="h-3 w-3 text-success" /> Saved</>}
                  {saveState === 'dirty' && 'Unsaved changes'}
                </span>
              )}
            </DialogTitle>
            <DialogDescription>Your writing autosaves as you type.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              value={title}
              onChange={(e) => { setTitle(e.target.value); if (editId) setSaveState('dirty'); }}
              placeholder="Note title"
              className="border-0 bg-transparent px-0 text-lg font-semibold shadow-none focus-visible:ring-0"
              maxLength={120}
            />
            <Textarea
              value={content}
              onChange={(e) => { setContent(e.target.value); if (editId) setSaveState('dirty'); }}
              placeholder="Start writing... Markdown-friendly plain text."
              className="min-h-[220px] flex-1 resize-none"
            />
            <div className="flex flex-col gap-2 sm:flex-row">
              <select
                value={category || ''}
                onChange={(e) => { setCategory(e.target.value); if (editId) setSaveState('dirty'); }}
                className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm"
                aria-label="Category"
              >
                {NOTE_CATEGORIES.map((c) => <option key={c || 'none'} value={c}>{c || 'No category'}</option>)}
              </select>
              <Input
                value={tagsInput}
                onChange={(e) => { setTagsInput(e.target.value); if (editId) setSaveState('dirty'); }}
                placeholder="Tags, comma separated"
                className="flex-1"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            {!editId && <Button variant="outline" onClick={() => void createNow()}>Create note</Button>}
            <Button onClick={() => void handleSaveAndClose()} className="gap-1.5">
              <Pencil className="h-4 w-4" /> {editId ? 'Done' : 'Save & close'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete note?</DialogTitle>
            <DialogDescription>"{deleting?.title || 'Untitled'}" will be permanently removed.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeleting(null)} disabled={deleteBusy}>Cancel</Button>
            <Button variant="destructive" onClick={() => void handleDelete()} disabled={deleteBusy}>
              {deleteBusy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Trash2 className="mr-1 h-4 w-4" />} Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
