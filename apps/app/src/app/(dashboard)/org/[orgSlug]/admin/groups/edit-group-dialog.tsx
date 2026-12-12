"use client";

import { useParams } from "next/navigation";

import { useState, useTransition } from "react";
import { Button } from "@propsto/ui/atoms/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@propsto/ui/atoms/dialog";
import { Input } from "@propsto/ui/atoms/input";
import { Label } from "@propsto/ui/atoms/label";
import { Checkbox } from "@propsto/ui/atoms/checkbox";
import { Textarea } from "@propsto/ui/atoms/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@propsto/ui/atoms/select";
import { updateGroupAction } from "./actions";
import { toast } from "@propsto/ui/atoms/sonner";
import type { GroupWithMembers } from "@propsto/data/repos";
import type { ProfileVisibility } from "@prisma/client";

interface GroupOption {
  id: string;
  name: string;
  parentGroupId: string | null;
  isProject: boolean;
  allowExternalFeedback: boolean;
}

interface EditGroupDialogProps {
  group: GroupWithMembers;
  allGroups: GroupOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditGroupDialog({
  group,
  allGroups,
  open,
  onOpenChange,
}: EditGroupDialogProps): React.ReactNode {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(
    (group as { description?: string | null }).description ?? "",
  );
  const [visibility, setVisibility] = useState<ProfileVisibility>(
    ((group as { visibility?: ProfileVisibility })
      .visibility as ProfileVisibility) ?? "ORGANIZATION",
  );
  const [parentGroupId, setParentGroupId] = useState<string | null>(
    group.parent?.id ?? null,
  );
  const [isProject, setIsProject] = useState(group.isProject);
  const [isPending, startTransition] = useTransition();
  const [allowExternalFeedback, setAllowExternalFeedback] = useState(
    group.allowExternalFeedback,
  );
  const parent = allGroups.find(g => g.id === parentGroupId);
  const parentIsProject = parent?.isProject ?? false;
  const parentAllowsExternal = parent?.allowExternalFeedback ?? false;

  // Filter out groups that:
  // 1. Already have a parent (can't nest more than 2 levels)
  // 2. Are the current group itself
  // 3. Are children of the current group (would create circular reference)
  const hasChildren = group._count.children > 0;
  const topLevelGroups = allGroups.filter(
    g => !g.parentGroupId && g.id !== group.id,
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toast.error("Group name is required");
      return;
    }

    startTransition(async () => {
      const result = await updateGroupAction(orgSlug, group.id, {
        name: name.trim(),
        description: description.trim() || undefined,
        visibility,
        isProject,
        // Only a client or project can open itself to outside feedback
        allowExternalFeedback:
          (isProject || parentIsProject) && allowExternalFeedback,
        parentGroupId: parentGroupId,
      });

      if (result.success) {
        toast.success(`"${name}" has been updated.`);
        onOpenChange(false);
      } else {
        toast.error(result.error ?? "Failed to update group");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Edit Group</DialogTitle>
            <DialogDescription>
              Update the group name. Slug cannot be changed.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="edit-name">Name</Label>
              <Input
                id="edit-name"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g., Marketing Team"
                disabled={isPending}
              />
            </div>
            <div className="grid gap-2">
              <Label>Slug</Label>
              <div className="flex items-center gap-2 px-3 py-2 bg-muted rounded-md">
                <span className="text-sm text-muted-foreground">@</span>
                <span className="text-sm">{group.slug.slug}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Slugs cannot be changed after creation
              </p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Optional description for the group page"
                disabled={isPending}
                rows={2}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-visibility">Visibility</Label>
              <Select
                value={visibility}
                onValueChange={v => setVisibility(v as ProfileVisibility)}
                disabled={isPending}
              >
                <SelectTrigger id="edit-visibility">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ORGANIZATION">
                    Organization Only
                  </SelectItem>
                  <SelectItem value="PUBLIC">Public</SelectItem>
                  <SelectItem value="PRIVATE">Private</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Who can view this group&apos;s page
              </p>
            </div>
            {!hasChildren && topLevelGroups.length > 0 && (
              <div className="grid gap-2">
                <Label htmlFor="parentGroup">Parent Group</Label>
                <Select
                  value={parentGroupId ?? "none"}
                  onValueChange={value =>
                    setParentGroupId(value === "none" ? null : value)
                  }
                  disabled={isPending}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a parent group" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None (top-level group)</SelectItem>
                    {topLevelGroups.map(g => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Move this group under another group
                </p>
              </div>
            )}
            {hasChildren && (
              <div className="grid gap-2">
                <Label>Parent Group</Label>
                <p className="text-sm text-muted-foreground">
                  This group has subgroups and cannot be moved under another
                  group.
                </p>
              </div>
            )}
            <div className="flex items-start gap-2">
              <Checkbox
                id="edit-is-project"
                checked={isProject || parentIsProject}
                onCheckedChange={v => setIsProject(v === true)}
                disabled={isPending || parentIsProject}
              />
              <div className="grid gap-1">
                <Label htmlFor="edit-is-project">Client or project</Label>
                <p className="text-xs text-muted-foreground">
                  {parentIsProject
                    ? "Follows its parent group, which is marked."
                    : "Client work rather than an internal team. Its subgroups count as its projects."}
                </p>
              </div>
            </div>
            {(isProject || parentIsProject) && (
              <div className="flex items-start gap-2">
                <Checkbox
                  id="edit-allow-external"
                  checked={allowExternalFeedback || parentAllowsExternal}
                  onCheckedChange={v => setAllowExternalFeedback(v === true)}
                  disabled={isPending || parentAllowsExternal}
                />
                <div className="grid gap-1">
                  <Label htmlFor="edit-allow-external">
                    Clients can give feedback to its people
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {parentAllowsExternal
                      ? "Follows its parent group, which allows it."
                      : "People outside the organization, signed in to props.to, can write to the members of this group and its subgroups. An admin approves each one first."}
                  </p>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
