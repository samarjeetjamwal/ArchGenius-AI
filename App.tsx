import React, { useEffect, useRef, useState } from 'react';
import InputForm from './components/InputForm';
import PlanDisplay from './components/PlanDisplay';
import PlanComparison from './components/PlanComparison';
import SavedArchive from './components/SavedArchive';
import { ApiError, generateFloorPlans } from './services/geminiService';
import { DEFAULT_REQUIREMENTS, buildShowcaseProject } from './constants';
import { normalizePlan } from './utils/geometry';
import { deleteSavedProject, loadSavedProjects, upsertSavedProject } from './utils/storage';
import type { PlanOption, SavedProject, UserRequirements } from './types';

type ActiveRoute = 'studio' | 'compare' | 'saved';

const STORAGE_EMAIL_KEY = 'archgenius_user_email';
const STORAGE_CODE_KEY = 'archgenius_access_code';

const App: React.FC = () => {
  const [route, setRoute] = useState<ActiveRoute>('studio');
  const [requirements, setRequirements] = useState<UserRequirements>(DEFAULT_REQUIREMENTS);
  const [userEmail, setUserEmail] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_EMAIL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [accessCode, setAccessCode] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_CODE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [remainingCredits, setRemainingCredits] = useState<number | null>(null);
  const [isAdminUser, setIsAdminUser] = useState<boolean>(false);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [activePlanId, setActivePlanId] = useState<number>(1);
  const [projectId, setProjectId] = useState<string>(() => `proj-${Date.now()}`);
  const [isExample, setIsExample] = useState(false);
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>(() => loadSavedProjects());
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EMAIL_KEY, userEmail);
    } catch {
      // Ignore storage quota errors
    }
  }, [userEmail]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CODE_KEY, accessCode);
    } catch {
      // Ignore storage quota errors
    }
  }, [accessCode]);

  const notify = (msg: string) => setToast(msg);

  const handleCancelGenerate = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsLoading(false);
    notify('Generation canceled.');
  };

  const handleGenerate = async (data: UserRequirements) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setErrorMessage(null);
    setErrorStatus(null);
    setIsLoading(true);
    try {
      const response = await generateFloorPlans(
        data,
        { email: userEmail, accessCode },
        controller.signal
      );
      if (!response?.options?.length) throw new Error('The drafting engine did not return floor plan schemes.');
      if (response.isAdmin) {
        setIsAdminUser(true);
        setRemainingCredits(null);
      } else if (typeof response.remainingCredits === 'number') {
        setIsAdminUser(false);
        setRemainingCredits(response.remainingCredits);
      }
      const normalized = response.options.map((p, idx) => normalizePlan({ ...p, id: p.id || idx + 1, code: p.code || `A-10${idx + 1}` }, data));
      const nextId = `proj-${Date.now()}`;
      setProjectId(nextId);
      setRequirements(data);
      setPlans(normalized);
      setActivePlanId(normalized[0].id);
      setIsExample(false);
      setRoute('studio');
      setSavedProjects(upsertSavedProject({ id: nextId, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), requirements: data, plans: normalized, activePlanId: normalized[0].id }));
      notify(
        typeof response.remainingCredits === 'number' && !response.isAdmin
          ? `Drafted ${normalized.length} floor plan schemes. Credits left: ${response.remainingCredits}`
          : `Drafted ${normalized.length} floor plan schemes and saved to your archive.`
      );
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      if (err instanceof ApiError) {
        setErrorStatus(err.status);
      } else {
        setErrorStatus(null);
      }
      setErrorMessage(err instanceof Error ? err.message : 'Unable to generate floor plans right now.');
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsLoading(false);
    }
  };

  const handleLoadShowcase = () => {
    const sample = buildShowcaseProject();
    setProjectId(sample.id);
    setRequirements(sample.requirements);
    setPlans(sample.plans);
    setActivePlanId(sample.activePlanId);
    setIsExample(true);
    setErrorMessage(null);
    setRoute('studio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveCurrent = () => {
    if (plans.length === 0) return;
    const idToSave = isExample ? `proj-${Date.now()}` : projectId;
    setProjectId(idToSave);
    setIsExample(false);
    setSavedProjects(upsertSavedProject({ id: idToSave, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), requirements, plans, activePlanId }));
    notify('Saved commission to local browser archive.');
  };

  return (
    <div className="min-h-screen flex flex-col drafting-paper-bg text-[#14181F]">
      <header className="no-print sticky top-0 z-40 bg-[#F8F6F1]/92 backdrop-blur-sm border-b border-[#DFD9CC]">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <button type="button" onClick={() => setRoute('studio')} className="font-serif text-2xl font-bold tracking-tight text-[#14181F] whitespace-nowrap shrink-0 cursor-pointer">
            ArchGenius
          </button>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#575B61]">
            {([['studio', 'Studio'], ['compare', 'Compare'], ['saved', 'Saved']] as const).map(([id, label]) => (
              <button key={id} type="button" onClick={() => setRoute(id)} className={`py-1 border-b transition-colors whitespace-nowrap shrink-0 cursor-pointer ${route === id ? 'text-[#14181F] border-[#1E3A8A]' : 'border-transparent hover:text-[#14181F]'}`}>{label}</button>
            ))}
          </nav>
          <div className="flex items-center shrink-0">
            <button type="button" onClick={() => { setPlans([]); setIsExample(false); setErrorMessage(null); setRoute('studio'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="px-4 py-2 text-xs font-semibold text-white bg-[#14181F] rounded-md hover:bg-[#1E3A8A] transition-colors whitespace-nowrap shrink-0 cursor-pointer">
              New Project
            </button>
          </div>
        </div>
      </header>

      <div className="no-print md:hidden flex items-center justify-around border-b border-[#DFD9CC] bg-[#FBF9F4] text-xs font-medium text-[#575B61]">
        {([['studio', 'Studio'], ['compare', 'Compare'], ['saved', 'Saved']] as const).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setRoute(id)} className={`py-2.5 px-3 border-b-2 whitespace-nowrap ${route === id ? 'text-[#14181F] border-[#1E3A8A]' : 'border-transparent'}`}>{label}</button>
        ))}
      </div>

      <main className="flex-1 w-full max-w-[1380px] mx-auto px-5 sm:px-8 py-8 lg:py-10">
        {route === 'studio' && (plans.length === 0 ? (
          <InputForm
            value={requirements}
            onChange={setRequirements}
            userEmail={userEmail}
            onUserEmailChange={setUserEmail}
            accessCode={accessCode}
            onAccessCodeChange={setAccessCode}
            remainingCredits={!isAdminUser ? remainingCredits : null}
            onSubmit={handleGenerate}
            onCancel={handleCancelGenerate}
            onLoadShowcase={handleLoadShowcase}
            isLoading={isLoading}
            errorMessage={errorMessage}
            errorStatus={errorStatus}
          />
        ) : (
          <PlanDisplay
            plans={plans}
            activePlanId={activePlanId}
            onSelectPlanId={setActivePlanId}
            requirements={requirements}
            onUpdatePlan={(u) => setPlans((prev) => prev.map((p) => (p.id === u.id ? u : p)))}
            onSaveProject={handleSaveCurrent}
            onReset={() => setPlans([])}
            onOpenCompare={() => setRoute('compare')}
            isExample={isExample}
            remainingCredits={!isAdminUser ? remainingCredits : null}
            onNotify={notify}
          />
        ))}
        {route === 'compare' && <PlanComparison plans={plans} requirements={requirements} activePlanId={activePlanId} onSelectPlan={(id) => { setActivePlanId(id); setRoute('studio'); }} />}
        {route === 'saved' && <SavedArchive projects={savedProjects} onLoad={(p) => { setProjectId(p.id); setRequirements(p.requirements); setPlans(p.plans.map((pl) => normalizePlan(pl, p.requirements))); setActivePlanId(p.activePlanId || p.plans[0]?.id || 1); setIsExample(Boolean(p.isExample)); setRoute('studio'); }} onDelete={(id) => { setSavedProjects(deleteSavedProject(id)); notify('Removed project from archive.'); }} onImport={(p) => { setSavedProjects(upsertSavedProject(p)); setProjectId(p.id); setRequirements(p.requirements); setPlans(p.plans.map((pl) => normalizePlan(pl, p.requirements))); setActivePlanId(p.activePlanId || p.plans[0]?.id || 1); setRoute('studio'); notify('Imported project JSON.'); }} onOpenShowcase={handleLoadShowcase} />}
      </main>

      <footer className="no-print border-t border-[#DFD9CC] bg-[#FBF9F4] py-6 mt-8">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#575B61]">
          <p>© {new Date().getFullYear()} ArchGenius Studio · Conceptual residential designs. Verify structural, zoning, and local building codes with a licensed architect.</p>
          <p className="font-mono">Created by Samar Jeet Jamwal</p>
        </div>
      </footer>

      {toast && <div role="status" className="no-print fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-md bg-[#14181F] text-white text-xs font-medium shadow-lg">{toast}</div>}
    </div>
  );
};

export default App;
