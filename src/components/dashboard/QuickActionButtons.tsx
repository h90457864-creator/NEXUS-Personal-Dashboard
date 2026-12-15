import { useNavigate } from 'react-router-dom';
import { Plus, StickyNote, Target, Timer } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function AddTask() {
  const navigate = useNavigate();
  return (
    <Button size="sm" variant="default" className="gap-2" onClick={() => navigate('/tasks')}>
      <Plus className="h-4 w-4" />
      <span className="whitespace-nowrap">Add Task</span>
    </Button>
  );
}

export function AddNote() {
  const navigate = useNavigate();
  return (
    <Button size="sm" variant="outline" className="gap-2" onClick={() => navigate('/notes')}>
      <StickyNote className="h-4 w-4" />
      <span className="whitespace-nowrap">Add Note</span>
    </Button>
  );
}

export function CreateGoal() {
  const navigate = useNavigate();
  return (
    <Button size="sm" variant="outline" className="gap-2" onClick={() => navigate('/goals')}>
      <Target className="h-4 w-4" />
      <span className="whitespace-nowrap">Create Goal</span>
    </Button>
  );
}

export function StartFocus() {
  const navigate = useNavigate();
  return (
    <Button size="sm" variant="outline" className="gap-2" onClick={() => navigate('/focus')}>
      <Timer className="h-4 w-4" />
      <span className="whitespace-nowrap">Start Focus Session</span>
    </Button>
  );
}
