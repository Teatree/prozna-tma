import { isValidDecimalInput } from "@/utils/validation";

interface OrderFormProps {
  size: string;
  onSizeChange: (value: string) => void;
  limitPrice: string;
  onLimitPriceChange: (value: string) => void;
  orderType: "market" | "limit";
  currentPrice: number;
  isSubmitting: boolean;
  isLoadingTickSize: boolean;
}

/**
 * Validates price input for limit orders
 * - Only allows numbers and one decimal point
 * - Maximum 1 decimal place (e.g., 0.5, 0.1, but not 0.55)
 * - Price must be between 0 and 1 (representing 0¢ to 100¢)
 */
const isValidPriceInput = (value: string): boolean => {
  // Allow empty string
  if (value === "") return true;
  
  // Only allow digits and at most one decimal point
  if (!/^[0-9]*\.?[0-9]*$/.test(value)) return false;
  
  // Check decimal places - max 1 decimal
  const parts = value.split(".");
  if (parts.length === 2 && parts[1].length > 1) return false;
  
  // If it's a complete number, check range (0 to 1)
  const num = parseFloat(value);
  if (!isNaN(num) && num > 1) return false;
  
  return true;
};

export default function OrderForm({
  size,
  onSizeChange,
  limitPrice,
  onLimitPriceChange,
  orderType,
  currentPrice,
  isSubmitting,
  isLoadingTickSize,
}: OrderFormProps) {
  const handleSizeChange = (value: string) => {
    if (isValidDecimalInput(value)) {
      onSizeChange(value);
    }
  };

  const handleLimitPriceChange = (value: string) => {
    if (isValidPriceInput(value)) {
      onLimitPriceChange(value);
    }
  };

  const priceInCents = Math.round(currentPrice * 100);

  return (
    <>
      {/* Current Price */}
      <div className="mb-4 bg-white/5 rounded-lg p-3">
        <p className="text-xs text-gray-400 mb-1">Current Market Price</p>
        <p className="text-lg font-bold">{priceInCents}¢</p>
      </div>

      {/* Size Input */}
      <div className="mb-4">
        <label className="block text-sm text-gray-400 mb-2">
          Size (shares)
        </label>
        <input
          type="text"
          value={size}
          onChange={(e) => handleSizeChange(e.target.value)}
          placeholder="0"
          className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:border-blue-500 text-white"
          disabled={isSubmitting}
        />
      </div>

      {/* Limit Price Input */}
      {orderType === "limit" && (
        <div className="mb-4">
          <label className="block text-sm text-gray-400 mb-2">
            Limit Price
            {isLoadingTickSize && (
              <span className="ml-2 text-xs text-blue-400">
                Loading tick size...
              </span>
            )}
          </label>
          <div className="relative">
            <input
              type="text"
              inputMode="decimal"
              value={limitPrice}
              onChange={(e) => handleLimitPriceChange(e.target.value)}
              placeholder="0.5"
              className="w-full px-4 py-2 pr-8 bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:border-blue-500 text-white"
              disabled={isSubmitting || isLoadingTickSize}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">
              {limitPrice ? `${Math.round(parseFloat(limitPrice || "0") * 100)}¢` : ""}
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-1">
            Enter price as decimal (0.01 = 1¢, 0.5 = 50¢, 0.99 = 99¢)
          </p>
        </div>
      )}
    </>
  );
}
