"""Launch the packaged Windows app and sample only that process tree. No desktop captures."""
from pathlib import Path
import subprocess, time, json, ctypes, re, sys, os, math, tempfile
import win32gui as gui,win32process as proc,win32pdh as pdh,win32api as api,win32con as con,psutil
ctypes.windll.user32.SetThreadDpiAwarenessContext(ctypes.c_void_p(-4))
root=Path(__file__).resolve().parents[1]
folder=root/'report'/time.strftime('native-%H%M%S');folder.mkdir(parents=True)
exe = root / ('.temp/baseline/Flux-Trails.exe' if '--baseline' in sys.argv else 'src-tauri/target/release/flux-trails.exe')
route_test = '--routes' in sys.argv
if route_test:
 if '--quick' not in sys.argv or '--click-test' in sys.argv or '--external' in sys.argv:
  raise SystemExit('Use --quick --routes by itself (no physical input)')
 if len(api.EnumDisplayMonitors()) < 2: raise SystemExit('Two extended displays required')
args = ['--benchmark'] + (['--route-test'] if route_test else []) + (['--overlay-only'] if '--quick' in sys.argv else [])
# Isolate counters and settings if the user's copy is already running.
profile = tempfile.TemporaryDirectory(prefix='flux-bench-', ignore_cleanup_errors=True)
app=subprocess.Popen([exe,*args],cwd=folder,env=dict(os.environ, WEBVIEW2_USER_DATA_FOLDER=profile.name))
process=psutil.Process(app.pid)
log=folder/'flux-bench.jsonl'
print('pid',process.pid,'output',folder,flush=True)
query=pdh.OpenQuery();counter=pdh.AddEnglishCounter(query,r'\GPU Engine(*)\Utilization Percentage');pdh.CollectQueryData(query)
def rows():return [json.loads(l) for l in log.read_text('utf8').splitlines() if l.strip()] if log.exists() else []
def windows():
 wins=[]
 def grab(h,_):
  if proc.GetWindowThreadProcessId(h)[1]==app.pid and gui.IsWindowVisible(h):wins.append(h)
 gui.EnumWindows(grab,None);return wins
def passthrough(pids):
 wins=windows();layers=[h for h in wins if gui.GetWindowText(h).startswith('Flux Layer')]; result=[]
 for h in layers:
  rect=gui.GetWindowRect(h);style=gui.GetWindowLong(h,con.GWL_EXSTYLE)
  tests=[]
  for percent in (0.25,0.5,0.75):
   p=tuple(int(rect[i]+(rect[i+2]-rect[i])*percent) for i in (0,1));hw=gui.WindowFromPoint(p);tests.append(bool(hw and gui.GetAncestor(hw,2) not in layers))
  result.append({'title':gui.GetWindowText(h),'rect':rect,'topmost':bool(style&8),'noActivate':bool(style&0x08000000),'disabled':not gui.IsWindowEnabled(h),'transparent':bool(style&32),'layered':bool(style&0x80000),'hitPassed':tests})
 # Only click the app's own blank benchmark canvas. If it is not in front, skip the test.
 main=next((h for h in wins if h not in layers and gui.GetWindowRect(h)[2]-gui.GetWindowRect(h)[0]>800),None)
 sent=[];misses=0;interruption=''
 if main and layers and '--external' in sys.argv:
  from pass_through import measure
  return {'layers':result,'external':measure(main,layers)}
 if main and layers and '--click-test' in sys.argv:
  rect=gui.GetWindowRect(main);pos=((rect[0]+rect[2])//2,(rect[1]+rect[3])//2)
  def safe():
   h=gui.WindowFromPoint(pos);return h and gui.GetAncestor(h,2)==main and proc.GetWindowThreadProcessId(h)[1] in pids and gui.GetForegroundWindow()==main
  try:gui.SetForegroundWindow(main)
  except Exception:pass
  time.sleep(.1)
  target=gui.WindowFromPoint(pos)
  print('Click probe: test app hit',gui.GetAncestor(target,2)==main,'test app focused',gui.GetForegroundWindow()==main,'target PID valid',proc.GetWindowThreadProcessId(target)[1] in pids,flush=True)
  if (api.GetTickCount()-api.GetLastInputInfo())%2**32 > 2200 and safe() and not any(api.GetAsyncKeyState(k)&0x8000 for k in (1,2,4)):
   original=last=api.GetCursorPos();t0=time.perf_counter();next_click=.48
   # Cross the hot part of the same trail repeatedly. Never click outside our test surface.
   try:
    while (t:=time.perf_counter()-t0)<4.4:
     pt=(pos[0]+int(310*math.sin(6*t)),pos[1]+int(99*math.sin(12*t)))
     if api.GetCursorPos()!=last:interruption='cursor moved'
     elif not safe():interruption='test window not foreground or not hit'
     elif gui.GetAncestor(gui.WindowFromPoint(pt),2)!=main:interruption='next point not test window'
     if interruption:
      misses+=1;break
     api.SetCursorPos(pt);last=pt
     if t>=next_click:
      if not safe() or api.GetCursorPos()!=pt or gui.GetAncestor(gui.WindowFromPoint(pt),2)!=main:break
      sent.append(time.time_ns()/1e6)
      api.mouse_event(con.MOUSEEVENTF_LEFTDOWN,0,0,0,0);time.sleep(.019)
      api.mouse_event(con.MOUSEEVENTF_LEFTUP,0,0,0,0);next_click+=.32
     time.sleep(.008)
   finally:
    if api.GetCursorPos()==last:api.SetCursorPos(original)
 return {'layers':result,'sentTestClick':bool(sent),'clicks':sent,'missesOrAborted':misses,'interruption':interruption}
prev={};t0=last=time.perf_counter();state='';tested=False
try:
 with (folder/'samples.jsonl').open('w',encoding='utf8') as out:
  while app.poll() is None and time.perf_counter()-t0<(19 if '--quick' in sys.argv else 145):
   time.sleep(.5);data=rows();stage=data[-1]['stage'] if data else 'starting'
   if state!=stage:print(data[-1] if data else 'starting',flush=True);state=stage
   if stage=='finished' or (stage=='starting' and time.perf_counter()-t0>15):break
   now=time.perf_counter();dt=now-last;last=now
   tree=[process]+process.children(recursive=True);cpu=0;rss=priv=0;cur={}
   for p in tree:
    try:
     c=p.cpu_times();m=p.memory_info();cur[p.pid]=c.user+c.system;cpu+=cur[p.pid]-prev.get(p.pid,cur[p.pid]);rss+=m.rss;priv+=m.private
    except (psutil.NoSuchProcess,psutil.AccessDenied):continue
   prev=cur;pdh.CollectQueryData(query);gpu={}
   for k,v in pdh.GetFormattedCounterArray(counter,pdh.PDH_FMT_DOUBLE).items():
    match=re.match('pid_(\\d+)_(.*engtype_3D)$',k)
    if match and int(match[1]) in cur:gpu[match[2]]=gpu.get(match[2],0)+v
   record={'at':int(time.time()*1000),'cpu':cpu*100/dt/psutil.cpu_count(),'rss':rss/1048576,'private':priv/1048576,'gpu':max(gpu.values(),default=None),'processes':len(cur)};out.write(json.dumps(record)+'\n');out.flush()
   if not tested and any(x['stage']=='overlay' and record['at']-x['at']>2200 for x in data):
    test=passthrough(cur);print(test,flush=True);(folder/'overlay.json').write_text(json.dumps(test,indent=2));tested=True
finally:
 pdh.CloseQuery(query)
 if app.poll() is None:
  for h in windows():
   if gui.GetWindowText(h)=='Flux Trails':gui.PostMessage(h,con.WM_CLOSE,0,0)
  try:app.wait(timeout=4)
  except subprocess.TimeoutExpired:app.terminate()
profile.cleanup()
print('end',state)
if '--click-test' in sys.argv:
 received=[row['at'] for row in rows() if row['stage']=='click_received'];sent=test['clicks'] if tested else []
 print('clicks sent/received',len(sent),len(received),'down to DOM click ms (inc. hold)',[round(b-a,1) for a,b in zip(sent,received)])
 if len(sent)!=13 or len(received)!=len(sent):raise RuntimeError('Click test incomplete')
if '--external' in sys.argv:
 assert tested and all(s['disabled'] and s['transparent'] and s['noActivate'] for s in test['layers'])
 events=[e[0] for e in test['external']['received']]
 assert events.count('left-up')==11 and events.count('double')==5 and events.count('right-up')==1 and 'drag' in events
 assert all(test['external']['centerHits'])
 if len([row for row in rows() if row['stage']=='layer-release'])!=10:raise RuntimeError('Unexpected release cue count')
if state!='finished':raise RuntimeError('Benchmark incomplete')

if route_test:
 # The route source steps through three separate visits, with a release on each.
 # No physical cursor input and no screenshots of other apps are used.
 records=rows()
 models=next(r['adapters'] for r in records if r['stage']=='device')
 assert models and len(models)==len(set(models)),models
 def details(stage):return [r['details'] for r in records if r['stage']==stage]
 a,b='overlay-0','overlay-1'
 releases=details('layer-release');exits=details('layer-exit');checks=details('layer-test')
 assert [r['screen'] for r in releases]==[a,b,a],releases
 assert [r['effect'] for r in releases]==[9,10,11],releases
 assert [r['screen'] for r in exits]==[a,b],exits
 assert all(x['idle'] and not x['owner'] and x['samples']==0 for x in exits),exits
 assert all(r['frames']>0 for r in releases) and releases[-1]['frames']>exits[0]['frames']
 by_screen={s:[x for x in checks if x['screen']==s] for s in [a,b]}
 for screen,expected in [(a,[True,False,True]),(b,[False,True,False])]:
  reads=by_screen[screen][:3]
  assert [x['owner'] for x in reads]==expected,reads
  assert all((x['idle'] and x['samples']==0) if not x['owner'] else x['samples']>0 for x in reads),reads
 assert by_screen[b][0]['frames']==0
 assert by_screen[a][1]['frames']==exits[0]['frames'] and by_screen[b][2]['frames']==exits[1]['frames']
 assert all(x['frames']==0 and x['idle'] and not x['owner'] for x in checks if x['screen'] not in (a,b))
 assert tested and test['layers'] and all(all(x['hitPassed']) and x['noActivate'] and x['disabled'] and x['transparent'] and x['layered'] for x in test['layers'])
 assert sorted(tuple(x['rect']) for x in test['layers'])==sorted(tuple(rect) for _,_,rect in api.EnumDisplayMonitors())
 print('PASS: A -> B -> A, no mirrored frames or releases, retired layers stopped, monitor bounds and hit tests passed.')
