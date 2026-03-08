'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Check, Copy, Trash2, User } from 'lucide-react';
import { supabase } from '@/lib/supabase-client';

interface Member {
  user_id: string;
  email: string;
  role: 'owner' | 'editor' | 'viewer';
}

interface ShareDialogProps {
  workspaceId: string;
  members: Member[];
  onMembersChange: (members: Member[]) => void;
}

export function ShareDialog({ workspaceId, members, onMembersChange }: ShareDialogProps) {
  const [inviteEmail, setInviteEmail] = useState('');
  const [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;

    setLoading(true);
    try {
      // In a real app, you would send an invite email
      // For now, we'll just add the member if they exist
      setInviteEmail('');
    } catch (error) {
      console.error('Error inviting member:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveMember = async (userId: string) => {
    try {
      const { error } = await supabase
        .from('workspace_members')
        .delete()
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId);

      if (error) throw error;

      onMembersChange(members.filter((m) => m.user_id !== userId));
    } catch (error) {
      console.error('Error removing member:', error);
    }
  };

  const copyShareLink = () => {
    const shareLink = `${window.location.origin}/join?workspace=${workspaceId}`;
    navigator.clipboard.writeText(shareLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-foreground mb-3">Share Link</h3>
        <div className="flex gap-2">
          <Input
            readOnly
            value={`${window.location.origin}/join?workspace=${workspaceId}`}
            className="text-xs"
          />
          <Button
            onClick={copyShareLink}
            variant="outline"
            size="sm"
            className="flex-shrink-0"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-foreground mb-3">Members</h3>
        <div className="space-y-2 max-h-48 overflow-y-auto">
          {members.map((member) => (
            <div
              key={member.user_id}
              className="flex items-center justify-between p-2 rounded-lg bg-muted"
            >
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <User className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-foreground truncate">{member.email}</p>
                  <p className="text-xs text-muted-foreground capitalize">{member.role}</p>
                </div>
              </div>

              {member.role !== 'owner' && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="ml-2 flex-shrink-0">
                      ⋮
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => handleRemoveMember(member.user_id)}>
                      <Trash2 className="w-4 h-4 mr-2" />
                      Remove
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={handleInvite} className="space-y-2">
        <div className="flex gap-2">
          <Input
            type="email"
            placeholder="Invite by email..."
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            className="text-sm"
          />
          <Button
            type="submit"
            disabled={loading}
            variant="outline"
            size="sm"
            className="flex-shrink-0"
          >
            Invite
          </Button>
        </div>
      </form>
    </div>
  );
}
