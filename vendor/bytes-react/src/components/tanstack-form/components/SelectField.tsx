import * as React from 'react';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../Select';
import { useFieldContext, useStore } from '../hooks/form-context';
import { FieldErrors } from './shared/FieldErrors';
import { descriptionId, LabelWithHelp, type LabelWithHelpProps } from './shared/LabelWithHelp';

export type SelectFieldProps = LabelWithHelpProps & {
  label?: React.ReactNode;
  options: Array<{
    value: string;
    label: string | React.ReactNode;
    description?: string;
    disabled?: boolean;
  }>;
  placeholder?: string;
  disabled?: boolean;
  size?: 'small' | 'medium';
  onOpenChange?: (open: boolean) => void;
};

export default function SelectField(props: SelectFieldProps) {
  const field = useFieldContext<string>();
  // Subscribe to the value. With the React Compiler on, reading it off the
  // field during render is frozen by a memo keyed on the stable `field`.
  const fieldValue = useStore(field.store, (s) => s.value);
  const isSubmitting = useStore(field.form.store, (state) => state.isSubmitting);
  const errors = field.state.meta.errors;
  const selectedOption = props.options.find((option) => option.value === fieldValue);

  return (
    <div className="flex flex-col gap-2">
      <LabelWithHelp
        label={props.label}
        description={props.description}
        tooltip={props.tooltip}
        size={props.size}
      />
      <fieldset className="flex gap-2">
        <Select
          value={fieldValue}
          onValueChange={(value) => field.handleChange(value)}
          disabled={props.disabled || isSubmitting}
          onOpenChange={props.onOpenChange}
        >
          <SelectTrigger
            // LabelWithHelp labels this id, which also gives the trigger its accessible name.
            id={field.name}
            className="w-full px-3 py-1 text-xs"
            aria-describedby={props.description ? descriptionId(field.name) : undefined}
          >
            {/*
             * Pass the selected label as children so React-node labels (e.g.
             * ValueDecorator) render in the trigger on first paint. SelectValue
             * otherwise portals ItemText from SelectContent, which is not in
             * the document until the list is opened.
             */}
            <SelectValue placeholder={props.placeholder}>{selectedOption?.label}</SelectValue>
          </SelectTrigger>
          <SelectContent className="max-w-min">
            {props.options.map((option) => (
              <SelectItem
                value={option.value}
                key={option.value}
                description={option.description}
                disabled={option.disabled}
                className="text-xs"
              >
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </fieldset>
      <FieldErrors errors={errors} />
    </div>
  );
}
