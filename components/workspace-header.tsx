'use client';

import { ReactNode } from 'react';
import { useAuth } from '@/components/auth-provider';
import { Button } from '@/components/ui/button';
import { LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface WorkspaceHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

export function WorkspaceHeader({ title, subtitle, actions }: WorkspaceHeaderProps) {
  const { signOut } = useAuth();
  const router = useRouter();

  const handleSignOut = async () => {
    await signOut();
    router.push('/auth/login');
  };

  return (
    <header className="border-b border-white/10 bg-transparent sticky top-0 z-20">
      <div className="flex flex-col">
        <div className="px-6 py-3 flex items-center justify-between border-b border-border">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-serif text-white hover:underline cursor-text transition-all underline-offset-4 decoration-white/20">
              {title}
            </h1>
            <div className="flex items-center gap-1.5 opacity-80 mt-1">
              {/* Fake save state logic styled to prompt spec */}
              <div className="w-1.5 h-1.5 rounded-full bg-[#2D6A4F] transition-all duration-200"></div>
              <span className="text-[11px] font-mono text-muted-foreground transition-all duration-200">saved</span>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="flex items-center gap-4">
              {actions}
            </div>

            <div className="h-4 w-px bg-white/10"></div>

            <Button
              onClick={handleSignOut}
              variant="ghost"
              size="sm"
              className="text-white/60 hover:text-white hover:bg-white/10 px-2 font-mono text-xs rounded-lg transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 mr-1.5" />
              Sign out
            </Button>
          </div>
        </div>

        {/* Fake toolbar matching ASCII prompt */}
        <div className="px-6 py-1.5 flex items-center gap-4 bg-transparent flex-wrap min-h-[40px]">
          <div className="flex items-center space-x-1 text-xs font-mono text-white/70 mr-4">
            <button className="px-2.5 py-1 hover:bg-white/10 hover:text-white transition-colors rounded-md border border-transparent hover:border-white/10">File</button>
            <button className="px-2.5 py-1 hover:bg-white/10 hover:text-white transition-colors rounded-md border border-transparent hover:border-white/10">Edit</button>
            <button className="px-2.5 py-1 hover:bg-white/10 hover:text-white transition-colors rounded-md border border-transparent hover:border-white/10">View</button>
            <button className="px-2.5 py-1 hover:bg-white/10 hover:text-white transition-colors rounded-md border border-transparent hover:border-white/10">Insert</button>
            <button className="px-2.5 py-1 hover:bg-white/10 hover:text-white transition-colors rounded-md border border-transparent hover:border-white/10">Format</button>
            <button className="px-2.5 py-1 hover:bg-white/10 hover:text-white transition-colors rounded-md border border-transparent hover:border-white/10">Data</button>
          </div>

          <div className="h-4 w-px bg-white/10"></div>

          <div className="flex items-center gap-1">
            <button className="w-7 h-7 flex items-center justify-center font-mono font-bold hover:bg-white/10 rounded-md border border-transparent hover:border-white/10 text-white">B</button>
            <button className="w-7 h-7 flex items-center justify-center font-mono italic hover:bg-white/10 rounded-md border border-transparent hover:border-white/10 text-white">I</button>
            <button className="w-7 h-7 flex items-center justify-center font-mono underline hover:bg-white/10 rounded-md border border-transparent hover:border-white/10 text-white">U</button>
          </div>

          <div className="h-4 w-px bg-white/10"></div>

          <div className="flex items-center gap-1.5">
            <div className="w-4 h-4 bg-white cursor-pointer border-none rounded-full"></div>
            <div className="w-4 h-4 bg-transparent border border-white/30 cursor-pointer rounded-full hover:bg-white/10 transition-colors"></div>
            <div className="w-4 h-4 bg-accent cursor-pointer border-none rounded-full shadow-[0_0_10px_var(--accent)]"></div>
            <div className="w-4 h-4 bg-accent-secondary cursor-pointer border-none rounded-full shadow-[0_0_10px_var(--accent-secondary)]"></div>
          </div>
        </div>
      </div>
    </header>
  );
}
