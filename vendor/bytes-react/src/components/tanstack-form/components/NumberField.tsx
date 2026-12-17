import * as React from 'react';

import { Input, type InputProps } from '../../Input';
import { useFieldContext, useStore } from '../hooks/form-context';
import { FieldErrors } from './shared/FieldErrors';
import { descriptionId, LabelWithHelp, type LabelWithHelpProps } from './shared/LabelWithHelp';

type NumberFieldProps = LabelWithHelpProps &
  Pick<InputProps, 'placeholder' | 'disabled' | 'min' | 'max' | 'step'>;

export default function NumberField(props: NumberFieldProps) {
  const field = useFieldContext<string>();
  // Subscribe to the value. With the React Compiler on, reading it off the
  // field during render is frozen by a memo keyed on the stable `field`.
  const fieldValue = useStore(field.store, (s) => s.value);
  const isSubmitting = useStore(field.form.store, (state) => state.isSubmitting);
  const errors = field.state.meta.errors;

  return (
    <div className="flex flex-col gap-2">
      <LabelWithHelp label={props.label} description={props.description} tooltip={props.tooltip} />
      <Input
        id={field.name}
        name={field.name}
        type="number"
        value={fieldValue === undefined ? '' : fieldValue}
        onChange={(event) => field.handleChange(event.target.value)}
        placeholder={props.placeholder}
        min={props.min}
        max={props.max}
        step={props.step}
        disabled={props.disabled || isSubmitting}
        className="text-xs"
        aria-describedby={props.description ? descriptionId(field.name) : undefined}
      />
      <FieldErrors errors={errors} />
    </div>
  );
}
