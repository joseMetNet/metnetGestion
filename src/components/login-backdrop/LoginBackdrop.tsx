import styles from "./LoginBackdrop.module.scss";

const STARS: [number, number, number][] = [
  [0, 829, 1.3],
  [337, 656, 1.7],
  [527, 677, 2.0],
  [869, 616, 1.8],
  [1307, 218, 1.4],
  [1133, 628, 0.9],
  [1094, 421, 2.3],
  [1292, 111, 1.6],
  [1477, 620, 1.8],
  [924, 821, 2.3],
  [596, 302, 2.1],
  [532, 137, 1.3],
  [686, 265, 2.3],
  [892, 656, 2.2],
  [94, 246, 1.7],
  [814, 379, 1.1],
  [1454, 49, 1.4],
  [551, 598, 2.3],
  [824, 149, 1.4],
  [454, 328, 1.5],
  [532, 478, 1.8],
  [373, 816, 1.5],
  [1381, 572, 1.8],
  [826, 454, 1.9],
  [1503, 357, 1.9],
  [402, 528, 1.4],
  [529, 352, 2.1],
  [1404, 100, 2.1],
  [124, 366, 1.0],
  [125, 897, 1.2],
  [1012, 130, 1.5],
  [949, 124, 2.3],
  [1415, 802, 2.2],
  [1452, 685, 1.2],
  [17, 223, 0.9],
  [3, 555, 1.2],
  [1186, 440, 1.9],
  [381, 794, 1.2],
  [598, 805, 1.0],
  [783, 3, 2.3],
  [1019, 830, 0.8],
  [1440, 169, 2.3],
  [904, 611, 1.2],
  [356, 188, 1.7],
  [84, 692, 1.9],
  [1143, 448, 0.9],
  [176, 827, 1.0],
  [1101, 804, 0.9],
  [1413, 775, 2.4],
  [1527, 688, 1.5],
  [397, 655, 2.2],
  [637, 211, 1.4],
  [1419, 503, 1.4],
  [994, 661, 1.3],
  [1160, 380, 1.1],
  [499, 887, 2.4],
  [1012, 785, 2.3],
  [319, 581, 1.0],
  [796, 502, 2.0],
  [1513, 434, 1.1],
];

export function LoginBackdrop() {
  return (
    <svg
      className={styles.backdrop}
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="streak-teal">
          <stop offset="0" stopColor="#12c4c0" stopOpacity="0" />
          <stop offset="1" stopColor="#12c4c0" />
        </linearGradient>
        <linearGradient id="streak-blue">
          <stop offset="0" stopColor="#009af6" stopOpacity="0" />
          <stop offset="1" stopColor="#009af6" />
        </linearGradient>
        <linearGradient id="streak-indigo">
          <stop offset="0" stopColor="#3a22c8" stopOpacity="0" />
          <stop offset="1" stopColor="#3a22c8" />
        </linearGradient>
      </defs>
      <g className={styles.stars}>
        {STARS.map(([x, y, r], index) => (
          <circle key={index} cx={x} cy={y} r={r} style={{ animationDelay: `${-(index % 7)}s` }} />
        ))}
      </g>
      <g className={styles.far} transform="rotate(-45 1200 450)">
        <rect x="760" y="60" width="700" height="120" rx="60" fill="url(#streak-indigo)" />
        <rect x="900" y="330" width="820" height="150" rx="75" fill="url(#streak-teal)" />
        <rect x="620" y="720" width="760" height="130" rx="65" fill="url(#streak-indigo)" />
      </g>
      <g className={styles.near} transform="rotate(-45 1200 450)">
        <rect x="1080" y="196" width="520" height="64" rx="32" fill="url(#streak-blue)" />
        <rect x="1240" y="276" width="460" height="40" rx="20" fill="url(#streak-teal)" />
        <rect x="980" y="560" width="620" height="76" rx="38" fill="url(#streak-indigo)" />
        <rect x="1120" y="652" width="380" height="44" rx="22" fill="url(#streak-blue)" />
        <rect x="700" y="880" width="420" height="52" rx="26" fill="url(#streak-teal)" />
      </g>
    </svg>
  );
}
