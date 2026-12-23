// Four places to surf. Each is only light and colour (plus snow and ice): the wave itself is the same everywhere.
// sun: direction, its z must stay negative. SC sunlight, PA fill light, De/Mi/Te deep, mid and lit water, fx: aurora, snow, wetsuit, glowing wake
// zen mid ha hb: sky overhead, middle, horizon away from and toward the sun. gl glow round the sun, cs/ca lit and shaded cloud, cov cloud cover, exp exposure
const SPOTS = [
  { id: 'emerald', name: 'Emerald Bay', sun: [-.55, .36, -.8], SC: [5.2, 4.16, 2.912], PA: [1, 1, 1], De: [.0014, .052, .080], Mi: [.004, .190, .210], Te: [1, 1, 1], fx: [0, 0, 0, 0],
    zen: [.045, .15, .40], mid: [.16, .36, .66], ha: [.56, .68, .76], hb: [1.25, .98, .70], gl: [1, .80, .58], cs: [3.3, 2.74, 2.11], ca: [1, 1, 1], cov: 0, aur: 0, exp: .78 },
  { id: 'sunset', name: 'Last Light', sun: [-.66, .125, -.74], SC: [6.2, 2.7, .95], PA: [1.0, .66, .72], De: [.008, .034, .070], Mi: [.030, .115, .165], Te: [3.2, .84, .62], fx: [0, 0, 0, 0],
    zen: [.060, .085, .27], mid: [.36, .22, .42], ha: [.60, .36, .46], hb: [1.75, .56, .15], gl: [1.05, .34, .08], cs: [4.0, 1.30, .50], ca: [1.05, .60, .78], cov: .03, aur: 0, exp: .80 },
  { id: 'aurora', name: 'Aurora Night', sun: [-.50, .42, -.76], SC: [.52, .68, .95], PA: [.20, .32, .36], De: [.0035, .115, .165], Mi: [.008, .33, .36], Te: [.18, .38, .38], fx: [1, 1, 1, 1],
    zen: [.004, .011, .032], mid: [.009, .024, .052], ha: [.016, .040, .068], hb: [.026, .056, .090], gl: [.03, .045, .07], cs: [.20, .27, .38], ca: [.05, .07, .10], cov: -.09, aur: 1, exp: 1.7 },
  { id: 'ice', name: 'Iceberg Bay', sun: [-.42, .40, -.81], SC: [4.7, 4.3, 3.75], PA: [1.1, 1.16, 1.3], De: [.003, .042, .066], Mi: [.012, .155, .185], Te: [1.2, .95, 1.08], fx: [0, 1, 1, 0],
    zen: [.10, .21, .41], mid: [.30, .46, .64], ha: [.70, .80, .88], hb: [1.2, 1.1, .98], gl: [.85, .80, .72], cs: [3.0, 2.8, 2.6], ca: [1.05, 1.08, 1.1], cov: .06, aur: 0, exp: .74, bergs: true }
];
