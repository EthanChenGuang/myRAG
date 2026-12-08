import re,subprocess,sys,collections
def sh(c): return subprocess.run(c,shell=True,capture_output=True,text=True).stdout
DIRS=['.planning/phases/08-python-retrieval-service','.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning','.planning/proposed/v6.0-domain-sites/phases/09-structure-time-reference-capabilities','.planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site','.planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site']
trunk='origin/main'
refs=[trunk]+[b for b in sh("git branch -r --format='%(refname:short)'").split() if b.startswith(('origin/exec/','origin/ci/','origin/plan/'))]
done={};plans={}
for b in refs:
  for d in DIRS:
    for f in sh(f"git ls-tree -r --name-only {b} {d}").split():
      m=re.search(r'/(\d+(?:\.\d+)?-\d+)-SUMMARY\.md$',f)
      if m and m.group(1) not in done: done[m.group(1)]='trunk' if b==trunk else b
      m=re.search(r'/(\d+(?:\.\d+)?-\d+)-PLAN\.md$',f)
      if m and m.group(1) not in plans: plans[m.group(1)]=(b,f)
      m=re.search(r'/(\d+(?:\.\d+)?-\d+)-CHECKPOINT\.md$',f)
      if m: done.setdefault('CK:'+m.group(1),b)
out=collections.defaultdict(list)
for n,(b,f) in sorted(plans.items(),key=lambda x:[float(p) if '.' in p else int(p) for p in re.split(r'-',x[0])]):
  t=sh(f"git show {b}:{f}")
  m=re.search(r'^depends_on:\s*(\[.*?\])',t,re.M|re.S); a=re.search(r'^autonomous:\s*(\w+)',t,re.M)
  deps=re.findall(r'["\']?(\d+(?:\.\d+)?-\d+)["\']?',m.group(1)) if m else []
  if n in done: st='DONE@'+('trunk' if done[n]=='trunk' else done[n].replace('origin/',''))
  elif 'CK:'+n in done: st='CHECKPOINT'
  elif all(d in done for d in deps): st='READY'
  else: st='BLOCKED by '+','.join(d for d in deps if d not in done)
  out[st.split()[0] if not st.startswith('DONE') else 'DONE'].append(f"{n} auto={a.group(1) if a else '?'} {st} (plan@{b.replace('origin/','')})")
for k in ['READY','CHECKPOINT','BLOCKED']:
  print('==',k); print('\n'.join(out[k]))
print('== DONE count',len(out['DONE'])); print('\n'.join(x for x in out['DONE'] if 'trunk' not in x))
