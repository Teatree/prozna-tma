import { cn } from "@/utils/classNames";
import { CARD_STYLES } from "@/constants/ui";

interface CardProps {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
  onClick?: () => void;
}

export default function Card({
  children,
  className,
  hover = false,
  onClick,
}: CardProps) {
  return (
    <div
      className={cn(
        CARD_STYLES,
        hover && "hover:bg-white/10 transition-colors",
        className
      )}
      onClick={onClick}
    >
      {children}
    </div>
  );
}
