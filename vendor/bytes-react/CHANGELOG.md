# Changelog

Auto-generated from `.storybook/changelog.json` — do not edit by hand. Run `pnpm run update-changelog` to regenerate.

## 2026-08-28 — Add isPending/emptyState to FilterableList, migrate WorkspaceMemberSelectionList ([#5797](https://github.com/livekit/web/pull/5797))

FilterableList gains an `isPending` prop for representing a first-load loading state, distinct from a genuinely empty result set.

- **api-change:** FilterableList now accepts an `isPending` boolean prop; when true, the search input is disabled and a centered spinner replaces the list — pass `items={[]}` until real data arrives, then set `isPending` to false.

## 2026-08-28 — Add list variant and opt-in scrolling to FilterableList ([#5796](https://github.com/livekit/web/pull/5796))

FilterableList gains a new `"list"` variant (now the default) for plain filterable lists without keyboard navigation or ARIA combobox wiring, plus a new `isScrollable` prop to opt into a Radix ScrollArea wrapper. The previous default variant `"listbox"` must now be set explicitly.

- **api-change:** A new `"list"` variant is now the default for `FilterableList` (previously `"listbox"`); callers that relied on the implicit default must now pass `variant="listbox"` explicitly to preserve keyboard navigation and ARIA combobox behavior.
- **api-change:** New `isScrollable` boolean prop (default `false`) opts the list into a Radix `ScrollArea` wrapper; previously scrolling was always applied, so callers should add `isScrollable` to restore scroll behavior on `"listbox"` and `"menu"` variants.

## 2026-08-25 — Add props to components ([#5583](https://github.com/livekit/web/pull/5583))

Button, LinkButton, and TaskButton now accept built-in tooltip props, allowing developers to attach hover/focus tooltips directly without wrapping in a separate TextTooltip or ToggleTip component.

- **api-change:** Button, LinkButton, and TaskButton now accept `tooltip`, `tooltipSide`, `tooltipAlign`, `tooltipOpenDelay`, and `tooltipClassName` props for built-in hover/focus tooltip support.

## 2026-08-20 — Add support for nested dropdowns in SearchableDropdown ([#5594](https://github.com/livekit/web/pull/5594))

FilterableList and SearchableDropdownMenu now support nested flyout submenus, letting you render a row that opens a child list beside it. The pattern mirrors DropdownMenu's Sub/SubTrigger/SubContent composition.

- **api-change:** FilterableList gains three new sub-components — `FilterableList.Sub`, `FilterableList.SubTrigger`, and `FilterableList.SubContent` — for rendering nested flyout lists; flyouts open on click, hover (with a short delay), or ArrowRight, and close on ArrowLeft returning focus to the parent list.
- **api-change:** SearchableDropdownMenu gains three new named exports — `SearchableDropdownMenuSub`, `SearchableDropdownMenuSubTrigger`, and `SearchableDropdownMenuSubContent` — for nested submenus; `SearchableDropdownMenuSubContent` accepts the same `items`/`getFilterValue`/render-prop shape as `SearchableDropdownMenuContent`, and selecting a nested item closes the entire dropdown.

## 2026-08-20 — Standardize confirm-delete buttons ([#5647](https://github.com/livekit/web/pull/5647))

A new `ConfirmDeleteIconButton` component has been added — a two-click destructive icon button that requires confirmation before firing its delete handler.

- **new-component:** `ConfirmDeleteIconButton` is a new destructive icon button that arms on first click (showing a 'click again to confirm delete' popover) and fires `onDelete` only on the second click; clicking away or pressing Escape disarms it. Supports `label`, `onDelete`, `disabled`, and `tooltip` props (pass `tooltip={false}` to suppress the hover tooltip entirely).

## 2026-08-13 — Add ([#5408](https://github.com/livekit/web/pull/5408))

Two new kebab-trigger sub-components have been added to DropdownMenu for row-action / overflow menus.

- **api-change:** Added `DropdownMenuKebabTrigger` — a `DropdownMenuTrigger` composed with `IconButton` that always renders the kebab icon; requires a `label` prop and is the standard trigger for row-action/overflow menus.
- **api-change:** Added `DropdownMenuKebabTaskTrigger` — a `TaskIconButton`-based counterpart to `DropdownMenuKebabTrigger` that accepts an `isPending` prop to disable the trigger and show a spinner while an async task is in progress.

## 2026-08-01 — Add tooltip support to Badge ([#5337](https://github.com/livekit/web/pull/5337))

Badge now supports a `tooltip` prop for displaying additional detail on hover.

- **api-change:** Badge accepts a new `tooltip` prop that displays a tooltip with the provided text when the badge is hovered.

## 2026-07-28 — Capture more screenshots ([#5287](https://github.com/livekit/web/pull/5287))

A new `MessageBranch` story file introduces the branching message UI components for the ai-elements area, exposing a family of sub-components for navigating between message branches.

- **new-component:** Added `MessageBranch`, `MessageBranchContent`, `MessageBranchSelector`, `MessageBranchPrevious`, `MessageBranchPage`, and `MessageBranchNext` components (ai-elements) for rendering branched message threads with prev/next navigation.

## 2026-07-28 — Add composable API to ToggleTip; refactor TextTooltip ([#5218](https://github.com/livekit/web/pull/5218))

ToggleTip now exposes a composable API via `ToggleTipTrigger` and `ToggleTipContent` sub-components, and gains two new props: `disabled` and `shouldOpenOnFocus`. TextTooltip also now accepts a `defaultOpen` prop.

- **api-change:** ToggleTip now uses a composable API: compose with `ToggleTipTrigger` and `ToggleTipContent` sub-components (exported from `@repo/bytes-react`) instead of passing content as `children` directly.
- **api-change:** ToggleTip accepts a new `disabled` prop that suppresses the tooltip entirely, rendering only the trigger content.
- **api-change:** ToggleTip accepts a new `shouldOpenOnFocus` prop that opens the tooltip on keyboard focus alone, useful for triggers with no visible label.
- **new-variant:** New `Disabled` and `OpenOnFocus` story variants document the corresponding new ToggleTip behaviors.
- **api-change:** TextTooltip now accepts a `defaultOpen` prop, allowing it to render in an initially open state without needing to compose lower-level Tooltip primitives.

## 2026-06-19 — test: add Storybook stories for form components and cloud voices/builder ([#4849](https://github.com/livekit/web/pull/4849))

CollapsibleFormSection is now documented in Storybook. SelectWithSearch also received comprehensive prop documentation covering all its states and behaviors.

- **new-component:** CollapsibleFormSection: a TanStack Form layout wrapper that hides optional fields behind a disclosure toggle; accepts `label`, `description`, and `defaultOpen` props.
- **api-change:** SelectWithSearch stories now fully document `noneOption`, `noOptionsMessage`, `noResultsMessage`, `noResultsFallbackOptions`, `isMultiselect`, and `separator` props with interactive examples.

## 2026-06-18 — Add color avatars ([#4671](https://github.com/livekit/web/pull/4671))

The Avatar component gains a colorScheme prop for applying named color palettes when no image is present.

- **api-change:** Avatar: the new `colorScheme` prop accepts any value from `AVATAR_COLOR_SCHEME_NAMES` to set the background and text color of the fallback initials avatar.
- **new-variant:** New AllSchemes story renders every available color scheme side by side for visual comparison.

## 2026-06-09 — Add IconButton components ([#4577](https://github.com/livekit/web/pull/4577))

Three dedicated icon button components replace the deprecated Button size="icon" pattern, adding required accessibility labels, consistent sizing, and async pending state support.

- **new-component:** IconButton: a square icon-only button requiring a `label` (used as aria-label). A tooltip mirroring the label is shown by default; pass `tooltip={false}` to suppress or any ReactNode for custom content. Sizes: `sm`, `lg`, `xl`.
- **new-component:** LinkIconButton: an icon-only link styled as a button. Accepts all IconButton props plus `href`; renders as an `<a>` tag.
- **new-component:** TaskIconButton: an icon-only button that manages an async pending state. While pending, the icon fades and a spinner appears. Accepts an async `onClick` and an optional `isPending` override.
- **deprecation:** `Button` and `TaskButton` with `size="icon"` are deprecated. Migrate to `IconButton` or `TaskIconButton` respectively, which provide a required `label` for accessibility.

## 2026-06-08 — Improve (Multi)SelectWithSearch semantics; add actionable empty states to Dispatch Rules UI ([#4606](https://github.com/livekit/web/pull/4606))

MultiselectWithSearch has been replaced by a unified SelectWithSearch component that handles both single and multi-select modes via an isMultiselect prop, and adds actionable empty and no-results states.

- **api-change:** `MultiselectWithSearch` is removed. Use `SelectWithSearch` with `isMultiselect={true}` for multi-select behavior; the field value remains a separator-joined string.
- **api-change:** SelectWithSearch gains `noneOption`, `noOptionsMessage`, `noResultsMessage`, and `noResultsFallbackOptions` props. `noResultsFallbackOptions` accepts action items with a `label` function that receives the current search query.

## 2026-05-18 — Add syntax highlighting to embed widget snippet ([#4390](https://github.com/livekit/web/pull/4390))

CodeSnippet is now documented in Storybook with stories for a multi-line snippet and a long single-line snippet with an attached copy action.

- **new-component:** CodeSnippet: accepts `content` (the code string), `language` (for syntax highlighting), and `actions` (a slot for elements like CopyToClipboard rendered at the trailing edge).

## 2026-05-15 — feat(bytes): new secondary accent color tokens ([#4371](https://github.com/livekit/web/pull/4371))

Accent color tokens have been renamed to distinguish primary accent from future secondary accent variants.

- **api-change:** `fgAccent1` is renamed to `fgAccentPrimary1` and `bgAccent1` is renamed to `bgAccentPrimary1`. Update any direct token references in custom components.

## 2026-05-15 — Add more stories/screenshots to Bytes library ([#4345](https://github.com/livekit/web/pull/4345))

Fifteen previously undocumented components now have Storybook stories: BrowserChrome, Collapsible, FormInput, NewBadge, Patterns, RecipeBox, RecipeLabel, SectionHeading, Separator, SkipToMainContent, SpotlightCard, TextTooltip, Textarea, Tooltip, and Visualization.

- **new-component:** BrowserChrome: a decorative browser-window frame with an `address` URL bar and a `bgColor` prop for the chrome header.
- **new-component:** Textarea, FormInput, and Collapsible are now documented in Storybook.
- **new-component:** Tooltip, TextTooltip, Separator, SectionHeading, and Patterns are now documented in Storybook.
- **new-component:** NewBadge, RecipeBox, RecipeLabel, SkipToMainContent, SpotlightCard, and Visualization are now documented in Storybook.

## 2026-05-14 — Move `Sidebar` from `bytes` → `cloud` ([#4368](https://github.com/livekit/web/pull/4368))

The Sidebar component family has been removed from bytes-react and moved to the cloud app.

- **api-change:** Sidebar and its sub-components (SidebarProvider, SidebarContent, SidebarHeader, SidebarFooter, SidebarMenu, SidebarMenuItem, SidebarTrigger, SidebarRail, and others) are no longer exported from @repo/bytes-react.

## 2026-05-01 — Rename `GraphicEmptyState` → `EmptyStateGraphic` ([#4184](https://github.com/livekit/web/pull/4184))

The GraphicEmptyState component has been renamed to EmptyStateGraphic.

- **api-change:** Import `EmptyStateGraphic` from `@repo/bytes-react` instead of `GraphicEmptyState`; the old name is no longer exported.

## 2026-05-01 — Update `GraphicEmptyState` component ([#4057](https://github.com/livekit/web/pull/4057))

The GraphicEmptyState (now EmptyStateGraphic) component's prop API is now fully documented, with new stories covering all three visual variants and composable content areas.

- **api-change:** The `variant` prop accepts '2d' | '3d' | '3d-accented', controlling whether the graphic is flat, animated isometric, or isometric with an accent border.
- **api-change:** The `buttons` prop accepts one or more Button/LinkButton elements rendered below the description; size is forced to `sm`.
- **new-variant:** New stories: WithHeaderAndDescription, WithButton, WithButtons, WithRichContent, ThreeDVariant, ThreeDVariantWithButton, and ThreeDVariantAccented.

## 2026-04-28 — Add `Link` and `LinkButton` components to `react-bytes` ([#4083](https://github.com/livekit/web/pull/4083))

Two new navigation components are available: Link for inline text links and LinkButton for button-styled links. Both auto-detect external URLs and show an external link indicator.

- **new-component:** Link: an inline text link with a `variant` prop ('primary' | 'secondary') and an `isExternal` prop; non-LiveKit domains are treated as external automatically.
- **new-component:** LinkButton: a button-styled link that accepts all Button variant, size, leftIcon, and rightIcon props plus `href` and `isExternal`.

## 2026-04-10 — feat(bytes): add ToggleTip ([#3870](https://github.com/livekit/web/pull/3870))

InfoIconWithTooltip has been renamed to ToggleTip.

- **api-change:** Import `ToggleTip` from `@repo/bytes-react` instead of `InfoIconWithTooltip`; the old name is no longer exported.

## 2026-02-09 — Input disabled state ([#3125](https://github.com/livekit/web/pull/3125))

The Input component now has a documented Disabled story.

- **new-variant:** Input: a new Disabled story demonstrates the `disabled` prop with a pre-filled value.

## 2026-01-14 — add label prop and enhance stories for CopyToClipboard component ([#2850](https://github.com/livekit/web/pull/2850))

CopyToClipboard's prop API is now fully documented. The new `label` prop adds visible text alongside the copy icon, and the `icon` prop controls the copy button style.

- **api-change:** The `label` prop renders a visible text label next to the copy icon; the `icon` prop accepts 'squares' | 'chain-link' | 'code'.
- **new-variant:** New stories: WithLabel, IconSquares, IconChainLink, IconCode, Disabled, WithoutPortal, WithFunctionTextToCopy, and FullFeatured.
