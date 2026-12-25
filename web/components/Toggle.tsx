import { Switch } from "radix-ui";

type Props = {
  id?: string;
  label?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  colour?: string;
};

export default function Toggle({ id, label, checked, onChange, disabled, colour = "var(--ink)" }: Props) {
  return (
    <Switch.Root
      id={id}
      aria-label={label}
      checked={checked}
      onCheckedChange={onChange}
      disabled={disabled}
      style={checked ? { background: colour, borderColor: colour } : undefined}
      className="relative h-5 w-9 shrink-0 rounded-full border border-muted before:absolute before:-inset-2 disabled:opacity-60"
    >
      <Switch.Thumb className="block size-3.5 translate-x-0.5 rounded-full bg-muted transition-transform data-[state=checked]:translate-x-[1.125rem] data-[state=checked]:bg-page motion-reduce:transition-none" />
    </Switch.Root>
  );
}
