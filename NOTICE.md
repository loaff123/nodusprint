# Methods and rights

Nodusprint is MIT licensed. The drawing, example layouts, implementation and tests are original. The city coordinates are approximate illustrations. No map, external imagery, third-party script or data service is needed to run a design.

The solar model follows the equation of time and solar declination approach described in NOAA GML's [solar calculation details](https://gml.noaa.gov/grad/solcalc/calcdetails.html), based on Jean Meeus, *Astronomical Algorithms*. This implementation uses an unbent ray and omits atmospheric refraction. Neither accuracy certification nor endorsement is implied.

For context on vertical dials and analemmas see the [Shadows manual](https://www.shadowspro.com/download/UserManualEN.41.pdf). This project's placement objective counts the samples that remain within the panel inset over the full bearing interval. It cannot certify the reading of a physical dial.

Development only, installed separately via package-lock.json:
- [Astronomy Engine](https://github.com/cosinekitty/astronomy), MIT, independent solar comparison.
- [Playwright](https://github.com/microsoft/playwright), Apache-2.0, browser tests. Its optional fsevents dependency is MIT.
- [axe-core](https://github.com/dequelabs/axe-core), MPL-2.0, automated accessibility tests.

## 中文

本项目采用 MIT 许可。示例中的墙向和尺寸用于教学，未经现场测量。太阳方向使用上列资料所述算法近似计算，未校正折射。墙向误差范围内的覆盖只描述针尖影子是否落入安全区。网页及命令行均无需第三方运行库，以上测试依赖单独安装。
