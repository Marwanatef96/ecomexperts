import { getAssetSrc } from '../data/assetMap';
import type { BundleCatalog, PlanOption } from '../types/bundle';
import {
  formatMoney,
  type BundleTotals,
  type ReviewLineItem,
} from '../utils/bundlePricing';
import { QuantityStepper } from './QuantityStepper';

interface ReviewPanelProps {
  catalog: BundleCatalog;
  allSlotsByCategory: Record<'cameras' | 'sensors' | 'accessories', ReviewLineItem[]>;
  selectedPlan: PlanOption;
  totals: BundleTotals;
  onChangeQty: (productId: string, variantId: string | null, delta: number) => void;
  onCheckout: () => void;
  isCheckingOut?: boolean;
  checkoutError?: string | null;
  onSaveForLater: () => void;
  onResetToDefault: () => void;
  saveFeedback: string | null;
  hasSavedState: boolean;
}

const CATEGORY_ORDER: Array<{
  key: 'cameras' | 'sensors' | 'accessories';
  label: string;
}> = [
  { key: 'cameras', label: 'Cameras' },
  { key: 'sensors', label: 'Sensors' },
  { key: 'accessories', label: 'Accessories' },
];

export function ReviewPanel({
  catalog,
  allSlotsByCategory,
  selectedPlan,
  totals,
  onChangeQty,
  onCheckout,
  isCheckingOut = false,
  checkoutError = null,
  onSaveForLater,
  onResetToDefault,
  saveFeedback,
  hasSavedState,
}: ReviewPanelProps) {
  const hasAnyHardware =
    allSlotsByCategory.cameras.some((l) => l.quantity > 0) ||
    allSlotsByCategory.sensors.some((l) => l.quantity > 0) ||
    allSlotsByCategory.accessories.some((l) => l.quantity > 0);

  return (
    <aside
      aria-label="Order review summary"
      className="w-full shrink-0 rounded-[10px] bg-[#edf4ff] pt-[15px] lg:sticky lg:top-[24px] lg:w-[360px] xl:w-[399px]"
    >
      <div className="px-[15px] pb-[5px]">
        <p className="text-[12px] font-medium uppercase leading-none tracking-[1.6px] text-[#484848]">
          {catalog.reviewEyebrow}
        </p>
      </div>

      <div className="flex flex-col gap-[10px] px-[20px] pt-[20px] pb-[31px]">
        {/* Title & Subtitle */}
        <div className="flex flex-col gap-[5px] tracking-[0.4px]">
          <h2 className="text-[22px] font-semibold leading-none text-[#1f1f1f]">
            {catalog.reviewTitle}
          </h2>
          <p className="text-[12px] font-medium leading-[1.3] text-[rgba(31,31,31,0.75)] sm:text-[14px]">
            {catalog.reviewSubtitle}
          </p>
        </div>

        {/* Selected Hardware Categories (all slots rendered declaratively for smooth add/remove collapse) */}
        <div className="flex flex-col">
          {CATEGORY_ORDER.map(({ key, label }) => {
            const slots = allSlotsByCategory[key];
            const firstActiveIdx = slots.findIndex((l) => l.quantity > 0);
            const hasCategoryItems = firstActiveIdx !== -1;

            return (
              <div
                key={key}
                aria-hidden={!hasCategoryItems}
                inert={!hasCategoryItems}
                className={`grid transition-[grid-template-rows,opacity,margin] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  hasCategoryItems
                    ? 'mt-[10px] first:mt-0 grid-rows-[1fr] opacity-100'
                    : 'pointer-events-none mt-0 grid-rows-[0fr] opacity-0'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="flex flex-col gap-[8px] border-t border-[#ced6de] pt-[15px]">
                    <p className="text-[12px] font-normal uppercase leading-[16px] tracking-[0.36px] text-[#a8b2bd]">
                      {label}
                    </p>

                    <div className="flex flex-col">
                      {slots.map((line, idx) => {
                        const isVisible = line.quantity > 0;
                        const isFirstActive = idx === firstActiveIdx;

                        return (
                          <div
                            key={line.key}
                            aria-hidden={!isVisible}
                            inert={!isVisible}
                            className={`grid transition-[grid-template-rows,opacity,margin] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                              isVisible
                                ? `${isFirstActive ? 'mt-0' : 'mt-[12px]'} grid-rows-[1fr] opacity-100`
                                : 'pointer-events-none mt-0 grid-rows-[0fr] opacity-0'
                            }`}
                          >
                            <div className="overflow-hidden">
                              <div className="flex items-center justify-between gap-[16px]">
                                <div className="flex min-w-0 flex-1 items-center gap-[12px]">
                                  <div className="flex size-[41px] shrink-0 items-center justify-center overflow-hidden rounded-[5px] bg-white p-[2px]">
                                    <img
                                      src={getAssetSrc(line.imageKey)}
                                      alt={line.product.name}
                                      className="max-h-full max-w-full object-contain"
                                    />
                                  </div>

                                  <div className="min-w-0 flex-1">
                                    <p className="text-[12px] font-medium leading-[16px] tracking-[0.07px] text-[#0b0d10] sm:text-[14px]">
                                      {line.product.name}
                                    </p>
                                    {line.variantLabel && (
                                      <p className="mt-[2px] text-[11px] font-medium leading-none text-[#6f7882]">
                                        {line.variantLabel}
                                      </p>
                                    )}
                                  </div>

                                  <QuantityStepper
                                    variant="review"
                                    quantity={line.quantity}
                                    itemName={
                                      line.variantLabel
                                        ? `${line.product.name} (${line.variantLabel})`
                                        : line.product.name
                                    }
                                    locked={line.product.locked}
                                    minQty={line.product.minQty ?? 0}
                                    maxQty={line.product.maxQty ?? 99}
                                    onDecrement={() =>
                                      onChangeQty(line.product.id, line.variantId, -1)
                                    }
                                    onIncrement={() =>
                                      onChangeQty(line.product.id, line.variantId, 1)
                                    }
                                  />
                                </div>

                                <div className="tabular-nums flex min-w-[54px] shrink-0 flex-col items-end justify-center text-right text-[12px] leading-[16px] tracking-[0.07px] whitespace-nowrap sm:text-[14px]">
                                  {line.lineCompareAtTotal != null && (
                                    <span className="font-medium text-[#6f7882] line-through">
                                      {formatMoney(line.lineCompareAtTotal)}
                                    </span>
                                  )}
                                  <span className="font-semibold text-[#4e2fd2]">
                                    {line.product.isFree
                                      ? 'FREE'
                                      : formatMoney(line.lineTotal)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {!hasAnyHardware && (
            <div className="mt-[10px] border-t border-[#ced6de] pt-[15px] text-[13px] text-[#6f7882] animate-fade-in">
              No cameras or sensors selected yet. Use the steps on the left to build your system.
            </div>
          )}

          {/* Plan Row */}
          <div className="mt-[10px] flex flex-col gap-[8px] border-t border-[#ced6de] pt-[15px]">
            <p className="text-[12px] font-normal uppercase leading-[16px] tracking-[0.36px] text-[#a8b2bd]">
              <span className="sm:hidden">Home monitoring plan</span>
              <span className="hidden sm:inline">Plan</span>
            </p>
            <div className="flex items-start justify-between gap-[12px]">
              <div className="flex items-center gap-[5px]">
                <img
                  src={getAssetSrc(selectedPlan.iconKey)}
                  alt=""
                  width={20}
                  height={23.7}
                  className="h-[23.7px] w-[20px] shrink-0"
                />
                <p className="text-[16px] font-bold leading-none tracking-[-0.032px] text-black whitespace-nowrap">
                  {selectedPlan.namePrefix}
                  <span className="text-[#4e2fd2]">
                    {selectedPlan.nameHighlight}
                  </span>
                </p>
              </div>

              <div className="tabular-nums flex min-h-[32px] min-w-[68px] shrink-0 flex-col items-end justify-center text-right text-[12px] leading-[16px] tracking-[0.07px] whitespace-nowrap sm:text-[14px]">
                {selectedPlan.compareAtPrice != null && (
                  <span className="font-medium text-[#6f7882] line-through">
                    {formatMoney(selectedPlan.compareAtPrice)}
                    {selectedPlan.billingCycle}
                  </span>
                )}
                <span className="font-semibold text-[#4e2fd2]">
                  {selectedPlan.price === 0
                    ? 'FREE'
                    : `${formatMoney(selectedPlan.price)}${selectedPlan.billingCycle}`}
                </span>
              </div>
            </div>
          </div>

          {/* Fast Shipping Row */}
          <div className="border-t border-[#ced6de] pt-[15px]">
            <div className="flex items-center justify-between gap-[16px]">
              <div className="flex min-w-0 flex-1 items-center gap-[12px]">
                <div className="flex size-[41px] shrink-0 items-center justify-center rounded-[5px] bg-white">
                  <img
                    src={getAssetSrc(catalog.shipping.iconKey)}
                    alt=""
                    width={29}
                    height={29}
                    className="size-[29px]"
                  />
                </div>
                <p className="text-[12px] font-medium leading-[16px] tracking-[0.07px] text-[#0b0d10] sm:text-[14px]">
                  {catalog.shipping.label}
                </p>
              </div>

              <div className="tabular-nums flex shrink-0 flex-col items-end text-right text-[12px] leading-[16px] tracking-[0.07px] whitespace-nowrap sm:text-[14px]">
                <span className="font-medium text-[#6f7882] line-through">
                  {formatMoney(catalog.shipping.compareAtPrice)}
                </span>
                <span className="font-semibold text-[#4e2fd2]">
                  {catalog.shipping.freeLabel}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Badge, Totals, Savings & CTA */}
        <div className="mt-[4px] flex flex-col gap-[8px]">
          <div className="flex flex-col gap-[4px]">
            <div className="flex items-center justify-between gap-[12px]">
              <img
                src={getAssetSrc(catalog.guarantee.badgeImageKey)}
                alt={catalog.guarantee.badgeAlt}
                className="size-[78px] shrink-0 object-contain"
              />

              <div className="flex flex-col items-end justify-center gap-[8px]">
                <div
                  aria-hidden={totals.saleTotal <= 0}
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                    totals.saleTotal > 0
                      ? 'grid-rows-[1fr] opacity-100'
                      : 'pointer-events-none grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="rounded-[3px] bg-[#4e2fd2] px-[8px] py-[5px]">
                      <p className="tabular-nums text-[12px] font-medium leading-none tracking-[-0.3px] text-white whitespace-nowrap">
                        {catalog.guarantee.financingPrefix}{' '}
                        {formatMoney(totals.monthlyEstimate)}/mo
                      </p>
                    </div>
                  </div>
                </div>

                <div className="tabular-nums flex items-baseline gap-[8px] whitespace-nowrap">
                  {totals.compareAtTotal > totals.saleTotal && (
                    <span className="text-[18px] font-medium leading-[20px] tracking-[0.045px] text-[#6f7882] line-through">
                      {formatMoney(totals.compareAtTotal)}
                    </span>
                  )}
                  <span
                    key={totals.saleTotal.toFixed(2)}
                    className="text-[24px] font-bold leading-[32px] tracking-[-0.03px] text-[#4e2fd2] animate-number-tick"
                  >
                    {formatMoney(totals.saleTotal)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-[6px] pt-[10px]">
              <div
                aria-hidden={totals.savingsTotal <= 0}
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                  totals.savingsTotal > 0
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'pointer-events-none grid-rows-[0fr] opacity-0'
                }`}
              >
                <div className="overflow-hidden">
                  <p className="text-center text-[12px] font-semibold leading-snug tracking-[-0.056px] text-[#0aa288]">
                    Congrats! You’re saving {formatMoney(totals.savingsTotal)} on
                    your security bundle!
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isCheckingOut}
                onClick={onCheckout}
                className="flex h-[48px] w-full items-center justify-center rounded-[4px] bg-[#4e2fd2] px-[16px] text-[17px] font-bold text-white transition-all duration-150 hover:bg-[#3f23b5] active:scale-[0.99] disabled:opacity-70"
              >
                {isCheckingOut ? 'Confirming bundle...' : catalog.guarantee.checkoutLabel}
              </button>
              {checkoutError && (
                <p role="alert" className="text-center text-[12px] font-medium text-[#b42318]">
                  {checkoutError}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col items-center gap-[6px]">
            <button
              type="button"
              onClick={onSaveForLater}
              className="border-0 bg-transparent p-0 text-center text-[12px] italic leading-[1.2] tracking-[-0.016px] text-[#484848] underline hover:text-[#4e2fd2] sm:text-[14px]"
            >
              {catalog.guarantee.saveLabel}
            </button>

            <div
              aria-hidden={!saveFeedback}
              className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                saveFeedback
                  ? 'grid-rows-[1fr] opacity-100'
                  : 'pointer-events-none grid-rows-[0fr] opacity-0'
              }`}
            >
              <div className="overflow-hidden">
                <p
                  role="status"
                  className={`text-center text-[12px] font-medium ${
                    saveFeedback?.startsWith('Could not save')
                      ? 'text-[#b42318]'
                      : 'text-[#0aa288]'
                  }`}
                >
                  {saveFeedback}
                </p>
              </div>
            </div>

            <div
              aria-hidden={!hasSavedState}
              className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                hasSavedState
                  ? 'grid-rows-[1fr] opacity-100'
                  : 'pointer-events-none grid-rows-[0fr] opacity-0'
              }`}
            >
              <div className="overflow-hidden">
                <button
                  type="button"
                  tabIndex={hasSavedState ? 0 : -1}
                  onClick={onResetToDefault}
                  className="border-0 bg-transparent p-0 text-[11px] font-medium text-[#6f7882] underline hover:text-[#0b0d10]"
                >
                  Reset to recommended bundle
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
