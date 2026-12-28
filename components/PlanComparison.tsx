import React from 'react';
import type { PlanOption, UserRequirements } from '../types';
import { computeMetrics, formatArea, formatCurrency } from '../utils/geometry';
import DraftingCanvas from './DraftingCanvas';
import { ArrowRight } from 'lucide-react';

interface PlanComparisonProps {
  plans: PlanOption[];
  requirements: UserRequirements;
  activePlanId: number;
  onSelectPlan: (id: number) => void;
}

const PlanComparison: React.FC<PlanComparisonProps> = ({
  plans,
  requirements,
  activePlanId,
  onSelectPlan,
}) => {
  if (plans.length === 0) {
    return (
      <div className="p-12 text-center border border-[#DFD9CC] rounded-lg bg-white">
        <h2 className="font-serif text-2xl font-semibold text-[#14181F]">No schemes to compare yet</h2>
        <p className="text-sm text-[#575B61] mt-2">
          Generate a commission or open the interactive example from the Studio view first.
        </p>
      </div>
    );
  }

  const enriched = plans.map((plan) => ({
    plan,
    metrics: computeMetrics(plan.rooms, requirements),
  }));

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-mono text-[#575B61]">
          Side-by-Side Technical Evaluation · {requirements.projectName}
        </p>
        <h2 className="font-serif text-4xl font-semibold text-[#14181F] mt-1">
          Scheme Comparison Matrix
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {enriched.map(({ plan, metrics }) => {
          const isCurrent = plan.id === activePlanId;
          return (
            <div key={plan.id} className={`flex flex-col rounded-lg border bg-white overflow-hidden ${isCurrent ? 'border-[#1E3A8A]' : 'border-[#DFD9CC]'}`}>
              <div className="h-44 border-b border-[#EFECE3]">
                <DraftingCanvas plan={plan} requirements={requirements} floor={1} viewMode="2d" theme="vellum" showDimensions={false} showFurniture={true} showSunPath={false} showVastu={false} showAirflow={false} selectedRoomId={null} compact={true} />
              </div>
              <div className="p-4 flex flex-col flex-1 justify-between space-y-4">
                <div>
                  <p className="text-[11px] font-mono text-[#575B61]">{plan.code} · {plan.archetype}</p>
                  <h3 className="font-serif text-xl font-semibold text-[#14181F] mt-0.5">{plan.name}</h3>
                  <p className="text-xs text-[#575B61] mt-1.5 leading-relaxed line-clamp-2">{plan.tagline}</p>
                </div>
                <div className="space-y-1.5 text-xs font-mono border-t border-[#EFECE3] pt-3 tabular-nums">
                  <div className="flex justify-between"><span className="text-[#575B61]">Built-up</span><span className="font-medium">{formatArea(metrics.grossBuiltSqFt, requirements.units)}</span></div>
                  <div className="flex justify-between"><span className="text-[#575B61]">Net efficiency</span><span className="font-medium">{metrics.efficiencyRatio.toFixed(1)}%</span></div>
                  <div className="flex justify-between"><span className="text-[#575B61]">Est. cost</span><span className="font-medium">{formatCurrency(metrics.estimatedCostLow, requirements.currency)}–{formatCurrency(metrics.estimatedCostHigh, requirements.currency)}</span></div>
                </div>
                <button type="button" onClick={() => onSelectPlan(plan.id)} className={`w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-medium cursor-pointer ${isCurrent ? 'bg-[#1E3A8A] text-white' : 'bg-[#F2EDE2] text-[#14181F] hover:bg-[#14181F] hover:text-white'}`}>
                  {isCurrent ? 'Open in Studio' : 'Inspect Scheme'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white border border-[#DFD9CC] rounded-lg overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-[#DFD9CC] text-left bg-[#FBF9F4]">
              <th className="py-3 px-4 text-xs font-medium text-[#575B61]">Metric</th>
              {enriched.map(({ plan }) => (<th key={plan.id} className="py-3 px-4 text-xs font-semibold text-[#14181F] text-right whitespace-nowrap">{plan.code} · {plan.name}</th>))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE3] font-mono text-xs tabular-nums">
            <tr><td className="py-3 px-4 font-sans text-[#575B61]">Gross Built-Up Area</td>{enriched.map(({ plan, metrics }) => (<td key={plan.id} className="py-3 px-4 text-right">{formatArea(metrics.grossBuiltSqFt, requirements.units)}</td>))}</tr>
            <tr><td className="py-3 px-4 font-sans text-[#575B61]">Net Livable Area</td>{enriched.map(({ plan, metrics }) => (<td key={plan.id} className="py-3 px-4 text-right">{formatArea(metrics.netLivableSqFt, requirements.units)}</td>))}</tr>
            <tr><td className="py-3 px-4 font-sans text-[#575B61]">Space Efficiency (Net / Gross)</td>{enriched.map(({ plan, metrics }) => (<td key={plan.id} className="py-3 px-4 text-right">{metrics.efficiencyRatio.toFixed(1)}%</td>))}</tr>
            <tr><td className="py-3 px-4 font-sans text-[#575B61]">Ground Plot Coverage</td>{enriched.map(({ plan, metrics }) => (<td key={plan.id} className="py-3 px-4 text-right">{metrics.plotCoveragePct.toFixed(1)}%</td>))}</tr>
            <tr><td className="py-3 px-4 font-sans text-[#575B61]">Daylight Exposed Rooms</td>{enriched.map(({ plan, metrics }) => (<td key={plan.id} className="py-3 px-4 text-right">{metrics.daylightRoomsCount} / {metrics.totalEnclosedRooms}</td>))}</tr>
            <tr><td className="py-3 px-4 font-sans text-[#575B61]">Thermal Form Factor</td>{enriched.map(({ plan, metrics }) => (<td key={plan.id} className="py-3 px-4 text-right">{metrics.formFactor.toFixed(2)}</td>))}</tr>
            <tr><td className="py-3 px-4 font-sans text-[#575B61]">Plumbing Riser Groups</td>{enriched.map(({ plan, metrics }) => (<td key={plan.id} className="py-3 px-4 text-right">{metrics.wetWallClusters}</td>))}</tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default PlanComparison;
