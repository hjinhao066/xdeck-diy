#!/usr/bin/env python3
"""Side-by-side table of bench.mjs results: show.py a.json b.json ..."""
import json, os, sys
rows = [('shell ms', lambda d: d['shell_ms']), ('first content ms', lambda d: d['first_content'][0]['ms'] if d['first_content'] else None),
        ('all content ms', lambda d: d['first_content'][-1]['ms'] if d['first_content'] else None), ('columns loaded', lambda d: len(d['pages_visible'])),
        ('columns on screen', lambda d: d['on_screen_columns']),
        ('startup requests', lambda d: d['startup_net']['requests']), ('startup MB', lambda d: d['startup_net']['mb']),
        ('processes', lambda d: d['visible_mem_end']['procs']), ('visible MB', lambda d: d['visible_mem_end']['mem_mb']),
        ('  renderer MB', lambda d: d['visible_mem_end']['byKind']['renderer']['mem_mb']), ('  gpu MB', lambda d: d['visible_mem_end']['byKind']['gpu']['mem_mb']),
        ('visible CPU %', lambda d: d['visible_cpu']['cpu_pct']), ('  renderer s', lambda d: d['visible_cpu']['byKind'].get('renderer')), ('  gpu s', lambda d: d['visible_cpu']['byKind'].get('gpu')),
        ('visible wakeups/s', lambda d: d['visible_cpu']['wakeups_per_s']), ('visible disk MB', lambda d: d['visible_cpu']['written_mb']),
        ('videos playing', lambda d: sum(p.get('playing', 0) for p in d['pages_visible'])), ('WindowServer %', lambda d: d.get('windowserver_cpu_pct')),
        ('hidden MB', lambda d: d['hidden_mem']['mem_mb']), ('hidden CPU %', lambda d: d['hidden_cpu']['cpu_pct']), ('hidden wakeups/s', lambda d: d['hidden_cpu']['wakeups_per_s'])]
ds = [json.load(open(f)) for f in sys.argv[1:]]
print(f"{'':20}" + ''.join(f"{os.path.basename(f)[:-5]:>14}" for f in sys.argv[1:]))
for name, fn in rows:
    out = ''
    for d in ds:
        try: v = fn(d)
        except Exception: v = None
        out += f"{'-' if v is None else v:>14}"
    print(f'{name:20}' + out)
