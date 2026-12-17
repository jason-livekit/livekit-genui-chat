import * as React from 'react';
import type { ReactNode } from 'react';

import { cn } from '../../../lib/utils';
import { Input, type InputProps } from '../../Input';
import { useFieldContext, useStore } from '../hooks/form-context';
import { FieldErrors } from './shared/FieldErrors';
import { descriptionId, LabelWithHelp, type LabelWithHelpProps } from './shared/LabelWithHelp';

type TextFieldProps = LabelWithHelpProps &
  Pick<
    InputProps,
    'className' | 'placeholder' | 'readOnly' | 'onBlur' | 'maxLength' | 'pattern'
  > & {
    type?: 'text' | 'email' | 'password' | 'date' | 'month' | 'number';
    size?: 'small' | 'medium';
    prefix?: ReactNode;
    affix?: ReactNode;
    disabled?: boolean;
  };

export default function TextField(props: TextFieldProps) {
  const field = useFieldContext<string>();
  // Subscribe to the value. With the React Compiler on, reading it off the
  // field during render is frozen by a memo keyed on the stable `field`.
  const fieldValue = useStore(field.store, (s) => s.value);
  const isSubmitting = useStore(field.form.store, (state) => state.isSubmitting);
  const type = props.type ?? 'text';
  const size = props.size ?? 'small';
  const errors = field.state.meta.errors;
  const hasErrors = errors.length > 0;
  const value = fieldValue === undefined ? '' : fieldValue;

  return (
    <div className={cn('flex flex-col gap-2', props.className)}>
      <LabelWithHelp
        size={size}
        label={props.label}
        description={props.description}
        tooltip={props.tooltip}
      />
      <div className="relative inline-flex items-center gap-2">
        {props.prefix}
        <Input
          id={field.name}
          name={field.name}
          type={type}
          value={value}
          onChange={(event) => field.handleChange(event.target.value)}
          placeholder={props.placeholder}
          disabled={props.disabled || isSubmitting}
          readOnly={props.readOnly}
          className={cn('text-xs', hasErrors && 'border-fgSerious1')}
          onBlur={props.onBlur}
          maxLength={props.maxLength}
          pattern={props.pattern}
          aria-invalid={hasErrors || undefined}
          aria-describedby={props.description ? descriptionId(field.name) : undefined}
        />
        {props.affix}
      </div>
      <FieldErrors errors={errors} />
    </div>
  );
}
