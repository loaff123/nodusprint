# Coverage on a vertical wall

A classroom builder can have a panel and a pin in hand before knowing the exact wall bearing. Existing dial software already draws analemmas. The design question here is how many clock-hour samples can be retained for **every** bearing in a specified interval, and which integer-millimeter mounting point attains that count. The assumed demand for this particular workflow has no user-study evidence. See [background](NOTICE.md) and [acceptance criteria](ACCEPTANCE.md).

## Construction

1. In engine.mjs, enumerate days and hours at a fixed UTC offset. Estimate declination and the equation of time from Julian centuries. Convert the local hour angle to an east, north, up direction. Use the solar center without atmospheric bending.
2. Let A be the outward azimuth from true north, h the altitude and θ the wrapped solar azimuth minus A. The viewer faces the panel. The normal is (sin A, cos A, 0), viewer right is (−cos A, sin A, 0), and down is negative up. Cast a ray from the pin tip opposite the sun. Dividing by the incidence cos h cos θ gives a shadow offset of (d tan θ, d tan h / cos θ) for pin depth d.
3. Require altitude ≥ 5° and incidence ≥ 0.1 throughout the interval. This excludes backlighting and grazing rays. On that arc tangent is monotone. Secant is smallest nearest zero and largest at the farther endpoint. These extrema give the tight axis-aligned envelope, including the case where θ crosses zero. The box contains some unreachable positions. Containment of the full box is equivalent to containment of all shadows in a rectangular inset.
4. Subtract the minima from the left and top limits and maxima from the right and bottom limits. Intersect with the legal pin region and round inward to integer millimeters with 1e−9 mm edge slack. Each sample votes on one inclusive rectangle. Update four corners of a signed difference grid, then integrate rows and columns to recover the count at every pin. Maximize count, then minimize squared distance to center, then y and x in that order. Time O(S + WH), extra grid storage O(WH) for S samples and panel W × H. The objective counts individually robust times. Minimizing total losses under one adversarial rotation would be a different problem.
5. cli.mjs and app.mjs use the same solver and dial.mjs renderer. The JSON sequence uses one-based day of year and local hour. Classify in order as below, oblique, outside, fragile or covered. Fragile points fit at the assumed angle but fail somewhere in the interval. Bounds are available when the whole arc passes incidence. Coordinates are rounded to six decimals in JSON, three on the drawing. The SVG joins only consecutive covered dates within one hour. Labels use a clearance heuristic and can be omitted. Positions and scores are computed before display rounding.

## Experiments

Linux x86-64, Node 24.22.3, Python 3.12.14, Chromium 156.0.8078.79. Commands in [README](README.md). Locked dev versions in package-lock.json. Exact fixture comparisons may be sensitive to math library or runtime changes.

All methods receive the same daily hours, pin length, allowable grid, inset and final bearing test. The center baseline floors half sizes. The ideal-angle baseline optimizes on the same grid with zero tolerance, then faces the original uncertainty. No search cutoff. These comparisons measure coverage only.

| Input | Center | Ideal-angle placement retested | Robust | Scheduled |
| --- | ---: | ---: | ---: | ---: |
| Melbourne | 1634 | 2162 | 2180 | 3285 |
| Paris | 1739 | 2114 | 2184 | 3294 |
| Delhi | 1476 | 1786 | 1788 | 3285 |
| Paris, due north, noon | 0 | 0 | 0 | 366 |
| All 200 cases | 115524 | 156676 | 163342 | 767551 |

[Seed 127398](results.json) includes those four and 196 synthetic layouts. The robust count beat center 159 times and ideal-angle placement 117 times. All other comparisons tied, including 38 cases with no solution covering even one time. In one 284° case both optimizers chose (218,15) with 1121 covered. The largest gain over ideal-angle placement was 307 samples at ±19°. These pooled counts depend on the input distribution. Superiority or equality under this objective follows from exhaustive grid scoring. No speed or field performance advantage is inferred.

For Melbourne the nominal design fits 2363 samples only at its assumed wall bearing. Of 3285 scheduled samples the robust pin loses 55 to low sun, 308 to backlighting or grazing, 563 to the inset and 179 to bearing uncertainty.

- [Independent directions](ephem.json), seed 937601. Astronomy Engine topocentric, no refraction, 2817 instants including every 2024 Melbourne noon. Worst angular separation 0.016010°, RMS 0.005494°. Shifting one leap-day time by 60 s produced 0.242624° and failed the 0.05° gate. These are model differences, not a global error bound.
- [Independent placement](reference.json), seed 903719. Python ray-plane intersections at endpoints, interior angles and critical bearings compared with analytic bounds to 2e−9 mm. Exhaustive enumeration on 327 small boards (150078 pins, 3686 sun directions, 20 empty optima) matched counts and tie breaks. Seven intentional mutations detected. Small boards exercise the low-level algorithm outside UI size limits.
- [Stress run](timing.json). One 1200 × 800 mm 2028 solve with 8784 samples took 85.3 ms wall time, peak process RSS 50.4 MiB through solve. Single run, excluding SVG, browser and verification. Timing varies.
- Input and report tests rejected 76 malformed or inconsistent cases. XML tests checked dimensions, pin, calibration path and each daily point against four reports, and caught 12 mutations. A no-shadow request cannot export a print. Automated Chromium checks use 1280 × 940 and 390 × 844 CSS pixels, simulated touch, keyboard, both languages, downloads versus Node, resource checks and axe WCAG A/AA rules through 2.1. Automated checks cannot certify accessibility or physical printing.

## Failure cases and review

A ray at atan2(70,8) with an 8 mm pin can give 70.00000000000003 mm of drop. Strict flooring lost a valid boundary point. An edge slack regression now covers that value and rejects a ray 1e−7 degrees higher. A separate zero-inset kernel test exposed an invalid previous-row lookup, now guarded.

A 120 × 90 mm Paris panel, 5 mm pin, all hours, has 489 of 2975 covered points within 3 mm of the foot at nominal bearing. The warning is a heuristic. These points still count. The mount, crossings and penumbra can make a high score unreadable. No seasonal visibility mask, daylight saving, tilted surface, field trial or sub-hour calibration is included. Report verification detects changes inconsistent with recomputation, including changed ordering. A completely regenerated design can also verify.
