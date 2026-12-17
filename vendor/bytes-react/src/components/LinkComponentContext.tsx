import * as React from 'react';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnchorComponent = React.ComponentType<any>;

const LinkComponentContext = React.createContext<AnchorComponent>(
  'a' as unknown as AnchorComponent,
);

export function LinkComponentProvider({
  component,
  children,
}: {
  component: AnchorComponent;
  children: React.ReactNode;
}) {
  return (
    <LinkComponentContext.Provider value={component}>{children}</LinkComponentContext.Provider>
  );
}

export function useLinkComponent(): AnchorComponent {
  return React.useContext(LinkComponentContext);
}
