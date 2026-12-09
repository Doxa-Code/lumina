import { useState, useCallback } from 'react';
import { ChevronDown, Search, Plus, LogOut, Check, Building2, UserRound } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Notice } from '../ui/notice';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { useAuthStore } from '../../stores/authStore';
import { useProjectStore } from '../../stores/projectStore';
import { useNavigate } from 'react-router-dom';
import { trpc } from '../../lib/trpc';
import { ACCOUNT_PATH } from '../../lib/app-paths';
import { CommandPalette, useCommandPaletteShortcut } from '../support/command-palette';

export function Header() {
  const [searchOpen, setSearchOpen] = useState(false);
  const openSearch = useCallback(() => setSearchOpen(true), []);
  useCommandPaletteShortcut(openSearch);

  const { user, currentOrganization, organizations, setCurrentOrganization, setOrganizations, logout } = useAuthStore();
  const { currentProject, projects, setCurrentProject, setProjects } = useProjectStore();
  const navigate = useNavigate();
  const [isCreateProjectDialogOpen, setIsCreateProjectDialogOpen] = useState(false);
  const [isCreateOrgDialogOpen, setIsCreateOrgDialogOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newOrgName, setNewOrgName] = useState('');
  const [createProjectError, setCreateProjectError] = useState('');
  const [createOrgError, setCreateOrgError] = useState('');

  const utils = trpc.useUtils();

  const createProjectMutation = trpc.projects.create.useMutation({
    onSuccess: (newProject) => {
      // Update store immediately for instant UI feedback
      setProjects([...projects, newProject]);
      setCurrentProject(newProject);
      setIsCreateProjectDialogOpen(false);
      setNewProjectName('');
      setCreateProjectError('');
      // Invalidate queries to sync with server
      utils.projects.list.invalidate();
      utils.traces.invalidate();
      utils.logs.invalidate();
      utils.errors.invalidate();
      utils.metrics.invalidate();
    },
    onError: (err) => {
      setCreateProjectError(err.message);
    },
  });

  const createOrgMutation = trpc.organizations.create.useMutation({
    onSuccess: (result) => {
      const newOrg = { ...result.organization, role: 'OWNER' };
      // The Layout falls back to the first cached organization when the current one is not in the cache,
      // so the new one goes into the cache before it is selected.
      utils.organizations.list.setData(undefined, (cached) => [...(cached ?? []), newOrg]);
      // Update store immediately for instant UI feedback
      setOrganizations([...organizations, newOrg]);
      setCurrentOrganization(newOrg);
      setProjects([result.project]);
      setCurrentProject(result.project);
      setIsCreateOrgDialogOpen(false);
      setNewOrgName('');
      setCreateOrgError('');
      // Invalidate queries to sync with server
      utils.organizations.list.invalidate();
      utils.projects.list.invalidate();
    },
    onError: (err) => {
      setCreateOrgError(err.message);
    },
  });

  const handleCreateProject = () => {
    if (!currentOrganization || !newProjectName.trim()) return;
    setCreateProjectError('');
    createProjectMutation.mutate({
      organizationId: currentOrganization.id,
      name: newProjectName.trim(),
    });
  };

  const handleCreateOrganization = () => {
    if (!newOrgName.trim()) return;
    setCreateOrgError('');
    createOrgMutation.mutate({
      name: newOrgName.trim(),
    });
  };

  const handleProjectChange = (project: typeof currentProject) => {
    if (project && project.id !== currentProject?.id) {
      setCurrentProject(project);
      // Invalidate only project-related queries for better performance
      utils.traces.invalidate();
      utils.logs.invalidate();
      utils.errors.invalidate();
      utils.metrics.invalidate();
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b-2 bg-card px-4">
      <div className="flex min-w-0 items-center gap-2 overflow-hidden">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="shrink-0 gap-2" aria-label={`Organization: ${currentOrganization?.name ?? 'none selected'}`}>
              <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="hidden max-w-48 truncate text-xs text-muted-foreground sm:inline">
                {currentOrganization?.name || 'Select Organization'}
              </span>
              <ChevronDown className="hidden h-4 w-4 shrink-0 text-muted-foreground sm:block" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuLabel>Organizations</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {organizations.map((org) => (
              <DropdownMenuItem
                key={org.id}
                onClick={() => setCurrentOrganization(org)}
                className="flex items-center justify-between"
              >
                <span>{org.name}</span>
                {currentOrganization?.id === org.id && (
                  <Check className="h-4 w-4" />
                )}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => setIsCreateOrgDialogOpen(true)}
              className="flex items-center gap-2"
            >
              <Building2 className="h-4 w-4" />
              <span>New Organization</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {currentProject && (
          <>
            <span className="hidden text-lg text-border sm:inline" aria-hidden>/</span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="min-w-0 gap-2" aria-label={`Project: ${currentProject.name}`}>
                  <span className="hidden h-2 w-2 shrink-0 bg-primary sm:block" aria-hidden />
                  <span className="max-w-24 truncate text-sm sm:max-w-56">{currentProject.name}</span>
                  <ChevronDown className="h-4 w-4 shrink-0" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                <DropdownMenuLabel>Projects</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {projects.map((project) => (
                  <DropdownMenuItem
                    key={project.id}
                    onClick={() => handleProjectChange(project)}
                    className="flex items-center justify-between"
                  >
                    <span>{project.name}</span>
                    {currentProject?.id === project.id && (
                      <Check className="h-4 w-4" />
                    )}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => setIsCreateProjectDialogOpen(true)}
                  className="flex items-center gap-2"
                >
                  <Plus className="h-4 w-4" />
                  <span>New Project</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <button
          type="button"
          onClick={openSearch}
          aria-label="Search Tracklime"
          className="relative flex h-10 w-10 items-center justify-center whitespace-nowrap border-2 border-input bg-background text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground md:w-72 md:justify-start md:pl-9 md:pr-14 md:text-left"
        >
          <Search className="h-4 w-4 md:absolute md:left-3 md:top-1/2 md:-translate-y-1/2" aria-hidden />
          <span className="hidden min-w-0 truncate md:block">Search Tracklime</span>
          <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 select-none items-center border border-border bg-muted px-1.5 py-0.5 text-xs text-muted-foreground md:inline-flex">
            ⌘K
          </kbd>
        </button>
        <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />

        <Button size="sm" className="hidden gap-2 sm:inline-flex" onClick={() => navigate('/queries')}>
          <Plus className="h-4 w-4" aria-hidden />
          New query
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="rounded-full" aria-label="Account menu">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-medium">
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <p className="truncate text-sm font-medium">{user?.name}</p>
              <p className="truncate text-xs normal-case text-muted-foreground">{user?.email}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate(ACCOUNT_PATH)} className="flex items-center gap-2">
              <UserRound className="h-4 w-4" />
              <span>Account</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleLogout} className="flex items-center gap-2">
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={isCreateProjectDialogOpen} onOpenChange={setIsCreateProjectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Project</DialogTitle>
            <DialogDescription>
              Add a new project to your organization to organize your telemetry data.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {createProjectError && <Notice tone="error">{createProjectError}</Notice>}
            <div className="space-y-2">
              <Label htmlFor="project-name">Project Name</Label>
              <Input
                id="project-name"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                placeholder="e.g., my-api, ecommerce-backend"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateProjectDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreateProject}
              disabled={!newProjectName.trim() || createProjectMutation.isPending}
            >
              {createProjectMutation.isPending ? 'Creating...' : 'Create Project'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isCreateOrgDialogOpen} onOpenChange={setIsCreateOrgDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Organization</DialogTitle>
            <DialogDescription>
              Create a new organization to manage separate teams, projects, and billing.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {createOrgError && <Notice tone="error">{createOrgError}</Notice>}
            <div className="space-y-2">
              <Label htmlFor="org-name">Organization Name</Label>
              <Input
                id="org-name"
                value={newOrgName}
                onChange={(e) => setNewOrgName(e.target.value)}
                placeholder="e.g., Acme Inc, My Team"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOrgDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreateOrganization}
              disabled={!newOrgName.trim() || createOrgMutation.isPending}
            >
              {createOrgMutation.isPending ? 'Creating...' : 'Create Organization'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  );
}
