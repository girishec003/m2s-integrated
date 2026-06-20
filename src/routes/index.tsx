import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import {
  ShoppingBag,
  Star,
  ArrowLeft,
  Check,
  Minus,
  Plus,
  X,
  Smartphone,
  ShieldCheck,
  Copy,
} from "lucide-react";
import upiQrImg from "@/assets/upi-qr.png";
import {
  getCollectionStatus,
  initiateCollection,
  type CollectionStatusResponse,
  type InitiateCollectionResponse,
} from "@/lib/paymentsApi";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Monday2Sunday — Work Better. Live Better. Every Day." },
      {
        name: "description",
        content:
          "Premium ergonomic furniture engineered for the way you actually work. Chairs, standing desks, and accessories built for daily focus.",
      },
      { property: "og:title", content: "Monday2Sunday — Ergonomic Furniture" },
      {
        property: "og:description",
        content: "Work Better. Live Better. Every Day.",
      },
    ],
  }),
  component: App,
});

const products = [
  {
    id: 1,
    name: "ErgoFlex Pro Chair",
    category: "ERGONOMIC CHAIR",
    tagline: "Lumbar-support mesh chair for 8-hour focus sessions",
    price: 24999,
    rating: 4.8,
    features: [
      "Adjustable lumbar support with 4-zone control",
      "Breathable 3D mesh back panel",
      "Armrests: height + width + rotation adjustable",
      "5-year manufacturer warranty",
    ],
    description:
      "The ErgoFlex Pro is designed for professionals who spend long hours at their desk. With precision lumbar adjustment and a breathable mesh back, it adapts to your posture — not the other way around.",
    color: "#E8F4FD",
  },
  {
    id: 2,
    name: "StandDesk Elite",
    category: "STANDING DESK",
    tagline: "Electric height-adjustable desk with memory settings",
    price: 42999,
    rating: 4.7,
    features: [
      "Dual-motor electric lift (58–123cm range)",
      "4 memory height presets",
      "Anti-collision sensor technology",
      "Solid bamboo desktop surface",
    ],
    description:
      "Switch between sitting and standing with a single touch. The StandDesk Elite's whisper-quiet dual motors and bamboo surface bring premium ergonomics to any workspace.",
    color: "#FFF3E8",
  },
  {
    id: 3,
    name: "NeckEase Monitor Arm",
    category: "MONITOR ARM",
    tagline: "Full-motion dual monitor arm for perfect eye alignment",
    price: 8999,
    rating: 4.9,
    features: [
      "Full 360° rotation and tilt adjustment",
      'Supports up to 27" monitors (up to 8kg each)',
      "Integrated cable management channel",
      "Gas spring mechanism for effortless repositioning",
    ],
    description:
      "Eliminate neck strain by placing your monitors at exactly the right height and angle. The NeckEase arm installs in minutes and holds its position with precision gas spring technology.",
    color: "#F0F4FF",
  },
  {
    id: 4,
    name: "FootRest Pro",
    category: "FOOTREST",
    tagline: "Rocking footrest with massage surface for active sitting",
    price: 3499,
    rating: 4.6,
    features: [
      "15° adjustable tilt angle",
      "Textured massage surface for circulation",
      "Non-slip base, velvet top surface",
      "Compact design fits under any desk",
    ],
    description:
      "Often overlooked, foot positioning is critical for lower back health. The FootRest Pro keeps your feet supported and legs at the ideal 90° angle throughout your workday.",
    color: "#F4F0FF",
  },
  {
    id: 5,
    name: "WristGuard Keyboard Tray",
    category: "KEYBOARD TRAY",
    tagline: "Under-desk tray with negative tilt for wrist health",
    price: 5999,
    rating: 4.5,
    features: [
      "Negative tilt (-15°) to reduce wrist extension",
      "Gel wrist rest included",
      "Slides out 30cm for natural arm positioning",
      "Universal clamp fits desks 1.5–6cm thick",
    ],
    description:
      "Typing at desktop level strains your wrists over time. The WristGuard tray brings your keyboard to the correct height and angle, reducing the risk of repetitive strain injury.",
    color: "#F0FFF4",
  },
  {
    id: 6,
    name: "LumbarPillow Active",
    category: "LUMBAR SUPPORT",
    tagline: "Memory foam lumbar cushion with posture strap",
    price: 1999,
    rating: 4.7,
    features: [
      "High-density memory foam core",
      "Dual adjustable positioning straps",
      "Breathable mesh cover (removable + washable)",
      "Works with any chair",
    ],
    description:
      "An instant ergonomic upgrade for any chair. The LumbarPillow Active uses contoured memory foam to fill the lumbar gap and maintain the natural curve of your lower spine.",
    color: "#FFF8F0",
  },
];

type Product = (typeof products)[number];

const display = { fontFamily: '"Playfair Display", serif' };
const body = { fontFamily: '"Inter", sans-serif' };
const checkoutConfig = {
  merchantVpa: import.meta.env.VITE_MERCHANT_VPA || "monday2sunday@upi",
};

const fmt = (n: number) => "₹" + n.toLocaleString("en-IN");
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const collectionTxnId = (value?: InitiateCollectionResponse | CollectionStatusResponse | null) => {
  return value?.txnId || value?.txn_id || "";
};
const collectionMessage = (value?: InitiateCollectionResponse | CollectionStatusResponse | null) => {
  return value?.statusMessage || value?.status_message || value?.status || "";
};
const qrImageUrl = (value: string) => {
  return `https://api.qrserver.com/v1/create-qr-code/?size=192x192&data=${encodeURIComponent(value)}`;
};
const isCollectionSuccess = (status?: string) => String(status || "").toUpperCase() === "SUCCESS";
const isCollectionFailure = (status?: string) => {
  return ["FAILED", "FAILURE", "CANCELLED"].includes(String(status || "").toUpperCase());
};

function Logo({ small = false }: { small?: boolean }) {
  return (
    <div className="flex flex-col leading-none select-none">
      <div className="flex items-center gap-1">
        <span
          className="font-extrabold tracking-tight text-[#1A1A2E]"
          style={{ ...display, fontSize: small ? 22 : 26 }}
        >
          M
        </span>
        <svg
          width={small ? 18 : 22}
          height={small ? 22 : 26}
          viewBox="0 0 22 26"
          fill="none"
        >
          {/* Stylized "2" with subtle desk/chair silhouette */}
          <path
            d="M3 6 C3 2, 8 1, 12 2 C17 3, 19 7, 16 11 L6 21 L20 21"
            stroke="#1A1A2E"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          {/* tiny desk hint */}
          <line x1="6" y1="21" x2="20" y2="21" stroke="#E8833A" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="9" y1="21" x2="9" y2="24" stroke="#E8833A" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="17" y1="21" x2="17" y2="24" stroke="#E8833A" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <span
          className="font-extrabold tracking-tight text-[#1A1A2E]"
          style={{ ...display, fontSize: small ? 22 : 26 }}
        >
          S
        </span>
      </div>
      {!small && (
        <span
          className="text-[10px] tracking-[0.3em] text-[#6B6B6B] mt-1 font-light"
          style={body}
        >
          MONDAY2SUNDAY
        </span>
      )}
    </div>
  );
}

function ProductIllustration({ product, large = false }: { product: Product; large?: boolean }) {
  // simple, distinctive abstract illustration per category
  const cat = product.category;
  return (
    <div
      className="w-full h-full flex items-center justify-center relative overflow-hidden"
      style={{ background: product.color }}
    >
      <svg viewBox="0 0 200 200" className={large ? "w-3/4 h-3/4" : "w-2/3 h-2/3"}>
        {cat === "ERGONOMIC CHAIR" && (
          <g stroke="#1A1A2E" strokeWidth="3" fill="none" strokeLinecap="round">
            <path d="M60 60 Q70 40 100 40 Q130 40 140 60 L140 110 Q100 120 60 110 Z" fill="#1A1A2E" fillOpacity="0.08" />
            <path d="M70 110 L70 150 L130 150 L130 110" />
            <line x1="100" y1="150" x2="100" y2="175" />
            <path d="M75 175 L125 175" />
            <line x1="85" y1="175" x2="80" y2="185" />
            <line x1="115" y1="175" x2="120" y2="185" />
            <circle cx="100" cy="80" r="3" fill="#E8833A" stroke="none" />
          </g>
        )}
        {cat === "STANDING DESK" && (
          <g stroke="#1A1A2E" strokeWidth="3" fill="none" strokeLinecap="round">
            <rect x="30" y="70" width="140" height="10" rx="2" fill="#1A1A2E" fillOpacity="0.1" />
            <line x1="60" y1="80" x2="60" y2="160" />
            <line x1="140" y1="80" x2="140" y2="160" />
            <rect x="55" y="160" width="20" height="8" rx="2" fill="#1A1A2E" />
            <rect x="125" y="160" width="20" height="8" rx="2" fill="#1A1A2E" />
            <circle cx="155" cy="65" r="4" fill="#E8833A" stroke="none" />
          </g>
        )}
        {cat === "MONITOR ARM" && (
          <g stroke="#1A1A2E" strokeWidth="3" fill="none" strokeLinecap="round">
            <rect x="40" y="50" width="55" height="40" rx="4" fill="#1A1A2E" fillOpacity="0.1" />
            <rect x="105" y="50" width="55" height="40" rx="4" fill="#1A1A2E" fillOpacity="0.1" />
            <path d="M100 90 L100 130 L60 130" />
            <path d="M100 130 L140 130" />
            <circle cx="100" cy="130" r="4" fill="#E8833A" stroke="none" />
            <line x1="30" y1="160" x2="170" y2="160" />
          </g>
        )}
        {cat === "FOOTREST" && (
          <g stroke="#1A1A2E" strokeWidth="3" fill="none" strokeLinecap="round">
            <path d="M40 110 Q100 80 160 110 L150 140 Q100 125 50 140 Z" fill="#1A1A2E" fillOpacity="0.1" />
            <line x1="55" y1="125" x2="145" y2="125" strokeDasharray="4 6" />
            <circle cx="100" cy="125" r="3" fill="#E8833A" stroke="none" />
          </g>
        )}
        {cat === "KEYBOARD TRAY" && (
          <g stroke="#1A1A2E" strokeWidth="3" fill="none" strokeLinecap="round">
            <rect x="35" y="90" width="130" height="25" rx="4" fill="#1A1A2E" fillOpacity="0.1" />
            <g>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <rect key={i} x={45 + i * 14} y={97} width="10" height="10" rx="2" fill="#1A1A2E" />
              ))}
            </g>
            <rect x="50" y="115" width="100" height="8" rx="4" fill="#E8833A" />
          </g>
        )}
        {cat === "LUMBAR SUPPORT" && (
          <g stroke="#1A1A2E" strokeWidth="3" fill="none" strokeLinecap="round">
            <path d="M60 70 Q100 50 140 70 Q150 110 140 150 Q100 170 60 150 Q50 110 60 70 Z" fill="#1A1A2E" fillOpacity="0.1" />
            <path d="M80 100 Q100 90 120 100" />
            <path d="M80 130 Q100 140 120 130" />
            <circle cx="100" cy="115" r="3" fill="#E8833A" stroke="none" />
          </g>
        )}
      </svg>
    </div>
  );
}

function Header({ onHome }: { onHome: () => void }) {
  return (
    <header className="sticky top-0 z-30 bg-[#F7F5F2]/85 backdrop-blur-md border-b border-[#E5E0D8]">
      <div className="max-w-7xl mx-auto px-6 md:px-10 py-4 flex items-center justify-between">
        <button onClick={onHome} className="cursor-pointer">
          <Logo />
        </button>
        <nav className="hidden md:flex items-center gap-10" style={body}>
          {["Our Story", "Ergonomics", "Contact"].map((l) => (
            <a
              key={l}
              href="#"
              className="text-sm text-[#1A1A2E] hover:text-[#E8833A] transition-colors font-medium"
            >
              {l}
            </a>
          ))}
          <Link
            to="/admin/payout"
            className="text-sm text-[#1A1A2E] hover:text-[#E8833A] transition-colors font-medium"
          >
            Payouts
          </Link>
        </nav>
        <div className="flex items-center gap-2 text-[#1A1A2E]">
          <ShoppingBag className="w-5 h-5" />
        </div>
      </div>
    </header>
  );
}

function Hero({ onShop }: { onShop: () => void }) {
  return (
    <section className="relative overflow-hidden">
      {/* Abstract workspace SVG background */}
      <svg
        className="absolute inset-0 w-full h-full opacity-[0.07] pointer-events-none"
        viewBox="0 0 1200 600"
        preserveAspectRatio="xMidYMid slice"
      >
        <g stroke="#1A1A2E" strokeWidth="1.5" fill="none">
          <line x1="0" y1="450" x2="1200" y2="450" />
          <line x1="200" y1="450" x2="200" y2="600" />
          <line x1="450" y1="450" x2="450" y2="600" />
          <rect x="230" y="300" width="180" height="120" rx="6" />
          <circle cx="900" cy="380" r="60" />
          <line x1="900" y1="440" x2="900" y2="540" />
          <line x1="850" y1="540" x2="950" y2="540" />
          <path d="M700 200 L750 200 L750 280" />
        </g>
      </svg>

      <div className="max-w-7xl mx-auto px-6 md:px-10 pt-20 pb-12 md:pt-32 md:pb-16 relative">
        <div className="max-w-3xl">
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1A1A2E]/5 border border-[#E5E0D8] mb-8"
            style={body}
          >
            <span className="w-2 h-2 rounded-full bg-[#E8833A]" />
            <span className="text-xs tracking-widest text-[#1A1A2E] font-medium">
              WORK BETTER. LIVE BETTER. EVERY DAY.
            </span>
          </div>
          <h1
            className="text-[#1A1A2E] leading-[1.05] tracking-tight"
            style={{ ...display, fontSize: "clamp(36px, 6vw, 64px)", fontWeight: 700 }}
          >
            Your chair shouldn't hurt you.
            <br />
            <span className="italic text-[#E8833A]">Your desk shouldn't either.</span>
          </h1>
          <p
            className="mt-6 text-[#6B6B6B] max-w-xl"
            style={{ ...body, fontSize: 18, lineHeight: 1.6 }}
          >
            Ergonomic furniture, engineered for the way you actually work.
          </p>
          <button
            onClick={onShop}
            className="mt-10 inline-flex items-center gap-3 bg-[#1A1A2E] text-white px-8 py-4 rounded-lg font-medium hover:bg-[#E8833A] transition-colors group"
            style={body}
          >
            Shop the Collection
            <span className="transition-transform group-hover:translate-x-1">→</span>
          </button>
        </div>
      </div>
    </section>
  );
}

function ProductCard({ product, onView }: { product: Product; onView: (p: Product) => void }) {
  return (
    <div
      onClick={() => onView(product)}
      className="group bg-white rounded-xl border border-[#E5E0D8] overflow-hidden hover:shadow-[0_4px_24px_rgba(0,0,0,0.07)] transition-all duration-300 cursor-pointer"
    >
      <div className="aspect-[4/3] overflow-hidden">
        <div className="w-full h-full group-hover:scale-105 transition-transform duration-500">
          <ProductIllustration product={product} />
        </div>
      </div>
      <div className="p-6">
        <span
          className="text-[11px] tracking-[0.18em] text-[#E8833A] font-semibold"
          style={body}
        >
          {product.category}
        </span>
        <h3
          className="mt-2 text-[#1A1A2E]"
          style={{ ...display, fontSize: 22, fontWeight: 700 }}
        >
          {product.name}
        </h3>
        <p className="mt-2 text-sm text-[#6B6B6B] leading-relaxed" style={body}>
          {product.tagline}
        </p>
        <div className="mt-5 flex items-center justify-between">
          <span
            className="text-[#1A1A2E] font-bold"
            style={{ ...body, fontSize: 20 }}
          >
            {fmt(product.price)}
          </span>
          <span
            className="text-sm font-semibold text-[#1A1A2E] group-hover:text-[#E8833A] transition-colors"
            style={body}
          >
            View Details →
          </span>
        </div>
      </div>
    </div>
  );
}

function ProductGrid({ onView, gridRef }: { onView: (p: Product) => void; gridRef: React.RefObject<HTMLDivElement | null> }) {
  return (
    <section ref={gridRef} className="bg-[#F7F5F2] py-12 md:py-16">
      <div className="max-w-7xl mx-auto px-6 md:px-10">
        <div className="flex items-end justify-between mb-12">
          <div>
            <span
              className="text-xs tracking-[0.25em] text-[#E8833A] font-semibold"
              style={body}
            >
              THE COLLECTION
            </span>
            <h2
              className="mt-3 text-[#1A1A2E]"
              style={{ ...display, fontSize: "clamp(28px, 4vw, 44px)", fontWeight: 700 }}
            >
              Six pieces. Engineered for daily focus.
            </h2>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} onView={onView} />
          ))}
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="bg-[#1A1A2E] text-white py-12">
      <div className="max-w-7xl mx-auto px-6 md:px-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <div className="bg-white rounded-lg px-3 py-2">
            <Logo small />
          </div>
        </div>
        <div className="text-center md:text-right" style={body}>
          <p className="text-sm text-white/70">© 2025 Monday2Sunday. All rights reserved.</p>
          <p className="text-xs text-white/50 mt-1 flex items-center justify-center md:justify-end gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            Payments secured by Paywize
          </p>
        </div>
      </div>
    </footer>
  );
}

function ProductDetail({
  product,
  onBack,
  onBuy,
  qty,
  setQty,
}: {
  product: Product;
  onBack: () => void;
  onBuy: () => void;
  qty: number;
  setQty: (n: number) => void;
}) {
  return (
    <section className="max-w-7xl mx-auto px-6 md:px-10 py-10 md:py-14">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-[#1A1A2E] hover:text-[#E8833A] transition-colors mb-8 font-medium"
        style={body}
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Collection
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-[55fr_45fr] gap-10 lg:gap-16">
        <div className="aspect-square rounded-2xl overflow-hidden border border-[#E5E0D8]">
          <ProductIllustration product={product} large />
        </div>

        <div className="flex flex-col">
          <span
            className="text-[11px] tracking-[0.25em] text-[#E8833A] font-semibold"
            style={body}
          >
            {product.category}
          </span>
          <h1
            className="mt-3 text-[#1A1A2E]"
            style={{ ...display, fontSize: "clamp(30px, 4vw, 44px)", fontWeight: 700, lineHeight: 1.1 }}
          >
            {product.name}
          </h1>
          <div className="mt-4 flex items-center gap-2" style={body}>
            <Star className="w-4 h-4 fill-[#E8833A] text-[#E8833A]" />
            <span className="text-sm font-semibold text-[#1A1A2E]">{product.rating}</span>
            <span className="text-sm text-[#6B6B6B]">· 1,284 reviews</span>
          </div>

          <div
            className="mt-6 text-[#1A1A2E]"
            style={{ ...display, fontSize: 36, fontWeight: 700 }}
          >
            {fmt(product.price)}
          </div>

          <ul className="mt-8 space-y-3" style={body}>
            {product.features.map((f) => (
              <li key={f} className="flex gap-3 text-[#1A1A2E]">
                <span className="mt-1.5 flex-shrink-0 w-4 h-4 rounded-full bg-[#E8833A]/15 flex items-center justify-center">
                  <Check className="w-2.5 h-2.5 text-[#E8833A]" strokeWidth={3} />
                </span>
                <span className="text-sm leading-relaxed">{f}</span>
              </li>
            ))}
          </ul>

          <p className="mt-6 text-[#6B6B6B] text-sm leading-relaxed" style={body}>
            {product.description}
          </p>

          <div className="mt-8 flex items-center gap-4">
            <span className="text-sm text-[#6B6B6B] font-medium" style={body}>
              Quantity
            </span>
            <div className="inline-flex items-center border border-[#E5E0D8] rounded-lg overflow-hidden">
              <button
                onClick={() => setQty(Math.max(1, qty - 1))}
                className="px-3 py-2 hover:bg-[#F7F5F2] transition-colors text-[#1A1A2E]"
                aria-label="Decrease"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span
                className="px-5 py-2 text-[#1A1A2E] font-semibold min-w-[3rem] text-center"
                style={body}
              >
                {qty}
              </span>
              <button
                onClick={() => setQty(qty + 1)}
                className="px-3 py-2 hover:bg-[#F7F5F2] transition-colors text-[#1A1A2E]"
                aria-label="Increase"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <button
            onClick={onBuy}
            className="mt-8 w-full bg-[#E8833A] text-white py-4 rounded-lg font-semibold hover:bg-[#1A1A2E] transition-colors shadow-[0_4px_24px_rgba(232,131,58,0.25)]"
            style={{ ...body, fontSize: 16 }}
          >
            Buy Now · {fmt(product.price * qty)}
          </button>

          <p
            className="mt-4 text-xs text-[#6B6B6B] flex items-center justify-center gap-1.5"
            style={body}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Secure checkout powered by Paywize
          </p>
        </div>
      </div>
    </section>
  );
}

function PaywizeLogo() {
  return (
    <div className="flex items-center gap-2" style={body}>
      <div className="w-7 h-7 rounded-md bg-gradient-to-br from-[#1A1A2E] to-[#3a3a5e] flex items-center justify-center">
        <span className="text-white font-bold text-sm" style={display}>
          P
        </span>
      </div>
      <span className="font-bold text-[#1A1A2E] text-lg tracking-tight">
        paywize
      </span>
    </div>
  );
}

function PaymentModal({
  product,
  qty,
  onClose,
  onHome,
}: {
  product: Product;
  qty: number;
  onClose: () => void;
  onHome: () => void;
}) {
  const [qrActive, setQrActive] = useState(false);
  const [step, setStep] = useState<"form" | "loading" | "success" | "failed" | "pending">("form");
  const [upiId, setUpiId] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [collectionRef, setCollectionRef] = useState("");
  const [paymentLink, setPaymentLink] = useState("");
  const [copiedVpa, setCopiedVpa] = useState(false);
  const [orderId] = useState(() => Math.floor(100000 + Math.random() * 900000));
  const total = product.price * qty;

  const handleCopyVpa = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    await navigator.clipboard.writeText(checkoutConfig.merchantVpa);
    setCopiedVpa(true);
    setTimeout(() => setCopiedVpa(false), 1600);
  };

  const handlePay = async () => {
    setErrorMessage("");
    setStatusMessage("Creating Paywize collection request");
    setCollectionRef("");
    setPaymentLink("");
    setStep("loading");

    try {
      const collection = await initiateCollection({
        senderId: `M2S${orderId}`,
        productId: product.id,
        productName: product.name,
        quantity: qty,
        requestAmount: total.toFixed(2),
        remarks: "OrderPayment",
      });
      const txnId = collectionTxnId(collection);
      const link = collection.intentUrl || collection.intent_url || collection.paymentUrl || collection.payment_url || "";

      setCollectionRef(txnId || `M2S-${orderId}`);
      setPaymentLink(link);
      setStatusMessage(collectionMessage(collection) || "Waiting for payment confirmation");

      if (isCollectionSuccess(collection.status)) {
        setStep("success");
        return;
      }

      if (isCollectionFailure(collection.status)) {
        setStatusMessage(collectionMessage(collection) || "Payment request failed");
        setStep("failed");
        return;
      }

      if (!txnId) {
        await wait(1200);
        setStep("success");
        return;
      }

      for (let attempt = 0; attempt < 30; attempt += 1) {
        await wait(4000);
        const status = await getCollectionStatus({ txnId });
        setStatusMessage(collectionMessage(status) || "Waiting for payment confirmation");

        if (isCollectionSuccess(status.status)) {
          setStep("success");
          return;
        }

        if (isCollectionFailure(status.status)) {
          setStatusMessage(collectionMessage(status) || "Payment failed");
          setStep("failed");
          return;
        }
      }

      setStatusMessage("Payment confirmation is still pending. You can refresh status from Paywize history.");
      setStep("pending");
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : "Unable to start collection request");
      setStep("failed");
    }
  };

  const today = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1A2E]/60 backdrop-blur-sm overflow-y-auto">
      <div
        className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden my-8"
        style={body}
      >
        {step !== "success" && step !== "failed" && step !== "pending" && (
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E0D8]">
            <div className="flex items-center gap-3">
              <PaywizeLogo />
              <span className="text-xs text-[#6B6B6B] hidden sm:flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                Secure Checkout
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-1 hover:bg-[#F7F5F2] rounded-md transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5 text-[#6B6B6B]" />
            </button>
          </div>
        )}

        {step === "form" && (
          <div className="p-6">
            {/* Order summary */}
            <div className="bg-[#F7F5F2] rounded-xl p-4 mb-6">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-lg overflow-hidden flex-shrink-0">
                  <ProductIllustration product={product} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#1A1A2E] truncate">
                    {product.name}
                  </p>
                  <p className="text-xs text-[#6B6B6B]">Quantity: {qty}</p>
                </div>
                <span className="font-bold text-[#1A1A2E]">{fmt(total)}</span>
              </div>
              <div className="mt-3 pt-3 border-t border-[#E5E0D8] space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#6B6B6B]">Subtotal</span>
                  <span className="text-[#1A1A2E] font-medium">{fmt(Math.round(total / 1.18))}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#6B6B6B]">GST (18%)</span>
                  <span className="text-[#1A1A2E] font-medium">{fmt(total - Math.round(total / 1.18) - 1)}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#6B6B6B]">Platform fee</span>
                  <span className="text-[#1A1A2E] font-medium">{fmt(1)}</span>
                </div>
              </div>
            </div>

            {/* UPI Payment */}
            <div className="space-y-5">
              {/* QR Code */}
              <div className="flex flex-col items-center">
                <p className="text-xs font-medium text-[#6B6B6B] tracking-wide mb-3">
                  SCAN QR CODE
                </p>
                <div
                  className={`relative w-48 h-48 rounded-xl border-2 overflow-hidden transition-all ${
                    qrActive
                      ? "border-[#E8833A]"
                      : "border-[#E5E0D8] cursor-pointer hover:border-[#1A1A2E]"
                  }`}
                  onClick={() => !qrActive && setQrActive(true)}
                >
                  <img
                    src={upiQrImg}
                    alt=""
                    className={`absolute inset-0 w-full h-full object-cover transition-all duration-500 ${qrActive ? "" : "blur-md opacity-30"}`}
                  />
                  {qrActive ? null : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/60">
                      <Smartphone className="w-8 h-8 text-[#6B6B6B]" />
                      <span className="text-sm font-medium text-[#1A1A2E]">
                        Click to activate QR
                      </span>
                      <span className="text-xs text-[#6B6B6B]">
                        Tap to generate payment QR
                      </span>
                    </div>
                  )}
                </div>
                {qrActive && (
                  <div className="mt-3 flex flex-col items-center gap-2 text-center">
                    <p className="text-xs text-[#6B6B6B]">
                      Scan with any UPI app to pay
                    </p>
                    <div className="inline-flex items-center gap-2 rounded-lg border border-[#E5E0D8] bg-[#F7F5F2] px-3 py-2">
                      <span className="text-xs font-semibold text-[#6B6B6B]">VPA</span>
                      <span className="font-mono text-sm font-semibold text-[#1A1A2E]">
                        {checkoutConfig.merchantVpa}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyVpa}
                        className="rounded-md p-1 text-[#6B6B6B] transition-colors hover:bg-white hover:text-[#E8833A]"
                        aria-label="Copy VPA"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {copiedVpa && (
                      <span className="text-[11px] font-medium text-green-700">
                        VPA copied
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="relative flex items-center gap-3">
                <div className="flex-1 h-px bg-[#E5E0D8]" />
                <span className="text-xs text-[#6B6B6B] font-medium">OR</span>
                <div className="flex-1 h-px bg-[#E5E0D8]" />
              </div>

              <Field
                label="Customer UPI ID"
                placeholder="yourname@bank"
                value={upiId}
                onChange={setUpiId}
              />
            </div>

            {errorMessage && (
              <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
                {errorMessage}
              </div>
            )}

            <button
              onClick={handlePay}
              className="mt-8 w-full bg-[#E8833A] text-white py-4 rounded-lg font-semibold hover:bg-[#1A1A2E] transition-colors"
            >
              Pay {fmt(total)}
            </button>

            <p className="mt-4 text-[11px] text-center text-[#6B6B6B] flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3 h-3" />
              256-bit encrypted · PCI DSS compliant
            </p>
          </div>
        )}

        {step === "loading" && (
          <div className="p-12 flex flex-col items-center justify-center" style={{ animation: "loader-fade-up 0.4s ease-out" }}>
            <div className="relative flex items-center justify-center w-24 h-24">
              {/* Pulsing ring 1 */}
              <div
                className="absolute inset-0 rounded-full border-2 border-[#E8833A]/40"
                style={{ animation: "loader-ping 1.8s cubic-bezier(0,0,0.2,1) infinite" }}
              />
              {/* Pulsing ring 2 */}
              <div
                className="absolute inset-0 rounded-full border-2 border-[#E8833A]/30"
                style={{ animation: "loader-ping-delayed 1.8s cubic-bezier(0,0,0.2,1) infinite", animationDelay: "0.6s" }}
              />
              {/* Rotating gradient arc */}
              <svg
                className="absolute inset-0 w-full h-full"
                viewBox="0 0 100 100"
                style={{ animation: "loader-ring-rotate 1.4s linear infinite" }}
              >
                <defs>
                  <linearGradient id="loaderGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#E8833A" />
                    <stop offset="100%" stopColor="#1A1A2E" />
                  </linearGradient>
                </defs>
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="url(#loaderGrad)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  style={{ animation: "loader-ring-dash 1.4s ease-in-out infinite" }}
                />
              </svg>
              {/* Center Paywize P badge */}
              <div className="relative z-10 w-12 h-12 rounded-full bg-[#1A1A2E] flex items-center justify-center shadow-lg">
                <span className="text-white font-bold text-lg" style={{ fontFamily: "Inter, sans-serif" }}>P</span>
              </div>
            </div>

            {/* Animated text */}
            <div className="mt-8 text-center">
              <p className="text-sm text-[#1A1A2E] font-semibold tracking-tight flex items-center justify-center gap-0.5">
                <span>Processing your payment</span>
                <span className="inline-flex gap-0.5 ml-0.5">
                  <span style={{ animation: "loader-bounce 1.4s infinite", animationDelay: "0s" }}>.</span>
                  <span style={{ animation: "loader-bounce 1.4s infinite", animationDelay: "0.15s" }}>.</span>
                  <span style={{ animation: "loader-bounce 1.4s infinite", animationDelay: "0.3s" }}>.</span>
                </span>
              </p>
              <p className="mt-1.5 text-xs text-[#6B6B6B]">Please don&apos;t close this window</p>
              {statusMessage && (
                <p className="mt-3 text-xs font-medium text-[#1A1A2E]">{statusMessage}</p>
              )}
              {collectionRef && (
                <p className="mt-1 text-[11px] text-[#6B6B6B]">Reference: {collectionRef}</p>
              )}
              {paymentLink && (
                <div className="mt-4 flex flex-col items-center gap-3">
                  <div className="rounded-xl border-2 border-[#E8833A] bg-white p-3">
                    <img src={qrImageUrl(paymentLink)} alt="Paywize payment QR" className="h-48 w-48" />
                  </div>
                  <p className="max-w-xs text-xs text-[#6B6B6B]">
                    Scan this generated Paywize QR for this order, then keep this window open.
                  </p>
                  <a
                    href={paymentLink}
                    className="inline-flex rounded-lg border border-[#E5E0D8] px-3 py-2 text-xs font-semibold text-[#1A1A2E] transition-colors hover:border-[#E8833A] hover:text-[#E8833A]"
                  >
                    Open payment link
                  </a>
                </div>
              )}
            </div>

            {/* Mini security badge */}
            <div className="mt-6 flex items-center gap-1.5 px-3 py-1.5 bg-[#F7F5F2] rounded-full">
              <ShieldCheck className="w-3 h-3 text-[#E8833A]" />
              <span className="text-[10px] text-[#6B6B6B] font-medium tracking-wide">SECURE CHECKOUT</span>
            </div>
          </div>
        )}

        {step === "success" && (
          <div className="p-8 text-center">
            <SuccessCheck />
            <h2
              className="mt-6 text-[#1A1A2E]"
              style={{ ...display, fontSize: 30, fontWeight: 700 }}
            >
              Payment Successful!
            </h2>
            <p className="mt-2 text-sm text-[#6B6B6B]">
              Your order has been confirmed.
            </p>

            <div className="mt-8 bg-[#F7F5F2] rounded-xl p-5 text-left space-y-3">
              <Row k="Order ID" v={`#M2S-${orderId}`} mono />
              {collectionRef && <Row k="Paywize Ref" v={collectionRef} mono />}
              <Row k="Product" v={`${product.name} × ${qty}`} />
              <Row k="Amount Paid" v={fmt(total)} bold />
              <Row k="Payment via" v="Paywize" />
              <Row k="Date" v={today} />
              <div className="flex items-center justify-between pt-2 border-t border-[#E5E0D8]">
                <span className="text-xs text-[#6B6B6B]">Status</span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-green-100 text-green-700 rounded-full text-xs font-semibold">
                  <Check className="w-3 h-3" strokeWidth={3} />
                  CONFIRMED
                </span>
              </div>
            </div>

            <button
              onClick={onHome}
              className="mt-8 w-full bg-[#1A1A2E] text-white py-3.5 rounded-lg font-semibold hover:bg-[#E8833A] transition-colors"
            >
              Back to Home
            </button>
          </div>
        )}

        {step === "failed" && (
          <div className="p-8 text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border-4 border-red-100 bg-red-50">
              <X className="h-10 w-10 text-red-600" />
            </div>
            <h2
              className="mt-6 text-[#1A1A2E]"
              style={{ ...display, fontSize: 30, fontWeight: 700 }}
            >
              Payment Failed
            </h2>
            <p className="mt-2 text-sm text-[#6B6B6B]">
              {statusMessage || "Paywize could not confirm this payment."}
            </p>
            <div className="mt-8 bg-[#F7F5F2] rounded-xl p-5 text-left space-y-3">
              <Row k="Order ID" v={`#M2S-${orderId}`} mono />
              {collectionRef && <Row k="Paywize Ref" v={collectionRef} mono />}
              <Row k="Product" v={`${product.name} Ã— ${qty}`} />
              <Row k="Amount" v={fmt(total)} bold />
              <div className="flex items-center justify-between pt-2 border-t border-[#E5E0D8]">
                <span className="text-xs text-[#6B6B6B]">Status</span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-100 text-red-700 rounded-full text-xs font-semibold">
                  FAILED
                </span>
              </div>
            </div>
            <button
              onClick={() => {
                setErrorMessage("");
                setStatusMessage("");
                setStep("form");
              }}
              className="mt-8 w-full bg-[#1A1A2E] text-white py-3.5 rounded-lg font-semibold hover:bg-[#E8833A] transition-colors"
            >
              Try Again
            </button>
          </div>
        )}

        {step === "pending" && (
          <div className="p-8 text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border-4 border-amber-100 bg-amber-50">
              <Smartphone className="h-10 w-10 text-amber-600" />
            </div>
            <h2
              className="mt-6 text-[#1A1A2E]"
              style={{ ...display, fontSize: 30, fontWeight: 700 }}
            >
              Payment Pending
            </h2>
            <p className="mt-2 text-sm text-[#6B6B6B]">
              {statusMessage || "We are still waiting for Paywize confirmation."}
            </p>
            <div className="mt-8 bg-[#F7F5F2] rounded-xl p-5 text-left space-y-3">
              <Row k="Order ID" v={`#M2S-${orderId}`} mono />
              {collectionRef && <Row k="Paywize Ref" v={collectionRef} mono />}
              <Row k="Product" v={`${product.name} Ã— ${qty}`} />
              <Row k="Amount" v={fmt(total)} bold />
              <div className="flex items-center justify-between pt-2 border-t border-[#E5E0D8]">
                <span className="text-xs text-[#6B6B6B]">Status</span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-100 text-amber-700 rounded-full text-xs font-semibold">
                  PENDING
                </span>
              </div>
            </div>
            <button
              onClick={onHome}
              className="mt-8 w-full bg-[#1A1A2E] text-white py-3.5 rounded-lg font-semibold hover:bg-[#E8833A] transition-colors"
            >
              Back to Home
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Field({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value?: string;
  onChange?: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-[#6B6B6B] tracking-wide">
        {label.toUpperCase()}
      </span>
      <input
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        className="mt-1.5 w-full px-3 py-2.5 border border-[#E5E0D8] rounded-lg text-sm text-[#1A1A2E] focus:outline-none focus:border-[#E8833A] transition-colors"
      />
    </label>
  );
}

function Row({ k, v, bold, mono }: { k: string; v: string; bold?: boolean; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-[#6B6B6B]">{k}</span>
      <span
        className={`text-[#1A1A2E] ${bold ? "font-bold" : "font-medium"} ${mono ? "font-mono" : ""}`}
      >
        {v}
      </span>
    </div>
  );
}

function SuccessCheck() {
  return (
    <div className="mx-auto w-20 h-20 relative">
      <svg viewBox="0 0 80 80" className="w-full h-full">
        <circle
          cx="40"
          cy="40"
          r="36"
          fill="none"
          stroke="#22c55e"
          strokeWidth="3"
          strokeDasharray="226"
          strokeDashoffset="226"
          style={{
            animation: "m2s-draw-circle 0.6s ease-out forwards",
          }}
        />
        <path
          d="M24 42 L36 54 L58 30"
          fill="none"
          stroke="#22c55e"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="60"
          strokeDashoffset="60"
          style={{
            animation: "m2s-draw-check 0.4s 0.5s ease-out forwards",
          }}
        />
      </svg>
      <style>{`
        @keyframes m2s-draw-circle {
          to { stroke-dashoffset: 0; }
        }
        @keyframes m2s-draw-check {
          to { stroke-dashoffset: 0; }
        }
      `}</style>
    </div>
  );
}

function App() {
  const [currentView, setCurrentView] = useState<"home" | "product">("home");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [qty, setQty] = useState(1);
  const gridRef = useRef<HTMLDivElement | null>(null);

  const goHome = () => {
    setCurrentView("home");
    setSelectedProduct(null);
    setIsPaymentOpen(false);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const viewProduct = (p: Product) => {
    setSelectedProduct(p);
    setQty(1);
    setCurrentView("product");
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  };

  const scrollToGrid = () => {
    gridRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Lock body scroll while modal open
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.style.overflow = isPaymentOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isPaymentOpen]);

  return (
    <div className="min-h-screen bg-[#F7F5F2] text-[#1A1A2E]" style={body}>
      <Header onHome={goHome} />

      {currentView === "home" && (
        <>
          <Hero onShop={scrollToGrid} />
          <ProductGrid onView={viewProduct} gridRef={gridRef} />
        </>
      )}

      {currentView === "product" && selectedProduct && (
        <ProductDetail
          product={selectedProduct}
          onBack={goHome}
          onBuy={() => setIsPaymentOpen(true)}
          qty={qty}
          setQty={setQty}
        />
      )}

      <Footer />

      {isPaymentOpen && selectedProduct && (
        <PaymentModal
          product={selectedProduct}
          qty={qty}
          onClose={() => setIsPaymentOpen(false)}
          onHome={goHome}
        />
      )}
    </div>
  );
}
