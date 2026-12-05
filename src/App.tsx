import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccordionStep } from './components/AccordionStep';
import { CheckoutModal, LearnMoreModal } from './components/Modals';
import { PlanSelector } from './components/PlanSelector';
import { ProductCard } from './components/ProductCard';
import { ReviewPanel } from './components/ReviewPanel';
import rawCatalog from './data/bundleData.json';
import { validateBundleCatalog } from './utils/catalogValidation';
import {
  clearStoredSystemId,
  fetchBundleCatalog,
  fetchSavedSystemFromApi,
  getOrCreateSystemId,
  getSharedSystemIdFromUrl,
  getStoredSystemId,
  saveSystemToApi,
  submitCheckout,
  type CheckoutConfirmation,
} from './services/bundleApi';
import type { BundleCatalog, ProductItem, StepId } from './types/bundle';
import {
  buildInitialState,
  calculateBundleTotals,
  getAllReviewSlotsByCategory,
  getQtyKey,
  getStepSelectedCount,
} from './utils/bundlePricing';
import {
  clearSavedState,
  loadSavedState,
  persistSystemState,
  saveSystemState,
} from './utils/storage';

const initialBundledCatalog = rawCatalog as BundleCatalog;
validateBundleCatalog(initialBundledCatalog);

export function App() {
  const [catalog, setCatalog] = useState<BundleCatalog>(initialBundledCatalog);
  const initialLoad = useMemo(
    () => loadSavedState(initialBundledCatalog),
    [],
  );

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
  const [checkoutConfirmation, setCheckoutConfirmation] =
    useState<CheckoutConfirmation | null>(null);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const reviewRef = useRef<HTMLDivElement | null>(null);

  // Hydrate catalog from /api/bundle and restore any shared/API-saved system
  useEffect(() => {
    let active = true;

    async function hydrateFromBackend() {
      const { catalog: remoteCatalog } = await fetchBundleCatalog();
      if (!active) return;
      setCatalog(remoteCatalog);

      const sharedId = getSharedSystemIdFromUrl();
      if (sharedId) {
        const remoteState = await fetchSavedSystemFromApi(sharedId);
        if (active && remoteState) {
          saveSystemState(remoteState);
          setState(remoteState);
          setHasSavedState(true);
          setSaveFeedback('Restored your saved system.');
          return;
        }
      }

      const storedId = getStoredSystemId();
      if (!initialLoad.restoredFromStorage && storedId) {
        const remoteState = await fetchSavedSystemFromApi(storedId);
        if (!active) return;

        if (remoteState) {
          saveSystemState(remoteState);
          setState(remoteState);
          setHasSavedState(true);
          setSaveFeedback('Restored your saved system.');
        } else {
          clearStoredSystemId();
        }
      }
    }

    void hydrateFromBackend();
    return () => {
      active = false;
    };
  }, [initialLoad.restoredFromStorage]);

  const selectedPlan = useMemo(
    () =>
      catalog.plans.find((p) => p.id === state.selectedPlanId) ??
      catalog.plans[0],
    [catalog.plans, state.selectedPlanId],
  );

  const allReviewSlots = useMemo(
    () => getAllReviewSlotsByCategory(catalog, state.quantities),
    [catalog, state.quantities],
  );

  const totals = useMemo(
    () => calculateBundleTotals(catalog, state.quantities, selectedPlan),
    [catalog, state.quantities, selectedPlan],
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
      setCheckoutError(null);
    },
    [catalog.products],
  );

  const handleSelectPlan = useCallback((planId: string) => {
    setState((prev) => ({
      ...prev,
      selectedPlanId: planId,
    }));
    setSaveFeedback(null);
    setCheckoutError(null);
  }, []);

  const handleSaveForLater = useCallback(async () => {
    const saved = { ...state, savedAt: new Date().toISOString() };
    const localSaved = persistSystemState(saved);
    setState(saved);

    const systemId = getOrCreateSystemId();
    const synced = systemId ? await saveSystemToApi(systemId, saved) : false;
    if (synced && typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('system', systemId);
      window.history.replaceState({}, '', url.toString());
    }
    const didSave = localSaved || synced;
    setHasSavedState(didSave);
    setSaveFeedback(
      didSave
        ? 'System saved! Your configuration will be restored on your next visit.'
        : 'Could not save your system. Check your connection and try again.',
    );
  }, [state]);

  const handleResetToDefault = useCallback(() => {
    clearSavedState();
    clearStoredSystemId();
    setState(buildInitialState(catalog));
    setHasSavedState(false);
    setSaveFeedback(null);

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('system')) {
        url.searchParams.delete('system');
        window.history.replaceState({}, '', url.toString());
      }
    }
  }, [catalog]);

  const handleCheckout = useCallback(async () => {
    setIsCheckingOut(true);
    setCheckoutError(null);
    try {
      const confirmation = await submitCheckout(catalog, state);
      setCheckoutConfirmation(confirmation);
    } catch (error) {
      setCheckoutError(
        error instanceof Error ? error.message : 'Checkout could not be confirmed.',
      );
    } finally {
      setIsCheckingOut(false);
    }
  }, [catalog, state]);

  return (
    <div className="min-h-screen bg-white">
      <main className="mx-auto w-full max-w-[1196px] pb-[32px] pt-[31px] sm:px-[20px] xl:px-0 lg:py-[49px]">
        {/* Mobile Header (matches iPhone frame in Figma) */}
        <h1 className="mb-[20px] px-[21px] text-center text-[31.875px] font-bold leading-[1.1] tracking-[-0.064px] text-[#1f1f1f] lg:hidden">
          {catalog.heading}
        </h1>

        <div className="flex flex-col items-start gap-[24px] lg:flex-row lg:gap-[24px] xl:gap-[29px]">
          {/* Left Column: 4-Step Accordion Builder */}
          <div className="flex w-full flex-col gap-[13px] lg:min-w-0 lg:flex-1 xl:w-[768px] xl:flex-none">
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
          <div ref={reviewRef} className="w-full lg:w-[360px] lg:shrink-0 xl:w-[399px]">
            <ReviewPanel
              catalog={catalog}
              allSlotsByCategory={allReviewSlots}
              selectedPlan={selectedPlan}
              totals={totals}
              onChangeQty={handleChangeQty}
              onCheckout={handleCheckout}
              isCheckingOut={isCheckingOut}
              checkoutError={checkoutError}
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
        confirmation={checkoutConfirmation}
        onClose={() => setCheckoutConfirmation(null)}
      />
    </div>
  );
}

export default App;
