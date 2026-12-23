// Pixel size of each photo's 900px version, so the browser can reserve space before it loads.
const SIZES: Record<string, [number, number]> = {"chokha":[900,505],"classic-litti":[900,600],"ghee-litti":[900,600],"litti-coal":[900,600],"litti-grill":[900,1008],"litti-leaf":[900,600],"litti-pair":[900,505],"litti-rustic":[900,596],"malpua-almond":[900,594],"malpua-frying":[900,677],"malpua-glossy":[900,900],"malpua-kadhai":[900,598],"malpua-mawa":[900,675],"malpua-plate":[900,609],"malpua-rabri":[900,900],"malpua-syrup":[900,675],"thekua-chhath":[900,598],"thekua-golden":[900,1200],"thekua-moulds":[900,675],"thekua-pattern":[900,506],"thekua-plate":[900,1200]};

/** A wide/tall brand photo from /public/images/photos, served at 900px or 1800px depending on the screen. */
export function Photo({
  name,
  alt,
  className = "",
  sizes = "(min-width: 1024px) 40vw, 90vw",
  priority = false,
}: {
  name: string;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  const [w, h] = SIZES[name] ?? [900, 600];
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      width={w}
      height={h}
      src={`/images/photos/${name}-900.webp`}
      srcSet={`/images/photos/${name}-900.webp 900w, /images/photos/${name}-1800.webp 1800w`}
      sizes={sizes}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={priority ? "high" : undefined}
      className={`w-full object-cover ${className || "h-full"}`}
    />
  );
}

/** Photos shown in the scrolling strip and the gallery, with captions in Hindi and English. */
export const GALLERY: { name: string; en: string; hi: string }[] = [
  { name: "ghee-litti", en: "Ghee Litti Chokha", hi: "घी लिट्टी चोखा" },
  { name: "malpua-rabri", en: "Rabri Malpua", hi: "रबड़ी मालपुआ" },
  { name: "thekua-chhath", en: "Chhath Thekua", hi: "छठ ठेकुआ" },
  { name: "litti-coal", en: "Coal-roasted Litti", hi: "अंगीठी लिट्टी" },
  { name: "malpua-mawa", en: "Mawa Malpua", hi: "मावा मालपुआ" },
  { name: "chokha", en: "Baingan Chokha", hi: "बैंगन चोखा" },
  { name: "thekua-golden", en: "Gud Thekua", hi: "गुड़ ठेकुआ" },
  { name: "classic-litti", en: "Classic Litti", hi: "लिट्टी" },
  { name: "malpua-frying", en: "Fresh off the kadhai", hi: "कड़ाही से ताज़ा" },
  { name: "thekua-pattern", en: "Hand-pressed Thekua", hi: "साँचे वाला ठेकुआ" },
  { name: "litti-leaf", en: "Litti on a leaf", hi: "पत्ते पर लिट्टी" },
  { name: "malpua-syrup", en: "Malpua in chashni", hi: "चाशनी मालपुआ" },
  { name: "thekua-plate", en: "Dry-fruit Thekua", hi: "मेवा ठेकुआ" },
  { name: "litti-grill", en: "On the grill", hi: "जाली पर लिट्टी" },
  { name: "malpua-almond", en: "Badam Malpua", hi: "बादाम मालपुआ" },
  { name: "thekua-moulds", en: "Wooden saancha", hi: "लकड़ी का साँचा" },
];
