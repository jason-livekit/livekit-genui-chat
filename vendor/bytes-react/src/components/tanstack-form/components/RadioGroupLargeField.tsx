import * as React from 'react';

import { cn } from '../../../lib/utils';
import { Input } from '../../Input';
import { Label } from '../../Label';
import { useFieldContext, useStore } from '../hooks/form-context';
import { FieldErrors } from './shared/FieldErrors';
import { descriptionId, LabelWithHelp, type LabelWithHelpProps } from './shared/LabelWithHelp';

type RadioGroupLargeField = LabelWithHelpProps & {
  options: Array<{
    value: string;
    label: string | React.ReactNode;
    disabled?: boolean;
  }>;
  readOnly?: boolean;
  disabled?: boolean;
};

export default function RadioGroupLargeField(props: RadioGroupLargeField) {
  const field = useFieldContext<string>();
  // Subscribe to the value. With the React Compiler on, reading it off the
  // field during render is frozen by a memo keyed on the stable `field`.
  const fieldValue = useStore(field.store, (s) => s.value);
  const isSubmitting = useStore(field.form.store, (state) => state.isSubmitting);
  const errors = field.state.meta.errors;

  return (
    <div className="@container flex flex-col gap-2">
      <LabelWithHelp label={props.label} description={props.description} />
      <fieldset
        className="grid w-full grid-cols-1 gap-2 @sm:grid-cols-2"
        aria-describedby={props.description ? descriptionId(field.name) : undefined}
      >
        {props.options.map((option) => (
          <Label
            data-selected={fieldValue === option.value}
            data-disabled={option.disabled || props.disabled || props.readOnly}
            key={option.value}
            className={cn(
              'leading-4.5 group flex w-full cursor-pointer items-center gap-3 rounded border px-3 py-1.5 font-normal',
              'border-separator1 text-fg2',
              'data-[selected=true]:border-separatorAccentPrimary data-[selected=true]:bg-bgAccentPrimary1 data-[selected=true]:text-fgAccentPrimary1 data-[selected=true]:font-semibold',
              props.readOnly
                ? 'text-fg4 data-[selected=true]:text-separatorAccentPrimary cursor-default'
                : 'data-[selected=true]:bg-bgAccentPrimary1',
            )}
          >
            <Input
              readOnly={props.readOnly}
              disabled={option.disabled || props.disabled || props.readOnly || isSubmitting}
              className="group-data-[selected=true]:!border-fgAccentPrimary1 group-data-[selected=true]:ring-fgAccentPrimary1 !h-4 !w-4 !min-w-4 appearance-none !rounded-full !p-0 transition-shadow group-data-[disabled=true]:cursor-not-allowed group-data-[selected=true]:ring-4 group-data-[selected=true]:ring-inset"
              id={`${field.name}-${option.value}`}
              name={field.name}
              type="radio"
              value={option.value}
              checked={fieldValue === option.value}
              onChange={() => field.handleChange(option.value)}
            />
            {option.label}
          </Label>
        ))}
      </fieldset>
      <FieldErrors errors={errors} />
    </div>
  );
}
