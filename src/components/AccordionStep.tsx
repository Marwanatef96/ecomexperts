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

  if (isOpen) {
    return (
      <section
        aria-labelledby={`step-heading-${step.id}`}
        className="w-full rounded-[10px] bg-[#edf4ff] pt-[15px]"
      >
        <div className="px-[15px] pb-[5px]">
          <p className="text-[12px] font-medium uppercase leading-none tracking-[1.6px] text-[#484848]">
            Step {step.stepNumber} of 4
          </p>
        </div>

        <div className="border-t-[0.5px] border-[#1f1f1f] px-[15px] py-[20px]">
          <button
            type="button"
            id={`step-heading-${step.id}`}
            aria-expanded="true"
            onClick={onToggle}
            className="flex w-full items-center justify-between gap-[12px] bg-transparent p-0 text-left"
          >
            <div className="flex min-w-0 flex-1 items-center gap-[8px]">
              <div className="flex size-[26px] shrink-0 items-center justify-center">
                <img
                  src={getAssetSrc(step.iconKey)}
                  alt=""
                  className={`${iconDimensions} shrink-0`}
                />
              </div>
              <h2 className="text-[20px] font-semibold leading-none text-[#0b0d10] sm:text-[22px]">
                {step.title}
              </h2>
            </div>

            <div className="flex shrink-0 items-center gap-[4px]">
              <span className="text-[14px] font-medium leading-[16px] text-[#4e2fd2] whitespace-nowrap">
                {selectedCount} selected
              </span>
              <img
                src={getAssetSrc('caret-up')}
                alt=""
                width={12}
                height={12}
                className="size-[12px] shrink-0"
              />
            </div>
          </button>

          <div className="mt-[15px] flex flex-col items-center gap-[15px] animate-fade-slide-up">
            <div className="w-full">{children}</div>

            {onNext && (
              <button
                type="button"
                onClick={onNext}
                className="flex h-[39px] items-center justify-center rounded-[7px] border border-[#4e2fd2] bg-transparent px-[24px] text-[16px] font-semibold leading-[24px] text-[#4e2fd2] transition-all duration-150 hover:bg-[#4e2fd2] hover:text-white active:scale-[0.98] sm:text-[18px]"
              >
                {step.nextButtonLabel}
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby={`step-heading-${step.id}`}
      className="flex w-full flex-col gap-[5px]"
    >
      <div className="px-[15px]">
        <p className="text-[10px] font-medium uppercase leading-none tracking-[1.6px] text-[#484848]">
          Step {step.stepNumber} of 4
        </p>
      </div>

      <button
        type="button"
        id={`step-heading-${step.id}`}
        aria-expanded="false"
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-[12px] border-t-[0.5px] border-b-[0.5px] border-[#1f1f1f] bg-white px-[15px] py-[20px] text-left transition-colors hover:bg-[#f8faff]"
      >
        <div className="flex min-w-0 flex-1 items-center gap-[8px]">
          <div className="flex size-[26px] shrink-0 items-center justify-center">
            <img
              src={getAssetSrc(step.iconKey)}
              alt=""
              className={`${iconDimensions} shrink-0`}
            />
          </div>
          <h2 className="text-[18px] font-semibold leading-none text-[#0b0d10] sm:text-[22px]">
            {step.title}
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-[4px]">
          {selectedCount > 0 && (
            <span className="text-[14px] font-medium leading-[16px] text-[#4e2fd2] whitespace-nowrap sm:hidden">
              {selectedCount} selected
            </span>
          )}
          <img
            src={getAssetSrc('caret-down')}
            alt=""
            width={12}
            height={12}
            className="size-[12px] shrink-0"
          />
        </div>
      </button>
    </section>
  );
}
