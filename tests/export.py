"""Read exported files as an external consumer. No SVG rendering required."""
import json
from pathlib import Path
import subprocess
import tempfile
from xml.etree import ElementTree as ET

NS = '{http://www.w3.org/2000/svg}'


def check(svg, report):
    root = ET.fromstring(svg)
    c, pin = report['input'], report['pin']
    w, h = c['width'], c['height']
    assert root.tag == NS+'svg'
    assert root.get('width') == f'{w}mm' and root.get('height') == f'{h}mm'
    assert root.get('viewBox') == f'0 0 {w} {h}'
    for node in root.iter():
        assert node.tag in {NS+t for t in ('svg','circle','path','g','text','title','rect')}
        assert not any(k.startswith('on') or k.endswith('href') or 'url(' in v
                       for k,v in node.attrib.items())
    assert root.find("./*[@id='scale']").get('d') == f'M5 {h-4}h50m0 -2v4m-50 -4v4'
    assert root.find("./*[@id='pin']").get('transform') == f"translate({pin['x']} {pin['y']})"
    covered = {(p['day'],p['hour']):p for p in report['marks'] if p['status']=='covered'}
    for group in root.findall("./*[@data-hour]"):
        hour = int(group.get('data-hour'))
        for p in group.findall(NS+'circle'):
            expected = covered.pop((int(p.get('data-day')),hour))
            for axis, length in [('x',w), ('y',h)]:
                pos = float(p.get('c'+axis))
                assert c['margin'] <= pos <= length-c['margin']
                assert abs(pos-expected[axis]) <= .000501
    assert not covered


def call(*args):
    return subprocess.check_output(['node','cli.mjs',*args],text=True)


if not __debug__:
    raise RuntimeError('Run without optimization')
with tempfile.TemporaryDirectory() as tmp:
    path = Path(tmp)/'input.json'
    custom = json.loads(call('--json'))['input']
    path.write_text(json.dumps(dict(custom,width=121,height=93,depth=8,start=0,end=23)))
    for sample in ['melbourne','paris','delhi',str(path)]:
        report = json.loads(call('--json',sample))
        svg = call('--svg',sample)
        check(svg,report)
        for bad in [svg.replace('h50m','h49m'),svg.replace('translate(','translate(1'),
                    svg.replace('data-day="','data-day="99',1)]:
            try:
                check(bad,report)
            except (AssertionError, KeyError):
                continue
            raise AssertionError('damaged print passed')
    path.write_text(json.dumps(dict(custom,start=0,end=0)))
    result = subprocess.run(['node','cli.mjs','--svg',str(path)],capture_output=True)
    assert result.returncode and not result.stdout and b'No covered shadows' in result.stderr
print('4 SVGs passed, 12 corruptions rejected, empty SVG refused')
