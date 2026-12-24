"""Drives the installed APK on an emulator or phone over adb. Server must be reachable at SERVER from the device."""
import os, re, subprocess, sys, time, xml.etree.ElementTree as ET
SERVER = os.environ.get('SERVER', 'http://10.0.2.2:8080'); SHOTS = os.environ.get('SHOTS'); P = 'id.icpm.monitor'; n = 0
sh = lambda *a: subprocess.run(['adb', 'shell', *a], capture_output=True, text=True).stdout
def nodes():
    for _ in range(20):
        if 'dumped to' not in sh('uiautomator', 'dump', '/sdcard/u.xml'): time.sleep(1); continue  # a failed dump leaves the previous file behind
        x = sh('cat', '/sdcard/u.xml')
        try: return [(e.get('text') or '', e.get('content-desc') or '', list(map(int, re.findall(r'\d+', e.get('bounds')))), e.get('class')) for e in ET.fromstring(x).iter('node')]
        except ET.ParseError: time.sleep(1)
    raise SystemExit('no ui dump')
def find(s, exact=False): return next((b for t, d, b, c in nodes() if (s == t or s == d if exact else s in t or s in d)), None)
def wait(s, sec=300, exact=False):
    end = time.time() + sec
    while time.time() < end:
        b = find(s, exact)
        if b: return b
        w = find('Wait', True) if find("isn't responding") else None  # slow emulators only
        if w: sh('input', 'tap', str((w[0] + w[2]) // 2), str((w[1] + w[3]) // 2))
        time.sleep(1)
    raise AssertionError(f'not on screen: {s}\n' + ' | '.join(t for t, *_ in nodes() if t)[:900])
def tap(s, exact=False): b = wait(s, exact=exact); sh('input', 'tap', str((b[0] + b[2]) // 2), str((b[1] + b[3]) // 2)); time.sleep(2)
def swipe(up=False): a, b = ('750', '1350') if up else ('1350', '750'); sh('input', 'swipe', '540', a, '540', b, '2000'); time.sleep(2)
def scroll(s, times=60, exact=False):
    for i in range(times):  # down first, then back up in case a slow device overshot
        b = find(s, exact)
        if b: return b
        swipe(i >= times // 2)
    raise AssertionError(f'not found by scrolling: {s}')
def open_until(target, result):
    for _ in range(4):  # a tap during a fling only stops the fling
        time.sleep(3); tap(target, True)
        for _ in range(5):  # give a slow device time before tapping again, which would close it
            if find(result): return
            time.sleep(4)
    raise AssertionError(f'{target} did not open')
def shot(k):
    if SHOTS: open(f'{SHOTS}/{k}.png', 'wb').write(subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True).stdout)
def ok(s): global n; n += 1; print(f'ok {n} {s}', flush=True)
sh('pm', 'clear', P); sh('logcat', '-c'); sh('am', 'start', '-n', f'{P}/.MainActivity')
wait('123 Pejabat, Dinilai dari Institusinya'); wait('Data bawaan aplikasi'); shot('and_home'); ok('opens offline in Indonesian with bundled official data')
tap('English', True); wait('123 Officials, Assessed Through Their Institutions'); ok('language switch'); 
tap('Cabinet', True); wait('Showing 123 of 123'); shot('and_dir'); tap('Name, position or ministry'); sh('input', 'text', 'finance'); wait('Showing 5 of 123'); wait('Suahasil Nazara'); ok('search')
sh('input', 'keyevent', '111'); time.sleep(1); tap('Suahasil Nazara'); wait('Minister of Finance'); wait('Provisional'); shot('and_prof'); ok('profile opens with a score labeled provisional'); scroll('Awaiting Verification'); shot('and_facts'); ok('sourced facts are labeled as awaiting verification'); sh('input', 'keyevent', '4'); wait('Showing 5'); ok('back returns to the filtered list')
tap('Reshuffles', True); wait('Agriculture Seat'); ok('reshuffles'); tap('Methodology', True); wait('25%'); ok('methodology')
tap('More', True); tap('https://'); sh('input', 'text', 'http://example.com'); sh('input', 'keyevent', '111'); tap('Save and Connect'); time.sleep(4); assert not find('Connected. Data updated'); ok('plain http to a public address is refused')
b = next(b for t, d, b, c in nodes() if c == 'android.widget.EditText'); sh('input', 'tap', str(b[2] - 30), str((b[1] + b[3]) // 2)); sh('input', 'keyevent', '123'); [sh('input', 'keyevent', *['67'] * 20) for _ in range(2)]; sh('input', 'text', SERVER); sh('input', 'keyevent', '66'); wait('Connected. Data updated', 300); shot('and_more'); ok('connects to the same server as the website')
scroll('View Sample Data'); tap('View Sample Data'); wait('Every person, institution and figure'); wait('Connected. Data updated', 300); shot('and_shome'); tap('Cabinet', True); wait('87.3'); tap('Tokoh Contoh B'); wait('87.26'); wait('Strong Performance'); shot('and_sprof'); ok('sample scores match the server')
scroll('Policy Execution & Delivery', exact=True); open_until('Policy Execution & Delivery', 'Performance Agreement Targets Achieved'); shot('and_crit'); ok('criterion opens to evidence'); scroll('Score over Time'); swipe(); shot('and_hist')
sh('input', 'keyevent', '4'); sh('svc', 'wifi', 'disable'); sh('svc', 'data', 'disable'); sh('am', 'force-stop', P); sh('am', 'start', '-n', f'{P}/.MainActivity'); wait('Assessed Through Their Institutions', 300); wait('Offline mode'); ok('works offline from the last download, language remembered'); sh('svc', 'wifi', 'enable'); sh('svc', 'data', 'enable')
log = subprocess.run(['adb', 'logcat', '-d'], capture_output=True, text=True).stdout; assert 'FATAL EXCEPTION' not in log, log[log.index('FATAL'):][:1500]; ok('no crashes'); print(f'{n} Android checks passed')
