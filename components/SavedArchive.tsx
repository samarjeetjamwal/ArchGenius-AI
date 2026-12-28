import React, { useRef, useState } from 'react';
import type { SavedProject } from '../types';
import { exportProjectJson } from '../utils/storage';
import { formatArea, formatLengthShort } from '../utils/geometry';
import { Download, FolderOpen, Trash2, Upload } from 'lucide-react';

interface SavedArchiveProps {
  projects: SavedProject[];
  onLoad: (project: SavedProject) => void;
  onDelete: (id: string) => void;
  onImport: (project: SavedProject) => void;
  onOpenShowcase: () => void;
}

const SavedArchive: React.FC<SavedArchiveProps> = ({
  projects,
  onLoad,
  onDelete,
  onImport,
  onOpenShowcase,
}) => {
  const [query, setQuery] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const filtered = projects.filter((p) => {
    const q = query.trim().toLowerCase();
    return !q || p.requirements.projectName.toLowerCase().includes(q) || p.requirements.style.toLowerCase().includes(q);
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as SavedProject;
      if (!parsed?.requirements?.plotWidth || !Array.isArray(parsed?.plans) || parsed.plans.length === 0) {
        throw new Error('This file does not contain a valid ArchGenius project.');
      }
      onImport({ ...parsed, id: `import-${Date.now()}`, updatedAt: new Date().toISOString() });
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Unable to read project JSON.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-[#575B61]">Local Browser Archive</p>
          <h2 className="font-serif text-4xl font-semibold text-[#14181F] mt-1">Saved Commissions</h2>
        </div>
        <div className="flex items-center gap-3">
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects..." className="px-3.5 py-2 text-sm border border-[#DFD9CC] rounded-md bg-white" />
          <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md border border-[#DFD9CC] bg-white hover:border-[#14181F] cursor-pointer whitespace-nowrap shrink-0">
            <Upload className="w-4 h-4" />
            Import JSON
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" onChange={handleFileChange} className="hidden" />
        </div>
      </div>

      {importError && <div className="p-3 rounded-md border border-red-200 bg-red-50 text-sm text-red-900">{importError}</div>}

      {filtered.length === 0 ? (
        <div className="p-14 text-center border border-[#DFD9CC] rounded-lg bg-white space-y-4">
          <h3 className="font-serif text-2xl font-semibold text-[#14181F]">
            {projects.length === 0 ? 'Your drawing vault is empty' : 'No matching commissions'}
          </h3>
          {projects.length === 0 && (
            <button type="button" onClick={onOpenShowcase} className="px-5 py-2.5 text-sm font-medium rounded-md bg-[#14181F] text-white hover:bg-[#1E3A8A] cursor-pointer">
              Open Interactive Example
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((proj) => (
            <article key={proj.id} className="bg-white border border-[#DFD9CC] rounded-lg p-5 flex flex-col justify-between space-y-4">
              <div>
                <p className="text-[11px] font-mono text-[#575B61] tabular-nums">
                  {formatLengthShort(proj.requirements.plotWidth, proj.requirements.units)} × {formatLengthShort(proj.requirements.plotDepth, proj.requirements.units)} · {proj.requirements.facing} Facing · {proj.plans.length} Schemes
                </p>
                <h3 className="font-serif text-2xl font-semibold text-[#14181F] mt-1">{proj.requirements.projectName}</h3>
                <p className="text-xs text-[#575B61] mt-1">
                  {proj.requirements.style} · {proj.requirements.bedrooms} BR / {proj.requirements.bathrooms} BA · {formatArea(proj.requirements.plotWidth * proj.requirements.plotDepth, proj.requirements.units)}
                </p>
              </div>
              <div className="flex items-center gap-2 pt-3 border-t border-[#EFECE3]">
                <button type="button" onClick={() => onLoad(proj)} className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-[#14181F] text-white text-xs font-medium hover:bg-[#1E3A8A] cursor-pointer">
                  <FolderOpen className="w-3.5 h-3.5" />Open
                </button>
                <button type="button" onClick={() => exportProjectJson(proj)} className="p-2 rounded-md border border-[#DFD9CC] text-[#575B61] hover:text-[#14181F] cursor-pointer" title="Export JSON">
                  <Download className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => onDelete(proj.id)} className="p-2 rounded-md border border-[#DFD9CC] text-[#575B61] hover:text-red-700 cursor-pointer" title="Delete">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export default SavedArchive;
