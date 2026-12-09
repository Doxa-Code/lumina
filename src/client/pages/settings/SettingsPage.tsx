import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Settings, Key, Users, Bell, Shield, Database, Trash2, Save, AlertTriangle, LifeBuoy, PlugZap } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { ChoiceSelect, type Choice } from '../../components/ui/choice-select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { trpc } from '../../lib/trpc';
import { CONNECTED_APPS_PATH, HELPDESK_SETTINGS_PATH, OVERVIEW_PATH } from '../../lib/app-paths';
import { useProjectStore } from '../../stores/projectStore';
import { useAuthStore } from '../../stores/authStore';
import { projectAfterDeletion } from '../../lib/project-after-deletion';
import { PageHeader } from '../../components/ui/page-header';

type ProjectEnvironment = 'production' | 'staging' | 'development';

const ENVIRONMENT_CHOICES: ReadonlyArray<Choice<ProjectEnvironment>> = [
  { value: 'production', label: 'Production' },
  { value: 'staging', label: 'Staging' },
  { value: 'development', label: 'Development' },
];

/** The project's environment when it is one of the choices; production otherwise. */
function environmentOf(value: string | undefined): ProjectEnvironment {
  return ENVIRONMENT_CHOICES.find((choice) => choice.value === value)?.value ?? 'production';
}

const settingsSections = [
  {
    id: 'general',
    name: 'General',
    description: 'Basic project settings',
    icon: Settings,
  },
  {
    id: 'api-keys',
    name: 'API Keys',
    description: 'Manage API keys for data ingestion',
    icon: Key,
    href: '/settings/api-keys',
  },
  {
    id: 'team',
    name: 'Team Members',
    description: 'Manage team access and permissions',
    icon: Users,
    href: '/settings/team',
  },
  {
    id: 'alerts',
    name: 'Alerts & Notifications',
    description: 'Configure alerting and notification channels',
    icon: Bell,
    href: '/alerts',
  },
  {
    id: 'helpdesk',
    name: 'Help desk',
    description: 'Send error groups to your help desk as tickets',
    icon: LifeBuoy,
    href: HELPDESK_SETTINGS_PATH,
  },
  {
    id: 'connected-apps',
    name: 'Connected apps',
    description: 'Connect Claude or your IDE to Tracklime through MCP',
    icon: PlugZap,
    href: CONNECTED_APPS_PATH,
  },
  {
    id: 'retention',
    name: 'Data Retention',
    description: 'Configure data retention policies',
    icon: Database,
    href: '/settings/retention',
  },
  {
    id: 'security',
    name: 'Security',
    description: 'Security and compliance settings',
    icon: Shield,
    href: '/settings/security',
  },
];

export function SettingsPage() {
  const projectId = useProjectStore((state) => state.currentProject?.id);

  // A new form for each project, so it starts from the project it shows.
  return <ProjectSettings key={projectId ?? 'no-project'} />;
}

function ProjectSettings() {
  const navigate = useNavigate();
  const { currentProject, projects, setCurrentProject, setProjects, clearProject } = useProjectStore();
  const organizationId = useAuthStore((state) => state.currentOrganization?.id);
  const [projectName, setProjectName] = useState(currentProject?.name || '');
  const [environment, setEnvironment] = useState<ProjectEnvironment>(environmentOf(currentProject?.environment));
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');

  const utils = trpc.useUtils();

  // Update project mutation
  const updateProjectMutation = trpc.projects.update.useMutation({
    onSuccess: (updated) => {
      // Update the project store with new values
      if (currentProject) {
        setCurrentProject({
          ...currentProject,
          name: updated.name,
          environment: updated.environment,
          retentionDays: updated.retentionDays,
        });
      }
      utils.projects.list.invalidate();
    },
  });

  // Delete project mutation
  const deleteProjectMutation = trpc.projects.delete.useMutation({
    onSuccess: ({ createdProject }, { projectId }) => {
      const remaining = projects.filter((p) => p.id !== projectId);
      // The next project of the list, or the Production the server created when the deleted one was the last.
      const next = projectAfterDeletion(projects, projectId) ?? createdProject;
      const nextProjects = createdProject ? [...remaining, createdProject] : remaining;

      // The Layout selects from the cached list, so the deleted project leaves the cache before anything else.
      if (organizationId) {
        utils.projects.list.setData({ organizationId }, (cached) =>
          cached && [...cached.filter((p) => p.id !== projectId), ...(createdProject ? [createdProject] : [])]
        );
      }
      setProjects(nextProjects);
      if (next) setCurrentProject(next);
      else clearProject();

      setDeleteDialogOpen(false);
      utils.projects.list.invalidate();
      utils.traces.invalidate();
      utils.logs.invalidate();
      utils.errors.invalidate();
      utils.metrics.invalidate();
      navigate(OVERVIEW_PATH);
    },
  });

  const handleSave = () => {
    if (!currentProject) return;
    updateProjectMutation.mutate({
      projectId: currentProject.id,
      name: projectName,
      environment,
    });
  };

  const handleDeleteProject = () => {
    if (!currentProject || deleteConfirmation !== currentProject.name) return;
    deleteProjectMutation.mutate({ projectId: currentProject.id });
  };

  const isSaving = updateProjectMutation.isPending;

  if (!currentProject) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">Select a project to view settings</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description={`Manage settings for ${currentProject.name}`} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {settingsSections.map((section) => {
          const header = (
            <CardHeader className="h-full justify-center border-b-0">
              <div className="flex items-center gap-3">
                <div className={section.href ? 'p-2 rounded-md bg-primary/10' : 'p-2 rounded-md bg-muted'}>
                  <section.icon
                    className={section.href ? 'h-5 w-5 text-primary' : 'h-5 w-5 text-muted-foreground'}
                  />
                </div>
                <div>
                  <CardTitle className="text-base">{section.name}</CardTitle>
                  <CardDescription className="text-xs">{section.description}</CardDescription>
                </div>
              </div>
            </CardHeader>
          );

          return (
            <Card
              key={section.id}
              className={section.href ? 'cursor-pointer hover:border-primary/50 transition-colors' : ''}
            >
              {section.href ? (
                <Link to={section.href} className="block h-full">
                  {header}
                </Link>
              ) : (
                header
              )}
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Project Settings</CardTitle>
          <CardDescription>Update your project configuration</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4">
            <div className="grid gap-2">
              <label className="text-sm font-medium">Project Name</label>
              <Input
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="My Project"
              />
            </div>

            <div className="grid gap-2">
              <label htmlFor="project-environment" className="text-sm font-medium">Environment</label>
              <ChoiceSelect
                id="project-environment"
                value={environment}
                choices={ENVIRONMENT_CHOICES}
                onValueChange={setEnvironment}
              />
            </div>

          </div>

          <div className="flex justify-end">
            <Button onClick={handleSave} disabled={isSaving}>
              <Save className="h-4 w-4 mr-2" />
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>OTLP Endpoint Configuration</CardTitle>
          <CardDescription>Configure your applications to send data</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <label className="text-sm font-medium">OTLP HTTP Endpoint</label>
            <div className="flex gap-2">
              <code className="flex-1 bg-muted p-3 rounded font-mono text-sm">
                {window.location.origin}
              </code>
              <Button
                variant="outline"
                onClick={() => navigator.clipboard.writeText(window.location.origin)}
              >
                Copy
              </Button>
            </div>
          </div>

          <div className="grid gap-2">
            <label className="text-sm font-medium">Traces Endpoint</label>
            <code className="bg-muted p-3 rounded font-mono text-sm">
              POST {window.location.origin}/v1/traces
            </code>
          </div>

          <div className="grid gap-2">
            <label className="text-sm font-medium">Logs Endpoint</label>
            <code className="bg-muted p-3 rounded font-mono text-sm">
              POST {window.location.origin}/v1/logs
            </code>
          </div>

          <div className="grid gap-2">
            <label className="text-sm font-medium">Metrics Endpoint</label>
            <code className="bg-muted p-3 rounded font-mono text-sm">
              POST {window.location.origin}/v1/metrics
            </code>
          </div>
        </CardContent>
      </Card>

      <Card className="border-destructive/20">
        <CardHeader>
          <CardTitle className="text-destructive">Danger Zone</CardTitle>
          <CardDescription>Irreversible actions for this project</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 border rounded-lg border-destructive/50">
            <div>
              <h4 className="font-medium text-destructive">Delete Project</h4>
              <p className="text-sm text-muted-foreground">
                Permanently delete this project and all associated data
              </p>
            </div>
            <Button variant="destructive" onClick={() => setDeleteDialogOpen(true)}>
              <Trash2 className="h-4 w-4 mr-2" />
              Delete Project
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Delete Project
            </DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete the project
              <strong> {currentProject.name}</strong> and all associated data including
              traces, logs, metrics, and API keys.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <label className="text-sm font-medium">
              Type <strong>{currentProject.name}</strong> to confirm:
            </label>
            <Input
              className="mt-2"
              placeholder="Project name"
              value={deleteConfirmation}
              onChange={(e) => setDeleteConfirmation(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setDeleteDialogOpen(false);
              setDeleteConfirmation('');
            }}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteProject}
              disabled={deleteConfirmation !== currentProject.name || deleteProjectMutation.isPending}
            >
              {deleteProjectMutation.isPending ? 'Deleting...' : 'Delete Project'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
