import * as React from 'react';
import type { Checkbox as CheckboxPrimitive } from 'radix-ui';

import { cn } from '../../../lib/utils';
import { CheckboxIndicator } from '../../Checkbox';
import { FilterableList } from '../../FilterableList';
import { HighlightedText } from '../../HighlightedText';
import { RadioIndicator } from '../../Input';
import { useFieldContext, useStore } from '../hooks/form-context';
import { FieldErrors } from './shared/FieldErrors';

type Option = { label: string; value: string };

type NoResultsFallbackOption = {
  label: React.ReactNode | ((searchQuery: string) => React.ReactNode);
  onSelect: (searchQuery: string) => void;
};

type SelectWithSearchProps = {
  label: string;
  options: Option[];
  /** If true, renders checkboxes and allows multiple selections via a separator-joined string. */
  isMultiselect?: boolean;
  /** Only used when isMultiselect is false. Adds a "none" option at the top of the list. */
  noneOption?: Option | true;
  /** Only used when isMultiselect is true. Separator for joined values. Defaults to `,`. */
  separator?: string;
  placeholder?: string;
  /** The message to display when there are no options. */
  noOptionsMessage?: React.ReactNode;
  /** The message to display when there are no options left after filtering. */
  noResultsMessage?: React.ReactNode;
  /** Selectable action items shown below `noResultsMessage` when filtering produces no results. */
  noResultsFallbackOptions?: NoResultsFallbackOption[];
  /** If true, the option value will be used as the secondary label. */
  valueAsSecondaryLabel?: boolean;
  disabled?: boolean;
};

const NONE_OPTION: Option = { label: 'none', value: '' };

// Shared row chrome for every FilterableList.Item in this list — options, the none option, and
// the no-results fallback options. `OptionRow` extends this with the gap/padding its leading
// indicator needs; fallback rows have no indicator, so they use it as-is.
const ITEM_CLASS_NAME = 'rounded-none py-1 gap-2 px-3';

function OptionRow({
  itemId,
  isSelected,
  isDisabled,
  isMultiselect,
  onClick,
  label,
  searchQuery,
  secondaryLabel,
  muted,
}: {
  itemId: string;
  isSelected: boolean;
  isDisabled: boolean;
  isMultiselect: boolean;
  onClick: () => void;
  label: string;
  searchQuery: string;
  secondaryLabel?: string;
  muted?: boolean;
}) {
  return (
    <FilterableList.Item
      itemId={itemId}
      selected={isSelected}
      disabled={isDisabled}
      onClick={onClick}
      className={ITEM_CLASS_NAME}
    >
      {isMultiselect ? (
        <CheckboxIndicator
          checked={isSelected}
          disabled={isDisabled}
          className={
            !isSelected
              ? 'group-hover:border-fg4 group-data-[active=true]:border-fgAccentPrimary2'
              : undefined
          }
        />
      ) : (
        <RadioIndicator
          checked={isSelected}
          disabled={isDisabled}
          className={
            !isSelected
              ? 'group-hover:border-fg4 group-data-[active=true]:border-fgAccentPrimary2'
              : undefined
          }
        />
      )}
      <span
        className="flex w-full items-center justify-between truncate font-sans text-xs font-normal"
        title={label}
      >
        <span className={cn('truncate leading-4', muted ? 'text-fg4' : 'text-fg2')}>
          <HighlightedText query={searchQuery}>{label}</HighlightedText>
        </span>
        {secondaryLabel && (
          <span className="text-fg4 shrink truncate text-xs">{secondaryLabel}</span>
        )}
      </span>
    </FilterableList.Item>
  );
}

export default function SelectWithSearch(props: SelectWithSearchProps) {
  const field = useFieldContext<string>();
  // Subscribe to the value. With the React Compiler on, reading it off the
  // field during render is frozen by a memo keyed on the stable `field`.
  const fieldValue = useStore(field.store, (s) => s.value);
  const isSubmitting = useStore(field.form.store, (state) => state.isSubmitting);
  const { isMultiselect = false, separator = ',' } = props;
  const errors = field.state.meta.errors;
  const [isFocused, setIsFocused] = React.useState(false);
  // Tracks the current search query to compute the aria-live count message.
  const [currentSearchQuery, setCurrentSearchQuery] = React.useState('');

  const isDisabled = props.disabled || isSubmitting || props.options.length === 0;
  const hasOptions = props.options.length > 0;

  const noneOption = typeof props.noneOption === 'object' ? props.noneOption : NONE_OPTION;

  const selectedValues = isMultiselect
    ? fieldValue
        .split(separator)
        .map((v) => v.trim())
        .filter((v) => v !== '')
    : [];

  // Compute filtered options locally for the aria-live count message.
  const filteredOptionsForAria = React.useMemo(() => {
    if (!currentSearchQuery.trim()) return props.options;
    const q = currentSearchQuery.trim().toLowerCase();
    return props.options.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [currentSearchQuery, props.options]);

  function handleMultiselectChange(option: Option, checked: CheckboxPrimitive.CheckedState) {
    const current = fieldValue
      .split(separator)
      .map((v) => v.trim())
      .filter((v) => v !== '');
    if (checked === 'indeterminate' || checked === false) {
      field.handleChange(current.filter((value) => value !== option.value).join(separator));
    } else {
      field.handleChange([...current, option.value].join(separator));
    }
  }

  function handleOptionClick(option: Option) {
    if (isDisabled) return;
    if (isMultiselect) {
      handleMultiselectChange(option, !selectedValues.includes(option.value));
    } else {
      field.handleChange(option.value);
    }
  }

  const hasResults = filteredOptionsForAria.length > 0;
  const noResultsFallbackOptions = props.noResultsFallbackOptions ?? [];
  const hasFallbackOptions = hasOptions && !hasResults && noResultsFallbackOptions.length > 0;
  const fallbackMessage = !hasOptions
    ? (props.noOptionsMessage ?? '—')
    : (props.noResultsMessage ?? 'No results found');

  const fallbackOptionCount = noResultsFallbackOptions.length;
  const ariaLiveMessage = (() => {
    if (!isFocused) return '';
    if (!hasOptions) return 'No options available';
    if (hasFallbackOptions)
      return `No results found. ${fallbackOptionCount} ${fallbackOptionCount === 1 ? 'option' : 'options'} available`;
    if (!hasResults) return 'No results found. 0 options available';
    const count = filteredOptionsForAria.length + (!isMultiselect && props.noneOption ? 1 : 0);
    return `${count} ${count === 1 ? 'option' : 'options'} available`;
  })();

  return (
    <div className="flex flex-col">
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {ariaLiveMessage}
      </div>
      <div className="border-separator2 rounded border">
        <FilterableList
          variant="listbox"
          isScrollable
          items={props.options}
          getFilterValue={(option) => option.label}
          label={props.label}
          inputPlaceholder={props.placeholder}
          onSearchQueryChange={setCurrentSearchQuery}
          inputClassName="focus-visible:ring-fgAccentPrimary1 h-auto w-full rounded-b-none border-x-0 border-t-0 bg-transparent shadow-none focus-visible:ring-1 focus-visible:ring-offset-0"
          listClassName="max-h-48"
          inputProps={{
            onFocus: () => setIsFocused(true),
            onBlur: () => setIsFocused(false),
          }}
          noResultsMessage={
            hasFallbackOptions ? (
              <div className="-mb-1 text-left">{fallbackMessage}</div>
            ) : (
              fallbackMessage
            )
          }
        >
          {({ filteredItems, searchQuery }) => {
            return (
              <>
                {/* Fallback options shown when search returns no results */}
                {hasFallbackOptions &&
                  noResultsFallbackOptions.map((opt, index) => (
                    <FilterableList.Item
                      key={index}
                      itemId={`fallback-${index}`}
                      onClick={() => opt.onSelect(searchQuery)}
                      className={ITEM_CLASS_NAME}
                    >
                      <span className="text-fg2 font-sans text-xs leading-4 font-normal">
                        {typeof opt.label === 'function' ? opt.label(searchQuery) : opt.label}
                      </span>
                    </FilterableList.Item>
                  ))}
                {/* None option (single-select only) */}
                {!hasFallbackOptions && !isMultiselect && props.noneOption && (
                  <OptionRow
                    itemId="__none"
                    isSelected={fieldValue === noneOption.value}
                    isDisabled={isDisabled}
                    isMultiselect={false}
                    onClick={() => handleOptionClick(noneOption)}
                    label={noneOption.label}
                    searchQuery=""
                    muted
                  />
                )}
                {/* Actual options */}
                {!hasFallbackOptions &&
                  filteredItems.map((option) => {
                    const isSelected = isMultiselect
                      ? selectedValues.includes(option.value)
                      : fieldValue === option.value;
                    return (
                      <OptionRow
                        key={option.value}
                        itemId={option.value || '__none_value'}
                        isSelected={isSelected}
                        isDisabled={isDisabled}
                        isMultiselect={isMultiselect}
                        onClick={() => handleOptionClick(option)}
                        label={option.label}
                        searchQuery={searchQuery}
                        secondaryLabel={
                          props.valueAsSecondaryLabel && option.value !== ''
                            ? option.value
                            : undefined
                        }
                        muted={option.value === ''}
                      />
                    );
                  })}
              </>
            );
          }}
        </FilterableList>
      </div>

      <FieldErrors errors={errors} />
    </div>
  );
}
