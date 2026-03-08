'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError) {
      setError(signInError.message);
      setLoading(false);
      return;
    }

    router.push('/dashboard');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-base p-4">
      <div className="w-full max-w-md bg-surface border border-border shadow-sharp rounded-none p-8 space-y-8">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-3xl font-serif text-foreground">Sheetsync</h1>
          <p className="text-muted text-sm mt-3">Log in to collaborate on tasks</p>
        </div>

        {/* Form */}
        <form onSubmit={handleLogin} className="space-y-6">
          <div className="space-y-2 relative">
            <label className="block text-xs font-mono text-muted uppercase tracking-wider">
              Email Address
            </label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              className="w-full bg-transparent border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-accent font-mono text-sm transition-colors"
            />
          </div>

          <div className="space-y-2 relative">
            <label className="block text-xs font-mono text-muted uppercase tracking-wider">
              Password
            </label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="w-full bg-transparent border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-accent font-mono text-sm transition-colors opacity-100"
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-sm text-red-600 rounded-none font-mono">
              {error}
            </div>
          )}

          <Button
            type="submit"
            disabled={loading}
            className="w-full bg-accent hover:bg-[#a52c14] text-white rounded-none shadow-sharp hover:shadow-sharp-hover transition-all active:scale-[0.98] font-mono"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        {/* Footer */}
        <div className="text-center text-sm text-muted">
          Don't have an account?{' '}
          <Link href="/auth/signup" className="text-accent hover:text-[#a52c14] hover:underline font-mono ml-1">
            Sign up
          </Link>
        </div>
      </div>
    </div>
  );
}
