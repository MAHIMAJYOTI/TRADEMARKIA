'use client';

import { useEffect } from 'react';
import { useAuth } from '@/components/auth-provider';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Grid, Users, Lock, Zap } from 'lucide-react';

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.push('/dashboard');
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-border border-t-accent animate-spin mx-auto mb-4"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border sticky top-0 z-20 bg-base">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-foreground"><rect width="18" height="18" x="3" y="3" rx="0" ry="0" /><path d="M3 9h18" /><path d="M9 21V9" /></svg>
            <h1 className="text-2xl font-serif text-foreground">Sheetsync</h1>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/auth/login">
              <Button variant="ghost" className="text-foreground hover:text-accent font-mono rounded-none">
                Sign In
              </Button>
            </Link>
            <Link href="/auth/signup">
              <Button className="bg-accent hover:bg-accent/90 text-white font-mono rounded-none transition-transform active:scale-95 shadow-sharp">
                Get Started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-6 py-20 text-center relative z-10">
        <h2 className="text-5xl md:text-6xl font-serif text-foreground mb-6 text-balance">
          Collaborative Spreadsheets Made Simple
        </h2>
        <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-8 font-sans">
          Real-time task management with team collaboration. Create, share, and manage spreadsheets together with instant synchronization.
        </p>
        <Link href="/auth/signup">
          <Button size="lg" className="bg-accent hover:bg-accent/90 text-white font-mono rounded-none transition-transform active:scale-95 shadow-sharp text-lg px-8">
            Start Free Today
          </Button>
        </Link>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <h3 className="text-3xl font-serif text-foreground mb-12 text-center">Features</h3>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: Grid,
              title: 'Spreadsheet Grid',
              description: 'Familiar spreadsheet interface for task management and data entry',
            },
            {
              icon: Users,
              title: 'Real-time Collaboration',
              description: 'See team members working together with live cursor tracking',
            },
            {
              icon: Lock,
              title: 'Secure Workspaces',
              description: 'Control access with role-based permissions for your team',
            },
            {
              icon: Zap,
              title: 'Instant Sync',
              description: 'All changes synchronized instantly across all connected users',
            },
          ].map((feature) => {
            const Icon = feature.icon;
            return (
              <div key={feature.title} className="p-6 border border-border bg-surface hover:border-accent transition-colors rounded-none shadow-sharp hover:shadow-sharp-hover hover:-translate-y-0.5 transform duration-150">
                <Icon className="w-8 h-8 text-accent mb-4" />
                <h4 className="font-serif text-xl text-foreground mb-2">{feature.title}</h4>
                <p className="text-sm text-muted-foreground font-sans">{feature.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-6xl mx-auto px-6 py-20 text-center">
        <div className="border border-border bg-surface p-12 shadow-sharp rounded-none">
          <h3 className="text-3xl font-serif text-foreground mb-4">Ready to get started?</h3>
          <p className="text-muted-foreground mb-8 text-lg font-sans">
            Join teams using Sheetsync for collaborative task management.
          </p>
          <Link href="/auth/signup">
            <Button size="lg" className="bg-accent hover:bg-accent/90 text-white font-mono rounded-none transition-transform active:scale-95 shadow-sharp text-lg px-8">
              Sign Up Free
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card py-8">
        <div className="max-w-6xl mx-auto px-6 text-center text-muted-foreground text-sm">
          <p>&copy; 2026 Sheetsync. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
