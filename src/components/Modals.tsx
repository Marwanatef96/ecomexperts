import { useEffect } from 'react';
import { getAssetSrc } from '../data/assetMap';
import type { CheckoutConfirmation } from '../services/bundleApi';
import type { ProductItem } from '../types/bundle';
import { formatMoney } from '../utils/bundlePricing';

interface LearnMoreModalProps {
  product: ProductItem | null;
  onClose: () => void;
}

export function LearnMoreModal({ product, onClose }: LearnMoreModalProps) {
  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="learn-more-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[480px] rounded-[12px] bg-white p-[24px] shadow-xl animate-modal-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-[14px]">
            <div className="flex size-[64px] shrink-0 items-center justify-center rounded-[8px] bg-[#edf4ff] p-[6px]">
              <img
                src={getAssetSrc(product.imageKey)}
                alt={product.name}
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <div>
              {product.badge && (
                <span className="mb-[4px] inline-block rounded-[10px] bg-[#4e2fd2] px-[8px] py-[2px] text-[11px] font-semibold text-white">
                  {product.badge}
                </span>
              )}
              <h3
                id="learn-more-title"
                className="text-[20px] font-semibold text-[#1f1f1f]"
              >
                {product.name}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="rounded-[6px] border border-[#e6ebf0] px-[10px] py-[4px] text-[14px] font-medium text-[#575757] hover:bg-[#f0f4f7]"
          >
            ✕
          </button>
        </div>

        <p className="mt-[14px] text-[14px] leading-[1.45] text-[rgba(31,31,31,0.8)]">
          {product.description}
        </p>

        <ul className="mt-[14px] space-y-[8px] border-t border-[#e6ebf0] pt-[14px] text-[13px] text-[#1f1f1f]">
          {product.learnMoreDetails.map((detail) => (
            <li key={detail} className="flex items-start gap-[8px]">
              <span className="mt-[2px] font-bold text-[#0aa288]">✓</span>
              <span>{detail}</span>
            </li>
          ))}
        </ul>

        <div className="mt-[20px] flex items-center justify-between border-t border-[#e6ebf0] pt-[16px]">
          <div className="tabular-nums flex items-baseline gap-[8px]">
            {product.compareAtPrice != null && (
              <span className="text-[14px] text-[#d8392b] line-through">
                {formatMoney(product.compareAtPrice)}
              </span>
            )}
            <span className="text-[20px] font-bold text-[#4e2fd2]">
              {product.isFree ? 'FREE' : formatMoney(product.price)}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[6px] bg-[#4e2fd2] px-[18px] py-[9px] text-[14px] font-semibold text-white hover:bg-[#3f23b5]"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}

interface CheckoutModalProps {
  confirmation: CheckoutConfirmation | null;
  onClose: () => void;
}

export function CheckoutModal({
  confirmation,
  onClose,
}: CheckoutModalProps) {
  useEffect(() => {
    if (!confirmation) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [confirmation, onClose]);

  if (!confirmation) return null;

  const { orderId, lineItems, selectedPlan, totals, source } = confirmation;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[460px] rounded-[12px] bg-white p-[24px] shadow-xl animate-modal-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-block rounded-full bg-[rgba(10,162,136,0.12)] px-[10px] py-[3px] text-[11px] font-semibold text-[#0aa288]">
              Confirmed · {orderId}
            </span>
            <h3
              id="checkout-modal-title"
              className="mt-[8px] text-[22px] font-semibold text-[#1f1f1f]"
            >
              Order Confirmation
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout preview"
            className="rounded-[6px] border border-[#e6ebf0] px-[10px] py-[4px] text-[14px] font-medium text-[#575757] hover:bg-[#f0f4f7]"
          >
            ✕
          </button>
        </div>

        <p className="mt-[8px] text-[13px] text-[#575757]">
          Your custom Wyze security bundle is ready for checkout
          {source === 'api' ? ' (verified by server API).' : '.'}
        </p>

        <div className="mt-[14px] max-h-[240px] space-y-[8px] overflow-y-auto rounded-[8px] bg-[#edf4ff] p-[14px]">
          {lineItems.map((line) => (
            <div
              key={line.key}
              className="flex items-center justify-between gap-2 text-[13px]"
            >
              <span className="font-medium text-[#0b0d10]">
                {line.quantity}× {line.product.name}
                {line.variantLabel ? ` (${line.variantLabel})` : ''}
              </span>
              <span className="tabular-nums font-semibold text-[#4e2fd2]">
                {line.product.isFree ? 'FREE' : formatMoney(line.lineTotal)}
              </span>
            </div>
          ))}
          <div className="flex items-center justify-between gap-2 border-t border-[#ced6de] pt-[8px] text-[13px]">
            <span className="font-medium text-[#0b0d10]">
              {selectedPlan.namePrefix}
              {selectedPlan.nameHighlight}
            </span>
            <span className="tabular-nums font-semibold text-[#4e2fd2]">
              {selectedPlan.price === 0
                ? 'FREE'
                : `${formatMoney(selectedPlan.price)}${selectedPlan.billingCycle}`}
            </span>
          </div>
        </div>

        <div className="mt-[16px] flex items-center justify-between border-t border-[#e6ebf0] pt-[14px]">
          <div>
            <p className="text-[12px] text-[#6f7882]">
              Bundle Total (You save {formatMoney(totals.savingsTotal)})
            </p>
            <p className="tabular-nums text-[22px] font-bold text-[#4e2fd2]">
              {formatMoney(totals.saleTotal)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[6px] bg-[#4e2fd2] px-[20px] py-[10px] text-[14px] font-bold text-white hover:bg-[#3f23b5]"
          >
            Back to Builder
          </button>
        </div>
      </div>
    </div>
  );
}
