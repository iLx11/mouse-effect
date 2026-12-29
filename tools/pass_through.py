"""Cross-process pass-through probe. Owns its test surface, never targets a user's app."""
import time
import win32api as api
import win32gui as gui
import win32con as con


def measure(main, layers):
    if not __debug__: raise RuntimeError('Do not run the probe with assertions disabled')
    received = []
    sent = []
    matches = []
    events = {con.WM_LBUTTONDOWN: 'left-down', con.WM_LBUTTONUP: 'left-up',
              con.WM_LBUTTONDBLCLK: 'double', con.WM_RBUTTONDOWN: 'right-down',
              con.WM_RBUTTONUP: 'right-up'}
    def handle(hwnd, msg, wp, lp):
        if msg in events:
            received.append([events[msg], time.time_ns()/1e6])
            return 0
        if msg == con.WM_MOUSEMOVE and wp & con.MK_LBUTTON:
            received.append(['drag', time.time_ns()/1e6])
        return gui.DefWindowProc(hwnd, msg, wp, lp)

    def wait(sec):
        until = time.perf_counter()+sec
        while time.perf_counter()<until:
            gui.PumpWaitingMessages()
            time.sleep(.0005)
        gui.PumpWaitingMessages()

    cls = gui.WNDCLASS()
    cls.lpszClassName = 'FluxExternalClickTest'
    cls.style = con.CS_DBLCLKS
    cls.lpfnWndProc = handle
    cls.hInstance = api.GetModuleHandle(None)
    cls.hbrBackground = gui.GetStockObject(con.DKGRAY_BRUSH)
    atom = gui.RegisterClass(cls)
    l,t,r,b = gui.GetWindowRect(main)
    x,y = (l+r)//2,(t+b)//2
    hwnd = gui.CreateWindowEx(0,atom,'Flux · 测试点击穿透',con.WS_POPUP|con.WS_CAPTION,
                               x-380,y-170,760,340,0,0,cls.hInstance,None)
    orig = last = api.GetCursorPos()
    def go(dx,dy):
        nonlocal last
        assert last == api.GetCursorPos() and gui.GetForegroundWindow()==hwnd, ('probe interrupted', last == api.GetCursorPos(),gui.GetForegroundWindow()==hwnd)
        assert gui.WindowFromPoint((x+dx,y+dy))==hwnd
        last = (x+dx,y+dy)
        api.SetCursorPos(last)
        wait(.008)
    def click(button='left',drag=False):
        assert gui.GetForegroundWindow()==hwnd and api.GetCursorPos()==last and gui.WindowFromPoint(last)==hwnd
        assert not any(api.GetAsyncKeyState(k)&0x8000 for k in (1,2,4))
        left=button=='left'
        sent.append([button if not drag else 'drag',time.time_ns()/1e6])
        api.mouse_event(con.MOUSEEVENTF_LEFTDOWN if left else con.MOUSEEVENTF_RIGHTDOWN,0,0,0,0)
        try:
            wait(.022)
            if drag:
                for i in range(1,16): go(10*i,55)
        finally:
            api.mouse_event(con.MOUSEEVENTF_LEFTUP if left else con.MOUSEEVENTF_RIGHTUP,0,0,0,0)
        wait(.052)
    try:
        gui.ShowWindow(hwnd,con.SW_SHOW)
        gui.SetForegroundWindow(hwnd)
        wait(.2)
        # The independent target is a normal (not topmost) window below Flux.
        assert gui.GetForegroundWindow()==hwnd and gui.GetWindowLong(hwnd,con.GWL_EXSTYLE)&8==0
        assert all(gui.GetWindowLong(h,con.GWL_EXSTYLE)&8 for h in layers)
        for i in range(5):
            for j in range(52): go((j-26)*10*(1 if i%2 else -1),0)
            go(0,0)
            wait(.036)
            matches.append(gui.WindowFromPoint(last)==hwnd)
            click();click()
            if i==1: click('right')
            if i==3: click(drag=True)
        wait(.12)
    finally:
        if api.GetCursorPos()==last:api.SetCursorPos(orig)
        gui.DestroyWindow(hwnd)
        gui.UnregisterClass(atom,cls.hInstance)
    return {'sent':sent,'received':received,'centerHits':matches}
