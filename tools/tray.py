"""Test only this release process with an isolated WebView profile. No physical mouse input.
The message number is the tray-icon 0.27 Windows callback from Cargo.lock.
"""
import ctypes, json, os, subprocess, tempfile, time
from pathlib import Path
import win32con as con, win32gui as gui, win32process as proc

root=Path(__file__).resolve().parents[1]
version=json.loads((root/'src-tauri/tauri.conf.json').read_text('utf8'))['version']
exe=root/'release'/version/'Flux-Trails.exe'
results={}
with tempfile.TemporaryDirectory(prefix='flux-tray-',ignore_cleanup_errors=True) as profile:
    env=dict(os.environ,WEBVIEW2_USER_DATA_FOLDER=profile)
    app=subprocess.Popen([exe,'--tray'],env=env)
    def wait(fn,seconds=4):
        until=time.monotonic()+seconds
        while app.poll() is None and time.monotonic()<until:
            value=fn()
            if value: return value
            time.sleep(.025)
        raise AssertionError('Test process did not reach requested state')
    def owned(h): return gui.IsWindow(h) and proc.GetWindowThreadProcessId(h)[1]==app.pid
    def find(klass=None,title=None):
        found=[]
        def visit(h,_):
            if owned(h) and (not klass or gui.GetClassName(h)==klass) and (not title or gui.GetWindowText(h)==title): found.append(h)
        gui.EnumWindows(visit,0)
        return next(iter(found),None)
    def send(h,msg,w=0,l=0):
        assert owned(h)
        gui.PostMessage(h,msg,w,l)
    try:
        main=wait(lambda:find(title='Flux Trails'),8)
        tray=wait(lambda:find(klass='tray_icon_app'))
        time.sleep(1.5)
        assert not gui.IsWindowVisible(main)
        results['trayLaunchHidden']=True
        second=subprocess.run([exe],env=env,timeout=12)
        assert second.returncode==0
        wait(lambda:gui.IsWindowVisible(main))
        results['secondLaunchRestored']=True
        send(main,con.WM_CLOSE)
        wait(lambda:not gui.IsWindowVisible(main))
        time.sleep(.21)
        assert owned(main) and app.poll() is None
        results['closeRetainedProcess']=True
        send(tray,6002,0,con.WM_LBUTTONUP)
        wait(lambda:gui.IsWindowVisible(main))
        results['trayLeftRestored']=True
        send(main,con.WM_CLOSE)
        wait(lambda:not gui.IsWindowVisible(main))
        send(tray,6002,0,con.WM_RBUTTONUP)
        popup=wait(lambda:find(klass='#32768'))
        menu=gui.SendMessage(popup,0x01E1,0,0) # MN_GETHMENU
        assert menu
        items={}
        for i in range(gui.GetMenuItemCount(menu)):
            buf=ctypes.create_unicode_buffer(256)
            ctypes.windll.user32.GetMenuStringW(ctypes.c_void_p(menu),i,buf,256,con.MF_BYPOSITION)
            items[buf.value]=gui.GetMenuItemID(menu,i)
        results['trayMenu']=list(items)
        send(tray,con.WM_CANCELMODE)
        assert '开机启动' in items and '退出 Flux Trails' in items,items
        send(tray,con.WM_COMMAND,items['退出 Flux Trails'])
        assert app.wait(timeout=5)==0
        results['quitCommandExited']=True
    finally:
        print(results)
        if app.poll() is None:app.terminate();app.wait(timeout=5)
folder=root/'report'/f'v{version}'
folder.mkdir(exist_ok=True, parents=True)
(folder/'tray.json').write_text(json.dumps(results,indent=2,ensure_ascii=False),encoding='utf-8')
