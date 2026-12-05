import { getAssetSrc } from '../data/assetMap';
import type { ProductItem } from '../types/bundle';
import { formatMoney, getProductTotalQty, getQtyKey } from '../utils/bundlePricing';
import { QuantityStepper } from './QuantityStepper';

interface ProductCardProps {
  product: ProductItem;
  quantities: Record<string, number>;
  activeVariantId?: string;
  onSelectVariant: (productId: string, variantId: string) => void;
  onChangeQty: (productId: string, variantId: string | null, delta: number) => void;
  onLearnMore: (product: ProductItem) => void;
  isCenteredOddCard?: boolean;
}

export function ProductCard({
  product,
  quantities,
  activeVariantId,
  onSelectVariant,
  onChangeQty,
  onLearnMore,
  isCenteredOddCard = false,
}: ProductCardProps) {
  const hasVariants = product.variants.length > 0;
  const currentVariant = hasVariants
    ? (product.variants.find((v) => v.id === activeVariantId) ?? product.variants[0])
    : null;

  const activeQtyKey = getQtyKey(product.id, currentVariant?.id ?? null);
  const currentVariantQty = quantities[activeQtyKey] ?? 0;
  const totalProductQty = getProductTotalQty(product, quantities);
  const isSelected = totalProductQty > 0;

  const displayImageSrc = getAssetSrc(
    currentVariant ? currentVariant.imageKey : product.imageKey,
  );

  return (
    <article
      className={`group bg-white rounded-[10px] p-[11px] flex items-center gap-[13px] sm:gap-[16px] transition-all duration-200 hover:shadow-[0_4px_14px_rgba(11,13,16,0.06)] ${
        isSelected
          ? 'border-2 border-[rgba(78,47,210,0.7)]'
          : 'border-2 border-transparent hover:border-[#e6ebf0]'
      } ${isCenteredOddCard ? 'md:col-span-2 md:w-[360px] md:mx-auto' : ''}`}
    >
      {/* Left: Product Image + Optional Discount Badge */}
      <div className="relative flex h-[120px] w-[84px] shrink-0 items-center justify-center overflow-hidden rounded-[5px] bg-white sm:h-[137px] sm:w-[101px] lg:w-[88px] xl:w-[101px]">
        <img
          key={displayImageSrc}
          src={displayImageSrc}
          alt={
            currentVariant ? `${product.name} - ${currentVariant.label}` : product.name
          }
          className="max-h-full max-w-full object-contain transition-transform duration-200 group-hover:scale-[1.03] animate-image-crossfade"
        />
        {product.badge && (
          <span className="absolute left-0 top-0 rounded-[10px] bg-[#4e2fd2] px-[6px] py-[2px] text-center text-[12px] font-semibold leading-normal text-white">
            {product.badge}
          </span>
        )}
      </div>

      {/* Right: Details, Variants, Stepper & Price */}
      <div className="flex min-w-0 flex-1 flex-col gap-[10px]">
        <div className="flex flex-col gap-[8px] tracking-[0.4px]">
          <h3 className="text-[16px] font-semibold leading-[1.15] text-[#1f1f1f]">
            {product.name}
          </h3>
          <p className="text-[12px] font-medium leading-[1.3] text-[rgba(31,31,31,0.75)]">
            {product.description}{' '}
            <button
              type="button"
              onClick={() => onLearnMore(product)}
              className="inline border-0 bg-transparent p-0 text-[12px] font-medium text-[#0000ee] underline hover:opacity-80"
            >
              Learn More
            </button>
          </p>
        </div>

        {/* Variant Chips */}
        {hasVariants && (
          <div className="flex flex-wrap items-center gap-[6px]" role="radiogroup" aria-label={`${product.name} color options`}>
            {product.variants.map((variant) => {
              const isChipActive = currentVariant?.id === variant.id;
              const variantQty = quantities[getQtyKey(product.id, variant.id)] ?? 0;

              return (
                <button
                  key={variant.id}
                  type="button"
                  role="radio"
                  aria-checked={isChipActive}
                  onClick={() => onSelectVariant(product.id, variant.id)}
                  className={`relative flex h-[26px] items-center justify-center gap-[2px] rounded-[2px] px-[4px] py-px text-[10px] font-medium tracking-[0.4px] text-[#1f1f1f] transition-all duration-150 active:scale-[0.96] sm:gap-[3px] sm:px-[5px] lg:px-[4px] xl:px-[5px] ${
                    isChipActive
                      ? 'border-[0.5px] border-[#0aa288] bg-[rgba(29,240,187,0.04)]'
                      : 'border-[0.5px] border-[#cccccc] bg-white hover:border-[#999999]'
                  }`}
                  title={
                    variantQty > 0
                      ? `${variant.label} (${variantQty} in bundle)`
                      : variant.label
                  }
                >
                  <img
                    src={getAssetSrc(variant.swatchKey)}
                    alt=""
                    className="size-[22px] shrink-0 rounded-[3px] object-contain"
                  />
                  <span className="leading-none">{variant.label}</span>
                  {variantQty > 0 && !isChipActive && (
                    <span
                      aria-label={`${variantQty} selected`}
                      className="pointer-events-none absolute -right-[3px] -top-[3px] size-[6px] rounded-full bg-[#4e2fd2] ring-1 ring-white animate-fade-in"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Bottom: Stepper + Pricing */}
        <div className="flex items-end justify-between gap-[10px] pt-[2px]">
          <QuantityStepper
            variant="card"
            quantity={currentVariantQty}
            itemName={
              currentVariant ? `${product.name} (${currentVariant.label})` : product.name
            }
            locked={product.locked}
            minQty={product.minQty ?? 0}
            maxQty={product.maxQty ?? 99}
            onDecrement={() =>
              onChangeQty(product.id, currentVariant?.id ?? null, -1)
            }
            onIncrement={() =>
              onChangeQty(product.id, currentVariant?.id ?? null, 1)
            }
          />

          <div className="tabular-nums flex flex-col items-end justify-center text-right text-[16px] leading-none tracking-[0.4px]">
            {product.compareAtPrice != null && (
              <span className="mb-[3px] text-[#d8392b] line-through">
                {formatMoney(product.compareAtPrice)}
              </span>
            )}
            <span
              className={
                product.isFree
                  ? 'font-semibold text-[#4e2fd2]'
                  : 'text-[#575757]'
              }
            >
              {product.isFree ? 'FREE' : formatMoney(product.price)}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
