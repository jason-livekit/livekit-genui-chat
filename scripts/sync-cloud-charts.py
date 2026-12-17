#!/usr/bin/env python3
"""
Vendor the LiveKit Cloud dashboard charts and data-display parts from ~/code/web
(origin/main) into vendor/cloud.

Reads every file with `git show origin/main:<path>`, so whatever branch the checkout
has out (and any local edits) never leaks in, and nothing in it is touched.

The parts live in the Cloud app, not in Bytes, so they import app internals.
This copies exactly what they need at runtime: it follows their imports from
the chart entry points (skipping type-only imports, which disappear at build),
keeps the app's folder layout so the `@/…` imports still resolve, and stops at
STUBS, files that would drag in the rest of the app (routing, Next.js). Those
are replaced by our stand-ins in src/cloud-shims/.

Usage: python3 scripts/sync-cloud-charts.py [path-to-web-repo]
"""
import os, re, subprocess, sys, shutil

WEB = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/code/web')
REF = 'origin/main'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEST = os.path.join(ROOT, 'vendor', 'cloud')
SHIMS = os.path.join(ROOT, 'src', 'cloud-shims')

CHARTS = 'apps/cloud/components/analytics-v2/charts/'
ENTRIES = [CHARTS + f for f in [
    'LineChart.tsx', 'SteppedLineChart.tsx', 'LineChartTrendGraph.tsx',
    'BarChart.tsx', 'Histogram.tsx', 'HistogramTrendGraph.tsx',
    'percentile-column-chart/PercentileColumnChart.tsx',
]] + [
    'apps/cloud/components/analytics-v2/distributions/Distribution.tsx',
    'apps/cloud/components/analytics-v2/distributions/DistributionBarChart.tsx',
    'apps/cloud/components/analytics-v2/distributions/DistributionBar.tsx',
    # tiles, stat tiles, meters, empty states
    'apps/cloud/components/analytics-v2/StatTile.tsx',  # brings Frame and StatDelta
    'apps/cloud/components/analytics-v2/UsageIndicator.tsx',
    'apps/cloud/components/analytics-v2/TestResultIndicator.tsx',
    'apps/cloud/components/analytics-v2/NoTileData.tsx',
    'apps/cloud/components/analytics-v2/scalar/Scalar.tsx',
    # cells and labels
    'apps/cloud/components/SessionStatus.tsx',
    'apps/cloud/components/TimestampWithDetailPopup.tsx',
    'apps/cloud/components/DurationWithDetailPopup.tsx',
    'apps/cloud/components/analytics-v2/sip/SipStatusBadge.tsx',  # brings Chip
    'apps/cloud/components/analytics-v2/Tag.tsx',
    # detail fields
    'apps/cloud/components/hero/Metadata.tsx',
]
# app files replaced by a stand-in of the same path in src/cloud-shims/
STUBS = {
    'apps/cloud/components/analytics-v2/LinkTo.tsx',  # Next.js routing into dashboard pages
    'apps/cloud/components/analytics-v2/TileDebugHelper.tsx',  # Frame's dev-only debug popover (a dynamic import)
}

_cache = {}
def show(path):
    if path not in _cache:
        try:
            _cache[path] = subprocess.check_output(['git', '-C', WEB, 'show', f'{REF}:{path}'], stderr=subprocess.DEVNULL).decode()
        except subprocess.CalledProcessError:
            _cache[path] = None
    return _cache[path]

def resolve(frm, spec):
    if spec.startswith('@/'):
        base = 'apps/cloud/' + spec[2:]
    elif spec.startswith('.'):
        base = os.path.normpath(os.path.join(os.path.dirname(frm), spec))
    else:
        return None  # a package
    if re.search(r'\.(tsx?|js|css)$', base) and show(base) is not None:
        return base
    for ext in ('.ts', '.tsx', '/index.ts', '/index.tsx'):
        if show(base + ext) is not None:
            return base + ext
    raise SystemExit(f'cannot resolve {spec} from {frm}')

IMPORT = re.compile(r"""^(?:import|export)\s+(type\s+)?([^'";]*?)\s+from\s+['"]([^'"]+)['"]|^import\s+['"]([^'"]+)['"]""", re.M)

def runtime_imports(path):
    for m in IMPORT.finditer(show(path) or ''):
        if m.group(4):
            yield m.group(4)
            continue
        if m.group(1):
            continue  # import type { … }
        what = m.group(2).strip()
        if what.startswith('{'):
            names = [n.strip() for n in what.strip('{} \n').split(',') if n.strip()]
            if names and all(n.startswith('type ') for n in names):
                continue
        yield m.group(3)

files, packages, todo = set(), set(), list(ENTRIES)
while todo:
    f = todo.pop()
    if f in files or f in STUBS:
        continue
    files.add(f)
    for spec in runtime_imports(f):
        r = resolve(f, spec)
        if r is None:
            packages.add(spec)
        elif r not in STUBS:
            todo.append(r)

shutil.rmtree(DEST, ignore_errors=True)
for f in sorted(files):
    out = os.path.join(DEST, os.path.relpath(f, 'apps/cloud'))
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, 'w') as fh:
        fh.write(show(f))
for stub in STUBS:
    src = os.path.join(SHIMS, os.path.relpath(stub, 'apps/cloud'))
    out = os.path.join(DEST, os.path.relpath(stub, 'apps/cloud'))
    os.makedirs(os.path.dirname(out), exist_ok=True)
    shutil.copy(src, out)

head = subprocess.check_output(['git', '-C', WEB, 'log', '-1', '--format=%h %cs', REF]).decode().strip()
full = subprocess.check_output(['git', '-C', WEB, 'rev-parse', REF]).decode().strip()
with open(os.path.join(DEST, 'VERSION'), 'w') as fh:
    fh.write(f'Cloud dashboard charts and data-display parts from {REF} ({head}), {len(files)} files\n')
    fh.write(f'Commit: {full}\n')
    fh.write('Stand-ins: ' + ', '.join(sorted(STUBS)) + '\n')
    fh.write('Packages they use: ' + ', '.join(sorted(packages)) + '\n')
print(f'{len(files)} files from {head} -> vendor/cloud')
print('packages:', ' '.join(sorted(packages)))
