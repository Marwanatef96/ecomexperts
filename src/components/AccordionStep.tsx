import type { ReactNode } from 'react';
import { getAssetSrc } from '../data/assetMap';
import type { StepConfig } from '../types/bundle';

interface AccordionStepProps {
  step: StepConfig;
  isOpen: boolean;
  selectedCount: number;
  onToggle: () => void;
  onNext?: () => void;
  children: ReactNode;
}

export function AccordionStep({
  step,
  isOpen,
  selectedCount,
  onToggle,
  onNext,
  children,
}: AccordionStepProps) {
  const iconDimensions =
    step.id === 'plan'
      ? 'w-[26px] h-[27px]'
      : step.id === 'protection'
        ? 'w-[20px] h-[22px]'
        : 'size-[26px]';

  return (
    <section
      aria-labelledby={`step-heading-${step.id}`}
      className={`w-full transition-[background-color,padding] duration-300 ease-out ${
        isOpen ? 'rounded-[10px] bg-[#edf4ff] pt-[15px]' : 'bg-white pt-0'
      }`}
    >
      <div className="px-[15px] pb-[5px]">
        <p
          className={`font-medium uppercase leading-none tracking-[1.6px] text-[#484848] transition-all duration-200 ${
            isOpen ? 'text-[12px]' : 'text-[10px]'
          }`}
        >
          Step {step.stepNumber} of 4
        </p>
      </div>

      <div
        className={`border-t-[0.5px] border-[#1f1f1f] transition-colors duration-200 ${
          isOpen
            ? 'px-[15px] py-[20px]'
            : 'border-b-[0.5px] bg-white hover:bg-[#f8faff]'
        }`}
      >
        <button
          type="button"
          id={`step-heading-${step.id}`}
          aria-expanded={isOpen}
          onClick={onToggle}
          className={`flex w-full items-center justify-between gap-[12px] bg-transparent text-left ${
            isOpen ? 'p-0' : 'px-[15px] py-[20px]'
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-[8px]">
            <div className="flex size-[26px] shrink-0 items-center justify-center">
              <img
                src={getAssetSrc(step.iconKey)}
                alt=""
                className={`${iconDimensions} shrink-0`}
              />
            </div>
            <h2
              className={`font-semibold leading-none text-[#0b0d10] transition-all duration-200 ${
                isOpen
                  ? 'text-[20px] sm:text-[22px]'
                  : 'text-[18px] sm:text-[22px]'
              }`}
            >
              {step.title}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-[4px]">
            {(isOpen || selectedCount > 0) && (
              <span
                className={`text-[14px] font-medium leading-[16px] text-[#4e2fd2] whitespace-nowrap transition-opacity duration-200 ${
                  isOpen ? 'opacity-100' : 'opacity-100 sm:hidden'
                }`}
              >
                {selectedCount} selected
              </span>
            )}
            <img
              src={getAssetSrc('caret-down')}
              alt=""
              width={12}
              height={12}
              className={`size-[12px] shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isOpen ? 'rotate-180' : 'rotate-0'
              }`}
            />
          </div>
        </button>

        {/* Smooth CSS Grid height expand/collapse */}
        <div
          aria-hidden={!isOpen}
          inert={!isOpen}
          className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isOpen
              ? 'grid-rows-[1fr] opacity-100'
              : 'pointer-events-none grid-rows-[0fr] opacity-0'
          }`}
        >
          <div className="overflow-hidden">
            <div className="flex flex-col items-center gap-[15px] pt-[15px]">
              <div className="w-full">{children}</div>

              {onNext && (
                <button
                  type="button"
                  tabIndex={isOpen ? 0 : -1}
                  onClick={onNext}
                  className="flex h-[39px] items-center justify-center rounded-[7px] border border-[#4e2fd2] bg-transparent px-[24px] text-[16px] font-semibold leading-[24px] text-[#4e2fd2] transition-all duration-150 hover:bg-[#4e2fd2] hover:text-white active:scale-[0.98] sm:text-[18px]"
                >
                  {step.nextButtonLabel}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
