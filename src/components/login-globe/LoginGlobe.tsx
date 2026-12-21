import Image from "next/image";
import globe from "@/assets/metnet-globe.png";
import styles from "./LoginGlobe.module.scss";

function Orbits({ front = false }: { front?: boolean }) {
  const clipPath = front ? "url(#orbit-front)" : undefined;

  return (
    <svg className={styles.orbits} viewBox="0 0 1000 1000">
      {front && (
        <clipPath id="orbit-front">
          <rect x="-100" y="500" width="1200" height="600" />
        </clipPath>
      )}
      <g transform="rotate(-20 500 500)">
        <g clipPath={clipPath}>
          <ellipse className={styles.orbit} cx="500" cy="500" rx="480" ry="120" />
          <circle className={`${styles.satellite} ${styles.satelliteOrange}`} r="11" />
        </g>
      </g>
      <g transform="rotate(32 500 500)">
        <g clipPath={clipPath}>
          <ellipse className={`${styles.orbit} ${styles.orbitFaint}`} cx="500" cy="500" rx="450" ry="170" />
          <circle className={`${styles.satellite} ${styles.satelliteBlue}`} r="8" />
        </g>
      </g>
    </svg>
  );
}

export function LoginGlobe() {
  return (
    <div className={styles.stage} aria-hidden="true">
      <div className={styles.glow} />
      <Orbits />
      <div className={styles.globe}>
        <Image src={globe} alt="" fill preload sizes="(max-width: 860px) 110vw, 60vw" />
      </div>
      <div className={styles.shade} />
      <Orbits front />
    </div>
  );
}
