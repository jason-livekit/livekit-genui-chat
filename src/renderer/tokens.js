/*
 * Design-token words → Tailwind classes (Bytes tokens). Plain JS, no React,
 * so the catalog can read the allowed words straight from these maps: a word
 * exists for the model exactly when it has a class here.
 * Static strings, so Tailwind can see them.
 */
export const TONE = {
  fg0: 'text-fg0', fg1: 'text-fg1', fg2: 'text-fg2', fg3: 'text-fg3', fg4: 'text-fg4',
  accent: 'text-fgAccentPrimary1', success: 'text-fgSuccess', moderate: 'text-fgModerate', serious: 'text-fgSerious1',
};
export const TEXT_SIZE = { xs: 'text-xs', sm: 'text-sm', base: 'text-base', lg: 'text-lg' };
export const WEIGHT = { normal: 'font-normal', medium: 'font-medium', semibold: 'font-semibold' };
export const TITLE = {
  sm: 'text-sm font-semibold',
  md: 'text-base font-semibold',
  lg: 'text-xl font-semibold',
  xl: 'text-2xl font-semibold tabular-nums',
};
export const SURFACE = {
  bg1: 'bg-bg1', bg2: 'bg-bg2', bg3: 'bg-bg3',
  accent: 'bg-bgAccentPrimary1 border-separatorAccentPrimary',
  success: 'bg-bgSuccess1 border-separatorSuccess',
  moderate: 'bg-bgModerate1 border-separatorModerate',
  serious: 'bg-bgSerious1 border-separatorSerious1',
};
export const RADIUS = { md: 'rounded-md', lg: 'rounded-lg', xl: 'rounded-xl' };
export const ALIGN = { start: 'items-start', center: 'items-center', end: 'items-end', baseline: 'items-baseline', stretch: 'items-stretch' };
export const JUSTIFY = { start: 'justify-start', center: 'justify-center', end: 'justify-end', between: 'justify-between' };
export const COLUMNS = { 1: 'grid-cols-1', 2: 'grid-cols-1 @sm:grid-cols-2', 3: 'grid-cols-1 @md:grid-cols-3', 4: 'grid-cols-2 @md:grid-cols-4' };
export const ICON_SIZE = { sm: 'size-4', md: 'size-5', lg: 'size-6' };

// Friendly icon names → Bytes icon components (Central line set, plus Bytes' custom RobotIcon).
// The renderer imports exactly these; a test checks they exist in Bytes.
export const ICONS = {
  check: 'CircleCheckIcon',
  info: 'CircleInfoIcon',
  warning: 'TriangleExclamationIcon',
  clock: 'ClockIcon',
  phone: 'TelephoneIcon',
  mic: 'MicrophoneIcon',
  robot: 'RobotIcon',
  chart: 'LineChart1Icon',
  server: 'ServerIcon',
  gauge: 'GaugeIcon',
  headphones: 'HeadphonesIcon',
  dollar: 'DollarIcon',
  'arrow-up': 'ArrowUpIcon',
  'arrow-down': 'ArrowDownIcon',
  'arrow-right': 'ArrowRightIcon',
  plus: 'PlusSmallIcon',
  cross: 'CloseIcon',
  search: 'MagnifyingGlassIcon',
  settings: 'SettingsGear1Icon',
  user: 'PeopleIcon',
  globe: 'EarthIcon',
  play: 'PlayIcon',
  pause: 'PauseIcon',
  calendar: 'CalendarDaysIcon',
  code: 'CodeIcon',
  copy: 'CopyIcon',
  sparkles: 'SparklesTwoIcon',
  video: 'VideoIcon',
  volume: 'VolumeFullIcon',
  // telephony, egress and ingress, as the Cloud dashboard draws them
  sip: 'SipIcon',
  'sip-in': 'SipInboundIcon',
  'sip-out': 'SipOutboundIcon',
  egress: 'EgressIcon',
  ingress: 'IngressIcon',
  hashtag: 'HashtagIcon',
  record: 'RecordIcon',
};

// Chart units the model can name → the Cloud dashboard's AnalyticsUnit_Type, which formats
// every axis, tooltip and summary (percent takes fractions: 0.75 shows as 75%).
export const CHART_UNITS = {
  count: 'Quantity',
  ms: 'Milliseconds',
  seconds: 'Seconds',
  percent: 'Percent',
  bytes: 'Bytes',
  bps: 'BitsPerSecond',
  fps: 'FramesPerSecond',
};
export const CHART_HEIGHT = { md: 240, sm: 160, lg: 340 };

// ---------------------------------------------------------------- Cloud dashboard tiles
// A tile's width inside <tiles> (a 12-column grid). Narrow answers stack; from @md (28rem) the
// spans apply. Static strings, so Tailwind can see them.
export const TILE_WIDTH = {
  full: 'col-span-12',
  '3/4': 'col-span-12 @md:col-span-9',
  '2/3': 'col-span-12 @md:col-span-8',
  '1/2': 'col-span-12 @md:col-span-6',
  '1/3': 'col-span-12 @md:col-span-4',
  '1/4': 'col-span-6 @md:col-span-3',
};
// A tile's height → the Cloud's AnalyticsLayout_Tile_Height: one line, chart, tall chart, fit content.
export const TILE_HEIGHT = { auto: 'Dynamic', sm: 'Small', md: 'Medium', lg: 'Large' };

// The Cloud's categorical colours (ValueDecorator bars, chart series) → Bytes background classes.
export const DECORATOR_COLOR = {
  chart1: 'bg-chart1', chart2: 'bg-chart2', chart3: 'bg-chart3', chart4: 'bg-chart4',
  chart5: 'bg-chart5', chart6: 'bg-chart6', chart7: 'bg-chart7', chart8: 'bg-chart8',
  accent: 'bg-fgAccentPrimary1', accent2: 'bg-fgAccentSecondary1', success: 'bg-fgSuccess',
  moderate: 'bg-fgModerate', serious: 'bg-fgSerious1', muted: 'bg-fg4',
  llm: 'bg-fgLLM', stt: 'bg-fgSTT', tts: 'bg-fgTTS',
};
// Series colours a chart can be told to use (Bytes two-face chart colours).
export const CHART_COLORS = ['chart1', 'chart2', 'chart3', 'chart4', 'chart5', 'chart6', 'chart7', 'chart8', 'chartSuccess', 'chartModerate', 'chartSerious'];
