interface RadioOptionProps {
  name: string
  label: string
  checked: boolean
  onSelect: () => void
}

/** 둘 중 하나를 고르는 테두리 있는 라디오 */
export function RadioOption({ name, label, checked, onSelect }: RadioOptionProps) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border border-rule px-4 font-medium has-checked:border-ink has-checked:font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus">
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onSelect}
        className="size-5 accent-ink focus-visible:outline-none"
      />
      {label}
    </label>
  )
}
