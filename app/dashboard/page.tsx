'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth-provider';
import { supabase } from '@/lib/supabase-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useRouter } from 'next/navigation';
import { Plus, LogOut, Grid, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import Tilt from 'react-parallax-tilt';

interface Workspace {
  id: string;
  name: string;
  slug: string;
  created_at: string;
}

interface Spreadsheet {
  id: string;
  name: string;
  workspace_id: string;
  created_at: string;
}

export default function DashboardPage() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [spreadsheets, setSpreadsheets] = useState<Spreadsheet[]>([]);
  const [activeWorkspace, setActiveWorkspace] = useState<Workspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [newSpreadsheetName, setNewSpreadsheetName] = useState('');
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);
  const [creatingSpreadsheet, setCreatingSpreadsheet] = useState(false);

  useEffect(() => {
    if (!user) {
      router.push('/auth/login');
      return;
    }
    loadWorkspaces();
  }, [user, router]);

  const loadWorkspaces = async () => {
    try {
      // Get workspaces where user is a member
      const { data: memberData } = await supabase
        .from('workspace_members')
        .select('workspace_id')
        .eq('user_id', user?.id);

      const workspaceIds = memberData?.map((m) => m.workspace_id) || [];

      if (workspaceIds.length === 0) {
        setLoading(false);
        return;
      }

      const { data: workspaceData } = await supabase
        .from('workspaces')
        .select('*')
        .in('id', workspaceIds);

      setWorkspaces(workspaceData || []);

      if (workspaceData && workspaceData.length > 0) {
        setActiveWorkspace(workspaceData[0]);
        loadSpreadsheets(workspaceData[0].id);
      }
    } catch (error) {
      console.error('Error loading workspaces:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadSpreadsheets = async (workspaceId: string) => {
    try {
      const { data } = await supabase
        .from('spreadsheets')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: false });

      setSpreadsheets(data || []);
    } catch (error) {
      console.error('Error loading spreadsheets:', error);
    }
  };

  const createWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkspaceName.trim()) return;

    setCreatingWorkspace(true);
    try {
      const { data: workspace, error: workspaceError } = await supabase
        .from('workspaces')
        .insert({
          name: newWorkspaceName,
          slug: newWorkspaceName.toLowerCase().replace(/\s+/g, '-'),
          created_by: user?.id,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (workspaceError) throw workspaceError;

      // Add user as owner
      const { error: memberError } = await supabase.from('workspace_members').insert({
        workspace_id: workspace.id,
        user_id: user?.id,
        role: 'owner',
        joined_at: new Date().toISOString(),
      } as any);

      if (memberError) throw memberError;

      setWorkspaces([...workspaces, workspace]);
      setActiveWorkspace(workspace);
      setNewWorkspaceName('');
      loadSpreadsheets(workspace.id);
    } catch (error) {
      console.error('Error creating workspace:', JSON.stringify(error, Object.getOwnPropertyNames(error), 2));
    } finally {
      setCreatingWorkspace(false);
    }
  };

  const createSpreadsheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace || !newSpreadsheetName.trim()) return;

    setCreatingSpreadsheet(true);
    try {
      const { data: spreadsheet, error } = await supabase
        .from('spreadsheets')
        .insert({
          workspace_id: activeWorkspace.id,
          name: newSpreadsheetName,
          created_by: user?.id,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) throw error;

      // Create initial rows and cells
      for (let i = 0; i < 5; i++) {
        const { data: row } = await supabase
          .from('rows')
          .insert({
            spreadsheet_id: spreadsheet.id,
            row_index: i,
            created_at: new Date().toISOString(),
          })
          .select()
          .single();

        if (row) {
          const columns = ['Task', 'Status', 'Priority', 'Assignee', 'Due Date'];
          const colTypes = ['text', 'status', 'priority', 'assignee', 'date'];
          for (let j = 0; j < columns.length; j++) {
            await supabase.from('cells').insert({
              row_id: row.id,
              spreadsheet_id: spreadsheet.id,
              column_key: columns[j].toLowerCase().replace(/\s+/g, '_'),
              column_name: columns[j],
              column_type: colTypes[j],
              value: null,
              last_modified_by: user?.id,
              last_modified_at: new Date().toISOString(),
            } as any);
          }
        }
      }

      setSpreadsheets([spreadsheet, ...spreadsheets]);
      setNewSpreadsheetName('');
    } catch (error) {
      console.error('Error creating spreadsheet:', error);
    } finally {
      setCreatingSpreadsheet(false);
    }
  };

  const deleteSpreadsheet = async (id: string) => {
    try {
      const { data: rows } = await supabase.from('rows').select('id').eq('spreadsheet_id', id);
      if (rows) {
        const rowIds = rows.map((r) => r.id);
        if (rowIds.length > 0) {
          await supabase.from('cells').delete().in('row_id', rowIds);
        }
        await supabase.from('rows').delete().eq('spreadsheet_id', id);
      }
      await supabase.from('spreadsheets').delete().eq('id', id);
      setSpreadsheets(spreadsheets.filter((s) => s.id !== id));
    } catch (error) {
      console.error('Error deleting spreadsheet:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-border border-t-accent animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading workspaces...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen aurora-bg">
      {/* Header */}
      <header className="border-b border-border bg-header z-20">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white"><rect width="18" height="18" x="3" y="3" rx="0" ry="0" /><path d="M3 9h18" /><path d="M9 21V9" /></svg>
            <h1 className="text-2xl font-serif text-white">Sheetsync</h1>
          </div>

          <Button
            onClick={async () => {
              await signOut();
              router.push('/auth/login');
            }}
            variant="ghost"
            className="text-muted-foreground hover:text-white font-mono rounded-none"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-10">
        {workspaces.length === 0 ? (
          <div className="text-center py-24 flex flex-col items-center">
            <div className="w-24 h-24 border border-border bg-surface mb-8 grid grid-cols-6 grid-rows-6 opacity-30 shadow-sharp">
              {Array.from({ length: 36 }).map((_, i) => (
                <div key={i} className="border-b border-r border-border" />
              ))}
            </div>
            <h2 className="text-3xl font-serif text-foreground mb-3">No workspaces yet</h2>
            <p className="text-muted-foreground mb-8 font-sans">Create your first workspace to get started</p>

            <form onSubmit={createWorkspace} className="max-w-md mx-auto space-y-4 flex gap-2">
              <Input
                value={newWorkspaceName}
                onChange={(e) => setNewWorkspaceName(e.target.value)}
                placeholder="Workspace name..."
                className="flex-1 font-mono rounded-none border-border shadow-sharp focus-visible:ring-accent-secondary bg-surface"
              />
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Button
                  type="submit"
                  disabled={creatingWorkspace}
                  className="bg-accent hover:bg-accent/90 text-white rounded-xl shadow-lg w-12 px-0"
                >
                  <Plus className="w-5 h-5" />
                </Button>
              </motion.div>
            </form>
          </div>
        ) : (
          <div className="space-y-12">
            {/* Workspace Selector */}
            <div>
              <div className="flex items-end justify-between mb-8 pb-4 border-b border-border">
                <div>
                  <h2 className="text-4xl font-serif text-foreground mb-2">Your Documents</h2>
                  <p className="text-xs text-muted-foreground font-mono uppercase tracking-wider">
                    {new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).format(new Date())}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                {workspaces.map((workspace) => (
                  <Button
                    key={workspace.id}
                    onClick={() => {
                      setActiveWorkspace(workspace);
                      loadSpreadsheets(workspace.id);
                    }}
                    variant={activeWorkspace?.id === workspace.id ? 'default' : 'outline'}
                    className={
                      activeWorkspace?.id === workspace.id
                        ? 'bg-header text-white font-mono rounded-none shadow-sharp border-header hover:bg-header'
                        : 'font-mono rounded-none shadow-sharp bg-surface border-border text-foreground hover:bg-surface hover:-translate-y-0.5 transition-transform'
                    }
                  >
                    {workspace.name}
                  </Button>
                ))}

                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <Button
                    onClick={() => {
                      setNewWorkspaceName('');
                      // Show form for new workspace
                    }}
                    variant="outline"
                    className="text-accent hover:text-accent-secondary font-mono rounded-xl shadow-lg glass-panel hover:border-accent-secondary transition-all"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    New Workspace
                  </Button>
                </motion.div>
              </div>
            </div>

            {/* Spreadsheets */}
            {activeWorkspace && (
              <div>
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-serif text-foreground">
                    Spreadsheets in {activeWorkspace.name}
                  </h3>

                  <form onSubmit={createSpreadsheet} className="flex gap-2">
                    <Input
                      value={newSpreadsheetName}
                      onChange={(e) => setNewSpreadsheetName(e.target.value)}
                      placeholder="New doc name..."
                      className="w-48 font-mono rounded-none border-border shadow-sharp focus-visible:ring-accent-secondary bg-surface text-sm"
                    />
                    <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                      <Button
                        type="submit"
                        disabled={creatingSpreadsheet}
                        className="bg-accent hover:bg-accent/90 text-white font-mono rounded-xl shadow-lg"
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        New Spreadsheet
                      </Button>
                    </motion.div>
                  </form>
                </div>

                {spreadsheets.length === 0 ? (
                  <div className="text-center py-20 border border-border bg-surface shadow-sharp flex flex-col items-center">
                    <div className="w-16 h-16 border border-border bg-base mb-6 grid grid-cols-4 grid-rows-4 opacity-40">
                      {Array.from({ length: 16 }).map((_, i) => (
                        <div key={i} className="border-b border-r border-border" />
                      ))}
                    </div>
                    <p className="text-muted-foreground font-sans">No spreadsheets yet in this workspace</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {spreadsheets.map((s) => (
                      <Tilt
                        key={s.id}
                        tiltMaxAngleX={5}
                        tiltMaxAngleY={5}
                        glareEnable={true}
                        glareMaxOpacity={0.15}
                        className="h-full"
                      >
                        <Link
                          href={`/editor?id=${s.id}`}
                          className="block h-full"
                        >
                          <div className="p-5 glass-panel rounded-2xl hover:shadow-[0_8px_30px_rgb(0,0,0,0.12)] hover:-translate-y-1 transition-all cursor-pointer group h-full flex flex-col justify-between overflow-hidden relative">
                            <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                            <div className="relative z-10">
                              <div className="flex items-start justify-between mb-4">
                                <h3 className="font-sans text-xl font-medium text-white group-hover:text-accent transition-colors truncate pr-4">
                                  {s.name}
                                </h3>
                                <button
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    deleteSpreadsheet(s.id);
                                  }}
                                  className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-[#FF3366]/20 text-muted-foreground hover:text-[#FF3366] transition-all rounded-full"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                            <div className="flex items-center justify-between mt-auto pt-4 border-t border-white/10 relative z-10">
                              <p className="text-[11px] font-mono text-muted-foreground">
                                {new Date(s.created_at).toLocaleDateString()}
                              </p>

                              <div className="flex -space-x-2">
                                <div className="w-6 h-6 rounded-full border border-surface bg-accent text-white flex items-center justify-center text-[9px] font-mono shadow-sm">
                                  TS
                                </div>
                                <div className="w-6 h-6 rounded-full border border-surface bg-accent-secondary text-white flex items-center justify-center text-[9px] font-mono shadow-sm">
                                  JD
                                </div>
                              </div>
                            </div>
                          </div>
                        </Link>
                      </Tilt>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
