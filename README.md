# Nodusprint

[Try Nodusprint · 在线体验](https://loaff123.github.io/nodusprint/)

A 48 mm pin on a 260 × 180 mm Melbourne wall dial fits 1,634 hourly shadow tips when mounted at the center. Move the pin 15 mm right and 80 mm up and the same panel fits 2,180. Both counts allow the wall to face anywhere from 11° to 19° east of true north.

For a teacher or maker with a fixed panel, Nodusprint finds where to put the pin, draws a full-size SVG, and explains which dates and hours fall outside the design. It optimizes geometric coverage. The gain over a placement optimized for a perfectly measured wall is smaller, 18 samples here. [See the comparison and its limits](REPORT.md).

## Try it offline

Use Node 22.12 or newer. The solver and website have no runtime packages.

```sh
node cli.mjs
node cli.mjs --svg > dial.svg
node cli.mjs --json > report.json
node cli.mjs --verify report.json
```

```text
2027 UTC+10:00 | 260 x 180 mm | 15° ± 4°
Pin from top left (mm) 145, 10 | depth 48
Covered 2180/3285 | center 1634 | zero-tolerance design 2162
Hours labeled 8, 9, 10, 11, 12, 13, 14, 15, 16
```

Append `paris`, `delhi` or a JSON file path after `--demo`, `--svg` or `--json`. To repeat the default case save the following as `wall.json` and run `node cli.mjs --demo wall.json`.

```json
{"lat":-37.8136,"lon":144.9631,"offset":600,"year":2027,"bearing":15,"tolerance":4,"start":8,"end":16,"width":260,"height":180,"margin":10,"depth":48}
```

| Input | Units and limits |
| --- | --- |
| lat, lon | Degrees north −75…75, east −180…180 |
| bearing, tolerance | Outward normal clockwise from true north 0…360°, symmetric half-width 0…20° |
| offset, year | Fixed minutes east of UTC −720…840, year 2000…2050 |
| start, end | Inclusive hours 0…23 within the same day |
| width, height | 120…1200 and 90…800 mm |
| margin, depth | Edge inset 10…40 and perpendicular pin length 5…200 mm |

Only the four angles allow fractions. All fields are required. Reports include coordinates. Check them before sharing. Verification recomputes the entire schedule on the current engine and checks consistency. It provides no proof of origin.

## Inspect and build

For the bilingual browser tool serve the static files from a fresh directory on loopback.

```sh
mkdir preview-site
sh tests/static.sh preview-site/nodusprint
python3 -m http.server 8000 --bind 127.0.0.1 --directory preview-site
```

Visit http://127.0.0.1:8000/nodusprint/ and select 12:00 under Focus. On 21 June 2027 the nominal shadow falls 137.1 mm right and 36.4 mm down from the upper left. The orange box spans 133.7–140.5 mm horizontally. Scrub the date with arrow keys. Change the bearing uncertainty to zero and recalculate to see the price of uncertainty.

1. Check the wall is vertical, level across the top and unobstructed. Measure the outward normal, including magnetic declination correction if necessary. The city examples are illustrative.
2. Print at 100% without fitting to the page. Measure the 50 mm bar and check the 10 mm grid in both directions. Face the print and mount a blunt pin at the crosshair, perpendicular to the face. Check the actual exposed length.
3. Read the tip shadow. Each trace follows one fixed-offset clock hour over the year. Open rings mark month starts when covered. Use the date inspector to resolve crossings and omitted labels. Orange marks appear only on screen. Convert daylight saving separately.

Coverage can coexist with inaccurate readings. Wall rotation shifts the tip relative to the printed line. Clouds, refraction, obstacles, wall tilt, pin thickness and installation error are outside the model. Short pins may crowd the mount. No physical installation was tested.

## Reproduce

```sh
npm test
npm ci --ignore-scripts --no-audit --no-fund
FULL=1 BROWSER_TESTS=1 sh tests/run.sh
```

The first command works offline with Node and a POSIX shell. Full tests add Python 3.12 (standard library) and locked dev packages. Browser tests use Chromium at `/usr/bin/chromium` or set `CHROMIUM`. See `preview/` for outputs. Reference snapshots use the [tested environment](REPORT.md). MIT · [Methods and dependencies](NOTICE.md).

## 简体中文

在固定尺寸的竖直墙面日晷上，直针应装在哪里？墨尔本示例采用 260 × 180 毫米面板和 48 毫米直针，墙面外法线方位为真北顺时针 15°，容差 ±4°。居中安装可覆盖 1,634 个整点。按墙向精确设计再用同一容差复核，覆盖 2,162 个。直接按容差选址可覆盖 2,180 个。

使用 Node 22.12 以上版本，在源码目录运行 `node cli.mjs` 即可离线复现。运行 `node cli.mjs --svg > dial.svg` 导出图纸。可复制上面的 JSON，修改后运行 `node cli.mjs --demo wall.json`。经纬度北、东为正，时差为 UTC 以东分钟数，全年固定，起止整点都计入。尺寸、边距和针长均以毫米计。报告含输入坐标，分享前请检查。

网页版可按上方三行静态服务命令启动。右上角切换简体中文，突出显示 12 时，拖动日期查看针尖影子。橙框表示墙向误差造成的位置外包范围。按原尺寸打印，用 50 毫米标尺和横纵网格校验。面对墙面，从左上角向右 145、向下 10 毫米处安装垂直板面的钝头直针。空心圆代表能覆盖的每月首日。

覆盖只衡量针尖影子是否始终落入安全区。墙向误差仍会使读数偏移。曲线可能重叠，短针可能受底座遮挡，夏令时须另行换算。城市示例为计算案例，未经实地测量。离线运行 `npm test`，完整复核见上方命令和[技术报告](REPORT.md)。
