"""Break-check: apply one deliberate bug at a time and run the whole Jest suite.

Every mutation must make at least one test fail ("KILLED"). A "SURVIVED" line means the suite
does not notice that behavior breaking. Sources are restored after each run.

    python3 -I scripts/break-check.py            # all mutations
    python3 -I scripts/break-check.py chart      # only those whose name contains "chart"
"""
import os, re, subprocess, sys
REPO=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MUTATIONS=[
 ("visibility: always visible","src/hooks/use-visibility.ts","return focused && appState === 'active';","return true;"),
 ("interval: 30s -> 60s","src/data/queries.ts","export const REFRESH_INTERVAL_MS = 30_000;","export const REFRESH_INTERVAL_MS = 60_000;"),
 ("status icon: WARN uses check","src/domain/format.ts","WARN: { label: 'WARN', tone: 'warn', icon: 'alert'","WARN: { label: 'WARN', tone: 'warn', icon: 'check'"),
 ("source label: claude shows Rules","src/domain/format.ts","label: 'AI',","label: 'Rules',"),
 ("chart band: wrong max (9)","src/domain/types.ts","maxC: 8 }","maxC: 9 }"),
 ("chart: newest reading on left (x flipped)","src/domain/chart.ts","((ms - startMs) / windowMs)","((windowEndMs - ms) / windowMs)"),
 ("chart summary: drop 'latest'","src/domain/chart.ts","`latest ${formatTemperature(latest)}, ${position}.`","`${position}.`"),
 ("signal bars threshold shifted","src/domain/format.ts","if (rssiDbm >= -60) return 4;","if (rssiDbm >= -50) return 4;"),
 ("battery low: <=20","src/domain/format.ts","return batteryPct < 20;","return batteryPct <= 20;"),
 ("http: drop zod validation of status enum","src/data/schemas.ts","status: z.enum(['OK', 'WARN', 'OFFLINE']),","status: z.string() as unknown as z.ZodEnum<{ OK: 'OK'; WARN: 'WARN'; OFFLINE: 'OFFLINE' }>,"),
 ("http: 404 treated as network","src/data/http-api.ts","throw new ApiError('http', `HTTP ${response.status}`, {","throw new ApiError('network', `HTTP ${response.status}`, {"),
 ("http: timeout never fires","src/data/http-api.ts","      } catch (error) {\n        if (timedOut)\n","      } catch (error) {\n        if (false)\n"),
 ("base url: allow public http","src/data/base-url.ts","if (url.protocol === 'http:' && !isLocalDevHost(url.hostname)) {","if (false) {"),
 ("retry: retry 404s","src/data/errors.ts","return error.kind === 'http' && (error.status ?? 0) >= 500;","return error.kind === 'http';"),
 ("settings: reset keeps saved value","src/data/settings-store.ts","await storage.removeItem(BASE_URL_KEY);","// no-op"),
 ("settings: save does not persist","src/data/settings-store.ts","await storage.setItem(BASE_URL_KEY, parsed.url);","// no-op"),
 ("detail: insight blocks chart (readings wait on insight)","src/features/detail/device-detail-screen.tsx","{readings.isPending ? (","{readings.isPending || insight.isPending ? ("),
 ("insight card: hide source badge","src/ui/insight-card.tsx","<SourceBadge source={insight.source} model={insight.model} />","{null}"),
 ("devices: no error state (show spinner forever)","src/features/devices/devices-screen.tsx","<ErrorView error={query.error} onRetry={() => void refetch()} />\n      </StateScreen>\n    );\n  }\n\n  const devices","<LoadingView label=\"Loading devices\" />\n      </StateScreen>\n    );\n  }\n\n  const devices"),
 ("state screens: drawn under the header (no automatic inset)","src/ui/state-views.tsx","      testID=\"state-screen\"\n      contentInsetAdjustmentBehavior=\"automatic\"","      testID=\"state-screen\""),
 ("chart: no fallback width before layout","src/ui/temperature-chart.tsx","measuredWidth > 0 ? measuredWidth : Math.max(0, windowWidth - FALLBACK_INSET)","measuredWidth"),
 ("chart: ignore label spacing (always 4 time labels)","src/domain/chart.ts","const tickCount = Math.min(MAX_X_TICKS, Math.max(MIN_X_TICKS, fitting));","const tickCount = MAX_X_TICKS;"),
 ("icons: do not follow font scale","src/ui/icon.tsx","return Math.min(Math.max(fontScale, 1), 2);","return 1;"),
 ("palette: low-contrast textSecondary (light)","src/ui/theme.tsx","textSecondary: '#4A5260',\n  border: '#D5DAE2',","textSecondary: '#9AA1AD',\n  border: '#D5DAE2',"),
]
only=sys.argv[1:]
for name,path,old,new in MUTATIONS:
    if only and not any(o in name for o in only): continue
    full=f"{REPO}/{path}"
    src=open(full).read()
    if old not in src:
        print(f"!! {name}: pattern not found in {path}"); continue
    open(full,'w').write(src.replace(old,new,1))
    try:
        r=subprocess.run(["npx","jest","--silent"],cwd=REPO,capture_output=True,text=True,timeout=300)
        out=r.stdout+r.stderr
        failed=sorted(set(re.findall(r"●\s(.+? › .+)",out)))
        summary=re.findall(r"^Tests:.*$",out,re.M)
        print(f"{'KILLED ' if failed else 'SURVIVED'} | {name} | {summary[-1] if summary else '?'} | {len(failed)} failing e.g. {failed[0] if failed else ''}")
    finally:
        open(full,'w').write(src)
