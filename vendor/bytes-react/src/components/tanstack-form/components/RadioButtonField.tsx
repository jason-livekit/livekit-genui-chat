import * as React from 'react';

import { Input } from '../../Input';
import { useFieldContext, useStore } from '../hooks/form-context';
import { FieldErrors } from './shared/FieldErrors';
import { descriptionId, LabelWithHelp, type LabelWithHelpProps } from './shared/LabelWithHelp';

type RadioButtonFieldProps = LabelWithHelpProps & {
  options: Array<{
    value: string;
    label: string;
  }>;
  disabled?: boolean;
};

export default function RadioButtonField(props: RadioButtonFieldProps) {
  const field = useFieldContext<string>();
  // Subscribe to the value. With the React Compiler on, reading it off the
  // field during render is frozen by a memo keyed on the stable `field`.
  const fieldValue = useStore(field.store, (s) => s.value);
  const isSubmitting = useStore(field.form.store, (state) => state.isSubmitting);
  const errors = field.state.meta.errors;

  return (
    <div className="flex flex-col gap-2">
      <LabelWithHelp label={props.label} description={props.description} tooltip={props.tooltip} />
      <fieldset
        className="text-fg1 flex gap-4 text-sm"
        aria-describedby={props.description ? descriptionId(field.name) : undefined}
      >
        {props.options.map((option) => (
          <label key={option.value} className="flex items-center gap-2">
            <Input
              id={`${field.name}-${option.value}`}
              name={field.name}
              type="radio"
              value={option.value}
              checked={fieldValue === option.value}
              onChange={() => field.handleChange(option.value)}
              disabled={props.disabled || isSubmitting}
              className="checked:!border-fgAccentPrimary1 checked:ring-fgAccentPrimary1 !h-4 !w-4 !min-w-4 appearance-none !rounded-full !p-0 transition-shadow checked:ring-4 checked:ring-inset"
            />
            {option.label}
          </label>
        ))}
      </fieldset>
      <FieldErrors errors={errors} />
    </div>
  );
}
