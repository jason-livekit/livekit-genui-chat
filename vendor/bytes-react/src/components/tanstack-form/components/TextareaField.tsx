import * as React from 'react';

import { cn } from '../../..';
import { Textarea, type TextareaProps } from '../../Textarea';
import { useFieldContext, useStore } from '../hooks/form-context';
import { FieldErrors } from './shared/FieldErrors';
import { descriptionId, LabelWithHelp, type LabelWithHelpProps } from './shared/LabelWithHelp';

type TextareaFieldProps = LabelWithHelpProps &
  Pick<TextareaProps, 'placeholder' | 'disabled'> & {
    rows?: number;
    size?: 'small' | 'medium';
    hasBorder?: boolean;
  };

export default function TextareaField(props: TextareaFieldProps) {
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
      <Textarea
        id={field.name}
        name={field.name}
        rows={props.rows}
        value={fieldValue === undefined ? '' : fieldValue}
        onChange={(event) => field.handleChange(event.target.value)}
        placeholder={props.placeholder}
        disabled={props.disabled || isSubmitting}
        size={props.size}
        hasBorder={props.hasBorder}
        aria-describedby={props.description ? descriptionId(field.name) : undefined}
      />
      <FieldErrors errors={errors} />
    </div>
  );
}
