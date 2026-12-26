import { RadioGroup } from "radix-ui";
import type { ReactNode } from "react";

type Props = {
  label: string;
  value: string;
  options: { value: string; label: string; icon?: ReactNode }[];
  onChange: (value: string) => void;
  disabled?: boolean;
};

export default function Segmented({ label, value, options, onChange, disabled }: Props) {
  return (
    <RadioGroup.Root
      aria-label={label}
      value={value}
      onValueChange={onChange}
      disabled={disabled}
      className="type-data flex flex-wrap gap-1.5 text-sm"
    >
      {options.map((option) => (
        <RadioGroup.Item
          key={option.value}
          value={option.value}
          className="flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-1.5 text-muted hover:border-muted hover:text-ink data-[state=checked]:border-ink data-[state=checked]:bg-ink data-[state=checked]:text-page"
        >
          {option.icon}
          {option.label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
