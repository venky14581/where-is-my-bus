"""Drive a disposable Android emulator through the demo driver's trip."""
import json
from pathlib import Path
import re
import subprocess
import time
import urllib.request
import xml.etree.ElementTree as ET

out = Path('rehearsal')
out.mkdir(exist_ok=True)


def adb(*args):
    return subprocess.check_output(['adb', *args], timeout=25).decode().strip()


def shell(*args):
    return adb('shell', *args)


def screen(name):
    (out / (name + '.png')).write_bytes(subprocess.check_output(
        ['adb', 'exec-out', 'screencap', '-p'], timeout=15))


def find(label, tap=True, field=None):
    deadline = time.monotonic() + 35
    while time.monotonic() < deadline:
        shell('uiautomator', 'dump', '/sdcard/bus.xml')
        nodes = list(ET.fromstring(adb('exec-out', 'cat', '/sdcard/bus.xml')).iter('node'))
        labels = [(node.get('text') or node.get('content-desc') or '').strip() for node in nodes]
        for node, text in reversed(list(zip(nodes, labels))):
            if field is not None:
                fields = [n for n in nodes if n.get('class') == 'android.widget.EditText']
                if len(fields) <= field or node is not fields[field]:
                    continue
            elif label.lower() not in text.lower():
                continue
            if tap:
                x, y, right, bottom = map(int, re.findall(r'\d+', node.get('bounds')))
                shell('input', 'tap', str((x + right) // 2), str((y + bottom) // 2))
                time.sleep(1)
            return
        time.sleep(1)
    visible = [text for text in labels if text]
    raise RuntimeError(f'Awaiting {label}, found {visible[-10:]}')


def drive():
    if shell('getprop', 'ro.kernel.qemu') != '1':
        raise RuntimeError('This drill requires an Android emulator')
    shell('am', 'start', '-W', '-n', 'edu.amrita.where_is_my_bus/.MainActivity')
    time.sleep(7)
    find("I'm a driver")
    find('Driver ID', field=0)
    shell('input', 'text', 'DRV001')
    find('PIN', field=1)
    shell('input', 'text', '482913')
    time.sleep(1)
    if 'mInputShown=true' in shell('dumpsys', 'input_method'):
        shell('input', 'keyevent', 'KEYCODE_BACK')
        time.sleep(1)
    find('Sign in')
    find('Choose your language', False)
    find('English')
    find('Demo drive')
    find('Start Trip')
    find('End Trip', False)
    screen('running')
    shell('input', 'keyevent', 'KEYCODE_SLEEP')
    time.sleep(2)
    if 'mWakefulness=Asleep' not in shell('dumpsys', 'power'):
        raise RuntimeError('Screen sleep not confirmed')
    result = subprocess.run(['node', 'scripts/check-tracking.mjs', 'bus-01', '45'],
                            capture_output=True, text=True, timeout=65)
    (out / 'timing.txt').write_text(result.stdout)
    if result.returncode:
        raise RuntimeError('Screen-off observer failed ' + result.stdout + result.stderr)
    timing = json.loads(result.stdout.strip().splitlines()[-1])
    print(f"::notice::Screen off for {timing['seconds']}s, {timing['updates']} updates, longest gap {timing['longestGapSeconds']}s", flush=True)
    shell('input', 'keyevent', 'KEYCODE_WAKEUP')
    shell('wm', 'dismiss-keyguard')
    find('End Trip')
    find('End this trip?', False)
    find('End Trip')
    find('Start Trip', False)
    screen('ended')
    def read(url):
        request = urllib.request.Request(url, headers={'Authorization': 'Bearer owner'})
        with urllib.request.urlopen(request, timeout=5) as response:
            return json.load(response)

    for _ in range(45):
        live = read('http://127.0.0.1:9000/live/bus-01.json?ns=demo-whereismybus-default-rtdb')
        trip = read('http://127.0.0.1:8080/v1/projects/demo-whereismybus/databases/(default)/documents/trips/' + live['tripId'])
        status = trip['fields']['status']['stringValue']
        if live['status'] == status == 'ended':
            print('::notice::Both RTDB and Firestore confirmed trip end.', flush=True)
            return
        time.sleep(1)
    raise RuntimeError(f"End confirmation failed. RTDB {live['status']}, Firestore {status}")


try:
    drive()
except Exception as error:
    print('Error:', str(error).replace('\n', ' ')[:400], flush=True)
    raise
