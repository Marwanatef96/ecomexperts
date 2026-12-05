import { getAssetSrc } from '../data/assetMap';
import type { PlanOption } from '../types/bundle';
import { formatMoney } from '../utils/bundlePricing';

interface PlanSelectorProps {
  plans: PlanOption[];
  selectedPlanId: string;
  onSelectPlan: (planId: string) => void;
}

export function PlanSelector({
  plans,
  selectedPlanId,
  onSelectPlan,
}: PlanSelectorProps) {
  return (
    <div
      className="grid grid-cols-1 gap-[12px] md:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3"
      role="radiogroup"
      aria-label="Home monitoring plans"
    >
      {plans.map((plan) => {
        const isSelected = plan.id === selectedPlanId;

        return (
          <button
            key={plan.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onSelectPlan(plan.id)}
            className={`relative flex flex-col justify-between rounded-[10px] bg-white p-[14px] text-left transition-all duration-200 active:scale-[0.99] ${
              isSelected
                ? 'border-2 border-[rgba(78,47,210,0.7)] shadow-[0_4px_14px_rgba(78,47,210,0.08)]'
                : 'border-2 border-transparent hover:-translate-y-[1px] hover:border-[#ced6de] hover:shadow-[0_4px_14px_rgba(11,13,16,0.06)]'
            }`}
          >
            <div>
              <div className="mb-[10px] flex items-center justify-between gap-[6px]">
                <div className="flex min-w-0 items-center gap-[5px]">
                  <img
                    src={getAssetSrc(plan.iconKey)}
                    alt=""
                    width={18}
                    height={21.3}
                    className="h-[21.3px] w-[18px] shrink-0"
                  />
                  <span className="truncate text-[14px] font-bold tracking-[-0.02em] text-black xl:text-[15px]">
                    {plan.namePrefix}
                    <span className="text-[#4e2fd2]">{plan.nameHighlight}</span>
                  </span>
                </div>
                {plan.badge && (
                  <span className="shrink-0 rounded-[10px] bg-[#4e2fd2] px-[6px] py-[2px] text-[10px] font-semibold text-white whitespace-nowrap">
                    {plan.badge}
                  </span>
                )}
              </div>

              <p className="mb-[10px] text-[12px] font-medium leading-[1.35] text-[rgba(31,31,31,0.75)]">
                {plan.description}
              </p>

              <ul className="mb-[12px] space-y-[4px] pl-[14px] text-[11px] leading-[1.35] text-[#575757] list-disc">
                {plan.features.map((feat) => (
                  <li key={feat}>{feat}</li>
                ))}
              </ul>
            </div>

            <div className="mt-auto flex min-h-[28px] items-center justify-between gap-[4px] border-t border-[#e6ebf0] pt-[10px]">
              <span
                className={`shrink-0 whitespace-nowrap text-[11px] font-semibold ${
                  isSelected ? 'text-[#4e2fd2]' : 'text-[#6f7882]'
                }`}
              >
                {isSelected ? 'Selected' : 'Select plan'}
              </span>

              <div className="tabular-nums flex shrink-0 items-baseline gap-[4px] text-right whitespace-nowrap">
                {plan.compareAtPrice != null && (
                  <span className="text-[11px] font-medium text-[#d8392b] line-through">
                    {formatMoney(plan.compareAtPrice)}
                    {plan.billingCycle}
                  </span>
                )}
                <span className="text-[13px] font-semibold text-[#4e2fd2]">
                  {plan.price === 0
                    ? 'FREE'
                    : `${formatMoney(plan.price)}${plan.billingCycle}`}
                </span>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
