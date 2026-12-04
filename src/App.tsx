import { useCallback, useMemo, useRef, useState } from 'react';
import { AccordionStep } from './components/AccordionStep';
import { CheckoutModal, LearnMoreModal } from './components/Modals';
import { PlanSelector } from './components/PlanSelector';
import { ProductCard } from './components/ProductCard';
import { ReviewPanel } from './components/ReviewPanel';
import rawCatalog from './data/bundleData.json';
import type { BundleCatalog, ProductItem, StepId } from './types/bundle';
import {
  buildInitialState,
  calculateBundleTotals,
  clearSavedState,
  getQtyKey,
  getReviewLinesByCategory,
  getStepSelectedCount,
  loadSavedState,
  saveSystemState,
} from './utils/bundlePricing';

const catalog = rawCatalog as BundleCatalog;

export function App() {
  const initialLoad = useMemo(() => loadSavedState(catalog), []);

  const [state, setState] = useState(initialLoad.state);
  const [hasSavedState, setHasSavedState] = useState(
    initialLoad.restoredFromStorage,
  );
  const [saveFeedback, setSaveFeedback] = useState<string | null>(
    initialLoad.restoredFromStorage ? 'Restored your saved system.' : null,
  );
  const [learnMoreProduct, setLearnMoreProduct] = useState<ProductItem | null>(
    null,
  );
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  const reviewRef = useRef<HTMLDivElement | null>(null);

  const selectedPlan = useMemo(
    () =>
      catalog.plans.find((p) => p.id === state.selectedPlanId) ??
      catalog.plans[0],
    [state.selectedPlanId],
  );

  const groupedReviewLines = useMemo(
    () => getReviewLinesByCategory(catalog, state.quantities),
    [state.quantities],
  );

  const allReviewLines = useMemo(
    () => [
      ...groupedReviewLines.cameras,
      ...groupedReviewLines.sensors,
      ...groupedReviewLines.accessories,
    ],
    [groupedReviewLines],
  );

  const totals = useMemo(
    () => calculateBundleTotals(catalog, state.quantities, selectedPlan),
    [state.quantities, selectedPlan],
  );

  const handleToggleStep = useCallback((stepId: StepId) => {
    setState((prev) => ({
      ...prev,
      openStepId: prev.openStepId === stepId ? null : stepId,
    }));
  }, []);

  const handleNextStep = useCallback((nextStepId?: StepId) => {
    if (nextStepId) {
      setState((prev) => ({ ...prev, openStepId: nextStepId }));
    } else {
      setState((prev) => ({ ...prev, openStepId: null }));
      reviewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleSelectVariant = useCallback(
    (productId: string, variantId: string) => {
      setState((prev) => ({
        ...prev,
        activeVariants: {
          ...prev.activeVariants,
          [productId]: variantId,
        },
      }));
    },
    [],
  );

  const handleChangeQty = useCallback(
    (productId: string, variantId: string | null, delta: number) => {
      const product = catalog.products.find((p) => p.id === productId);
      if (!product || product.locked) return;

      const minQty = product.minQty ?? 0;
      const maxQty = product.maxQty ?? 99;
      const key = getQtyKey(productId, variantId);

      setState((prev) => {
        const current = prev.quantities[key] ?? 0;
        const nextQty = Math.min(maxQty, Math.max(minQty, current + delta));
        if (nextQty === current) return prev;

        return {
          ...prev,
          quantities: {
            ...prev.quantities,
            [key]: nextQty,
          },
        };
      });
      setSaveFeedback(null);
    },
    [],
  );

  const handleSelectPlan = useCallback((planId: string) => {
    setState((prev) => ({
      ...prev,
      selectedPlanId: planId,
    }));
    setSaveFeedback(null);
  }, []);

  const handleSaveForLater = useCallback(() => {
    const saved = saveSystemState(state);
    setState(saved);
    setHasSavedState(true);
    setSaveFeedback(
      'System saved! Your configuration will be restored on your next visit.',
    );
  }, [state]);

  const handleResetToDefault = useCallback(() => {
    clearSavedState();
    setState(buildInitialState(catalog));
    setHasSavedState(false);
    setSaveFeedback(null);
  }, []);

  return (
    <div className="min-h-screen bg-white">
      <main className="mx-auto w-full max-w-[1196px] pb-[32px] pt-[31px] sm:px-[20px] lg:px-0 lg:py-[49px]">
        {/* Mobile Header (matches iPhone frame in Figma) */}
        <h1 className="mb-[20px] px-[21px] text-center text-[31.875px] font-bold leading-[1.1] tracking-[-0.064px] text-[#1f1f1f] lg:hidden">
          {catalog.heading}
        </h1>

        <div className="flex flex-col items-start gap-[24px] lg:flex-row lg:gap-[29px]">
          {/* Left Column: 4-Step Accordion Builder */}
          <div className="flex w-full flex-col gap-[13px] lg:w-[768px] lg:shrink-0">
            {catalog.steps.map((step) => {
              const isOpen = state.openStepId === step.id;
              const selectedCount = getStepSelectedCount(
                step.id,
                catalog,
                state.quantities,
                state.selectedPlanId,
              );
              const stepProducts = catalog.products.filter(
                (p) => p.stepId === step.id,
              );

              return (
                <AccordionStep
                  key={step.id}
                  step={step}
                  isOpen={isOpen}
                  selectedCount={selectedCount}
                  onToggle={() => handleToggleStep(step.id)}
                  onNext={() => handleNextStep(step.nextStepId)}
                >
                  {step.id === 'plan' ? (
                    <PlanSelector
                      plans={catalog.plans}
                      selectedPlanId={state.selectedPlanId}
                      onSelectPlan={handleSelectPlan}
                    />
                  ) : (
                    <div className="grid grid-cols-1 gap-[15px] md:grid-cols-2">
                      {stepProducts.map((product, index) => {
                        const isOddLastCard =
                          stepProducts.length % 2 === 1 &&
                          index === stepProducts.length - 1;

                        return (
                          <ProductCard
                            key={product.id}
                            product={product}
                            quantities={state.quantities}
                            activeVariantId={state.activeVariants[product.id]}
                            onSelectVariant={handleSelectVariant}
                            onChangeQty={handleChangeQty}
                            onLearnMore={setLearnMoreProduct}
                            isCenteredOddCard={isOddLastCard}
                          />
                        );
                      })}
                    </div>
                  )}
                </AccordionStep>
              );
            })}
          </div>

          {/* Right Column: Live Review Summary */}
          <div ref={reviewRef} className="w-full lg:w-[399px] lg:shrink-0">
            <ReviewPanel
              catalog={catalog}
              groupedLines={groupedReviewLines}
              selectedPlan={selectedPlan}
              totals={totals}
              onChangeQty={handleChangeQty}
              onCheckout={() => setIsCheckoutOpen(true)}
              onSaveForLater={handleSaveForLater}
              onResetToDefault={handleResetToDefault}
              saveFeedback={saveFeedback}
              hasSavedState={hasSavedState}
            />
          </div>
        </div>
      </main>

      <LearnMoreModal
        product={learnMoreProduct}
        onClose={() => setLearnMoreProduct(null)}
      />

      <CheckoutModal
        isOpen={isCheckoutOpen}
        lines={allReviewLines}
        selectedPlan={selectedPlan}
        totals={totals}
        onClose={() => setIsCheckoutOpen(false)}
      />
    </div>
  );
}

export default App;
