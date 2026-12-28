import type { SavedProject } from '../types';

const STORAGE_KEY = 'archgenius_saved_projects_v2';

export function loadSavedProjects(): SavedProject[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistSavedProjects(projects: SavedProject[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects.slice(0, 30)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function upsertSavedProject(project: SavedProject): SavedProject[] {
  const existing = loadSavedProjects();
  const next = [
    { ...project, updatedAt: new Date().toISOString(), isExample: false },
    ...existing.filter((p) => p.id !== project.id),
  ];
  persistSavedProjects(next);
  return next;
}

export function deleteSavedProject(id: string): SavedProject[] {
  const next = loadSavedProjects().filter((p) => p.id !== id);
  persistSavedProjects(next);
  return next;
}

export function exportProjectJson(project: SavedProject): void {
  const blob = new Blob([JSON.stringify(project, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${project.requirements.projectName.replace(/[^a-z0-9]+/gi, '_')}.archgenius.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
