# Icons

Icons come from three sources:

- **Central icons** (`central-line`/`central-solid`): Licensed files from the `@central-icons/outlined` and `@central-icons/filled` packages.
- **Custom** (`custom/`): LiveKit-designed SVGs.
- **Integration logos** (`integration-logos/`): Third-party logos.

## Central Icons

### Adding icons

See the [Central Icons codegen README](../../../tools/central-icons-codegen/README.md) for instructions.

## Custom icons

### Design guidelines

See [_Contributing custom icons_](https://app.notion.com/p/livekit/Contributing-custom-icons-3c13c4901a428096b7ecf0b2daff3fd0?source=copy_link) on Notion for complete instructions.

### Adding icons

1. Prepare your SVG. Fills/strokes should use `currentColor` so the icon can be styled with text classes — you can optionally use `black` or `white`; these will be converted to `currentColor` during codegen.

> [!TIP]
> Use [SVGOMG](https://jakearchibald.github.io/svgomg/) to optimize your SVG file. Make sure to turn off the `Remove viewBox` option in the optimization settings.

2. Drop your SVG file into `svgs/custom/`, following the naming conventions of the other files in the directory.
3. Run `turbo codegen --filter=@repo/bytes-react` from the repo root. The generated component lands in [`packages/bytes-react/gen/icons/`](../../bytes-react/gen/icons/).
4. Confirm your icon renders in Storybook.
5. Add this file to your pull request.

## Integration logos

### Adding logos

Same process as custom icons, but add your file to `svgs/integration-logos`.

> [!IMPORTANT]
> Make sure the name of the icon is correctly cased so you don’t have build errors. For example, `MistralAiIcon` should be `MistralaiIcon`. Check the generated file in the `web/packages/bytes-react/gen/icons/integration-logos` directory if you’re unsure. If you want it to be `MistralAiIcon`, then you will need the filename to be `mistral-ai-icon.svg`.

### Wiring into the docs app

1. Add imports and exports of your file to [`apps/docs/lib/icon-map.ts`](https://github.com/livekit/web/blob/main/apps/docs/lib/icon-map.ts).

- Add your new icon to the import list, alphabetically:

  ```typescript
  import {
  ...
  ExampleIcon
  } from ‘@repo/bytes-react’;

  ```

- Add it to the `iconMap`:
  ```typescript
  export const iconMap: Record<string, React.ComponentType<any>> = {
    ...// BytesReactIcons
    ExampleIcon,
  };
  ```

2. Create a new entry in the integration list by adding to the [agents-plugins-data.ts](https://github.com/livekit/web/blob/main/apps/docs/lib/agents-plugins-data.ts) file, like:

   ```typescript
    {
       name: 'OpenAI',
       slug: 'openai',
       pythonPlugin: 'openai',
       docsStatus: 'done',
       iconPath: 'OpenAiIcon',
     },

   ```

3. Add this file to your pull request.
