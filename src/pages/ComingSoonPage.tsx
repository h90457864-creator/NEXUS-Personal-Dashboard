import { Link } from 'react-router-dom';
import { ArrowLeft, type LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';

interface ComingSoonPageProps {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  features: string[];
}

export function ComingSoonPage({ title, subtitle, icon: Icon, features }: ComingSoonPageProps) {
  const { profile } = useAuth();

  return (
    <Card className="glass border-none">
      <CardContent className="flex flex-col items-center px-6 py-16 text-center">
        <div className="relative">
          <div className="absolute inset-0 rounded-3xl bg-primary/20 blur-2xl" />
          <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-primary to-secondary">
            <Icon className="h-9 w-9 text-white" />
          </div>
        </div>

        <h2 className="mt-6 text-2xl font-bold tracking-tight">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
        <Badge className="mt-4 gap-1.5 bg-warning/15 text-warning hover:bg-warning/20" variant="secondary">
          Coming Soon
        </Badge>

        <div className="mt-8 grid w-full max-w-md gap-2.5 text-left">
          {features.map((feature) => (
            <div
              key={feature}
              className="flex items-center gap-3 rounded-xl border border-border/70 bg-card/50 px-4 py-3"
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span className="text-sm text-muted-foreground">{feature}</span>
            </div>
          ))}
        </div>

        <p className="mt-8 max-w-sm text-xs text-muted-foreground">
          {profile?.display_name ? `${profile.display_name}, this ` : 'This '}module is part of the NEXUS
          roadmap and will unlock in an upcoming phase.
        </p>

        <Button asChild variant="outline" className="mt-6">
          <Link to="/">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Overview
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
