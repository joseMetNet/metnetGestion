import Image from "next/image";
import styles from "./BrandMark.module.scss";

interface BrandMarkProps {
  appName: string;
  logoUrl: string | null;
  size?: number;
}

export function BrandMark({ appName, logoUrl, size = 36 }: BrandMarkProps) {
  if (logoUrl) {
    return (
      <span className={`${styles.mark} ${styles.withLogo}`} style={{ width: size, height: size }}>
        <Image src={logoUrl} alt={appName} width={size} height={size} unoptimized />
      </span>
    );
  }
  return (
    <span className={styles.mark} style={{ width: size, height: size, fontSize: Math.round(size * 0.44) }} aria-hidden="true">
      {appName.trim().charAt(0).toUpperCase()}
    </span>
  );
}
