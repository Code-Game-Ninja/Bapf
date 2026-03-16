"use client";

import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";

import { addTimelineEntry } from "@/lib/services/lead.service";
import { useAuth } from "@/lib/context/auth-context";
import { invalidateLeads } from "@/lib/hooks/use-leads";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface LeadAddNoteProps {
  leadId: string;
  onSuccess?: () => void;
}

export function LeadAddNote({ leadId, onSuccess }: LeadAddNoteProps) {
  const { user } = useAuth();
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    if (!note.trim() || !user) return;
    setSaving(true);
    try {
      await addTimelineEntry(
        leadId,
        "note_added",
        note.trim(),
        user.id,
        user.name
      );
      toast.success("Note added");
      setNote("");
      invalidateLeads();
      onSuccess?.();
    } catch {
      toast.error("Failed to add note");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-card border border-border rounded-xl p-4">
      <h3 className="font-cabin font-bold uppercase tracking-wider text-sm text-foreground mb-3">
        Add Note
      </h3>
      <Textarea
        placeholder="Write a note about this lead..."
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={3}
        className="mb-3"
      />
      <div className="flex justify-end">
        <Button
          size="sm"
          onClick={handleSubmit}
          disabled={saving || !note.trim()}
          className="gap-2"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          Add Note
        </Button>
      </div>
    </div>
  );
}
