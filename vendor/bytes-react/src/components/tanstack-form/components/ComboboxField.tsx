import { cn } from '../../../lib';
import type { ComboboxEmptyMessage, ComboboxOption } from '../../Combobox';
import { Combobox } from '../../Combobox';
import { useFieldContext, useStore } from '../hooks/form-context';
import { FieldErrors } from './shared/FieldErrors';
import { descriptionId, LabelWithHelp, type LabelWithHelpProps } from './shared/LabelWithHelp';

type ComboboxFieldProps = LabelWithHelpProps & {
  options: ComboboxOption[];
  placeholder?: string;
  onOpenChange?: (open: boolean) => void;
  noOptionsMessage?: ComboboxEmptyMessage;
  noResultsMessage?: ComboboxEmptyMessage;
  disabled?: boolean;
  size?: 'small' | 'medium';
};

export default function ComboboxField(props: ComboboxFieldProps) {
  const field = useFieldContext<string>();
  // Subscribe to the value. With the React Compiler on, reading it off the
  // field during render is frozen by a memo keyed on the stable `field`.
  const fieldValue = useStore(field.store, (s) => s.value);
  const isSubmitting = useStore(field.form.store, (state) => state.isSubmitting);
  const errors = field.state.meta.errors;

  return (
    <div className={cn('flex flex-col gap-2', props.className)}>
      <LabelWithHelp
        label={props.label}
        description={props.description}
        tooltip={props.tooltip}
        size={props.size}
      />
      <Combobox
        // LabelWithHelp renders <Label htmlFor={field.name}>, so the input has
        // to carry that id or the label labels nothing — the field would be
        // unreachable by accessible name for assistive tech and for tests.
        id={field.name}
        options={props.options}
        value={fieldValue}
        onValueChange={(value) => field.handleChange(value)}
        onOpenChange={props.onOpenChange}
        placeholder={props.placeholder}
        noOptionsMessage={props.noOptionsMessage}
        noResultsMessage={props.noResultsMessage}
        disabled={props.disabled || isSubmitting}
        aria-describedby={props.description ? descriptionId(field.name) : undefined}
      />
      <FieldErrors errors={errors} />
    </div>
  );
}
