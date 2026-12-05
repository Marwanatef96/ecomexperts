import { getAssetSrc } from '../data/assetMap';

interface QuantityStepperProps {
  quantity: number;
  itemName: string;
  onDecrement: () => void;
  onIncrement: () => void;
  variant?: 'card' | 'review';
  locked?: boolean;
  minQty?: number;
  maxQty?: number;
}

export function QuantityStepper({
  quantity,
  itemName,
  onDecrement,
  onIncrement,
  variant = 'card',
  locked = false,
  minQty = 0,
  maxQty = 99,
}: QuantityStepperProps) {
  const canDecrement = !locked && quantity > minQty;
  const canIncrement = !locked && quantity < maxQty;

  if (variant === 'review') {
    return (
      <div className="flex w-[72px] shrink-0 items-center justify-between py-[4px] rounded-[4px]">
        <button
          type="button"
          onClick={onDecrement}
          disabled={!canDecrement}
          aria-label={`Decrease ${itemName} quantity`}
          className={`flex size-[20px] shrink-0 items-center justify-center rounded-[4px] transition-all duration-150 active:scale-90 ${
            locked || !canDecrement
              ? 'bg-[#f1f1f2] border border-[#ced6de]'
              : 'bg-white hover:bg-[#f0f4f7]'
          }`}
        >
          <img
            src={getAssetSrc(locked || !canDecrement ? 'minus-muted' : 'minus-dark')}
            alt=""
            width={8}
            height={1.6}
            className="block h-[1.6px] w-[8px]"
          />
        </button>

        <span
          key={quantity}
          aria-live="polite"
          className="tabular-nums min-w-[16px] text-center text-[14px] font-semibold leading-[16px] text-[#0b0d10] animate-number-tick"
        >
          {quantity}
        </span>

        <button
          type="button"
          onClick={onIncrement}
          disabled={!canIncrement}
          aria-label={`Increase ${itemName} quantity`}
          className={`flex size-[20px] shrink-0 items-center justify-center rounded-[4px] transition-all duration-150 active:scale-90 ${
            locked || !canIncrement
              ? 'bg-[#f1f1f2] border border-[#ced6de]'
              : 'bg-white hover:bg-[#f0f4f7]'
          }`}
        >
          <img
            src={getAssetSrc(locked || !canIncrement ? 'add-muted' : 'add-dark')}
            alt=""
            width={8}
            height={8}
            className="block size-[8px]"
          />
        </button>
      </div>
    );
  }

  return (
    <div className="flex w-[80px] shrink-0 items-center justify-between py-[4px] rounded-[4px]">
      <button
        type="button"
        onClick={onDecrement}
        disabled={!canDecrement}
        aria-label={`Decrease ${itemName} quantity`}
        className={`flex size-[20px] shrink-0 items-center justify-center rounded-[4px] transition-all duration-150 active:scale-90 ${
          canDecrement
            ? 'bg-[#f0f4f7] hover:bg-[#e3eaf0]'
            : 'bg-white border-2 border-[#e6ebf0]'
        }`}
      >
        <img
          src={getAssetSrc(canDecrement ? 'minus-dark' : 'minus-muted')}
          alt=""
          width={8}
          height={1.6}
          className="block h-[1.6px] w-[8px]"
        />
      </button>

      <span
        key={quantity}
        aria-live="polite"
        className="tabular-nums min-w-[16px] text-center text-[16px] font-medium leading-[20px] text-[#0b0d10] animate-number-tick"
      >
        {quantity}
      </span>

      <button
        type="button"
        onClick={onIncrement}
        disabled={!canIncrement}
        aria-label={`Increase ${itemName} quantity`}
        className={`flex size-[20px] shrink-0 items-center justify-center rounded-[4px] transition-all duration-150 active:scale-90 ${
          canIncrement
            ? 'bg-[#f0f4f7] hover:bg-[#e3eaf0]'
            : 'bg-[#f1f1f2] border border-[#ced6de]'
        }`}
      >
        <img
          src={getAssetSrc(canIncrement ? 'add-dark' : 'add-muted')}
          alt=""
          width={8}
          height={8}
          className="block size-[8px]"
        />
      </button>
    </div>
  );
}
