import * as React from 'react';

import { cn } from '../../../lib/utils';
import { Input } from '../../Input';
import { Label } from '../../Label';
import { useFieldContext, useStore } from '../hooks/form-context';
import { FieldErrors } from './shared/FieldErrors';
import { descriptionId, LabelWithHelp, type LabelWithHelpProps } from './shared/LabelWithHelp';

export type RadioGroupLargeDescribedOption = {
  value: string;
  label: string | React.ReactNode;
  description?: string;
  icon?: React.ComponentType<{ className?: string }>;
};

export type RadioGroupLargeDescribedGroup = {
  title?: string;
  options: RadioGroupLargeDescribedOption[];
};

type RadioGroupLargeDescribedFieldProps = LabelWithHelpProps & {
  readOnly?: boolean;
  disabled?: boolean;
} & (
    | { options: RadioGroupLargeDescribedOption[]; groups?: undefined }
    | { groups: RadioGroupLargeDescribedGroup[]; options?: undefined }
  );

export default function RadioGroupLargeDescribedField(props: RadioGroupLargeDescribedFieldProps) {
  const field = useFieldContext<string>();
  // Subscribe to the value. With the React Compiler on, reading it off the
  // field during render is frozen by a memo keyed on the stable `field`.
  const fieldValue = useStore(field.store, (s) => s.value);
  const isSubmitting = useStore(field.form.store, (state) => state.isSubmitting);
  const errors = field.state.meta.errors;

  const renderOption = (option: RadioGroupLargeDescribedOption) => {
    const Icon = option.icon;
    return (
      <Label
        data-selected={fieldValue === option.value}
        key={option.value}
        className={cn(
          `text-fg2 data-[selected=true]:bg-bgAccentPrimary1 data-[selected=true]:text-fgAccentPrimary1 group flex w-full cursor-pointer gap-3 rounded p-2 font-normal transition-shadow duration-200 ease-in-out data-[selected=true]:font-semibold`,
          'border-separator1 data-[selected=true]:border-separatorAccentPrimary ring-offset-bg1 ring-fgAccentPrimary1 border ring-offset-1',
          'data-[selected=true]:ring',
          props.readOnly
            ? 'text-fg4 data-[selected=true]:text-separatorAccentPrimary cursor-default'
            : 'data-[selected=true]:bg-bgAccentPrimary1',
          {
            'cursor-not-allowed opacity-50': isSubmitting,
          },
        )}
      >
        {Icon && (
          <Icon className="text-fg2 group-data-[selected=true]:text-fgAccentPrimary1 size-5 shrink-0" />
        )}
        <div className="flex flex-1 flex-col gap-1 text-xs">
          <div className="font-semibold">{option.label}</div>
          {option.description && (
            <div className="text-fg3 group-data-[selected=true]:text-fgAccentPrimary2">
              {option.description}
            </div>
          )}
        </div>
        <Input
          readOnly={props.readOnly}
          disabled={props.disabled || props.readOnly || isSubmitting}
          className="group-data-[selected=true]:!border-fgAccentPrimary1 group-data-[selected=true]:ring-fgAccentPrimary1 !h-4 !w-4 !min-w-4 appearance-none !rounded-full !p-0 transition-shadow group-data-[disabled=true]:cursor-not-allowed group-data-[selected=true]:ring-4 group-data-[selected=true]:ring-inset"
          id={`${field.name}-${option.value}`}
          name={field.name}
          type="radio"
          value={option.value}
          checked={fieldValue === option.value}
          onChange={() => field.handleChange(option.value)}
        />
      </Label>
    );
  };

  return (
    <div className="@container flex flex-col gap-2">
      {props.label ? (
        <LabelWithHelp size={props.size} label={props.label} description={props.description} />
      ) : null}
      <fieldset
        className={
          props.groups
            ? 'flex w-full flex-col gap-4'
            : 'grid w-full grid-cols-1 gap-2 @sm:grid-cols-2'
        }
        aria-describedby={props.description ? descriptionId(field.name) : undefined}
      >
        {props.groups
          ? props.groups.map((group, index) => (
              <div key={group.title ?? index} className="flex flex-col gap-2">
                {group.title && (
                  <div className="text-fg3 text-xxs text-mono-caps font-semibold">
                    {group.title}
                  </div>
                )}
                <div className="flex flex-col gap-2">{group.options.map(renderOption)}</div>
              </div>
            ))
          : props.options.map(renderOption)}
      </fieldset>
      <FieldErrors errors={errors} />
    </div>
  );
}
